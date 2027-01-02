import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readFile, open, writeFile, copyFile, rm } from 'node:fs/promises';
import { gzip, gunzip } from 'node:zlib';
import { promisify } from 'node:util';
import { join, extname, resolve } from 'node:path';
import { ByteLimit, ByteView, GenerateKey, EncryptBytes, DecryptBytes } from './index.mjs';
import { checkChunkBytes, sourceMetadata, checkName, checkConfig, requireSite } from './site-common.mjs';

import { deliveryOptions } from './delivery.mjs';

const mime = {
    html:'text/html; charset=utf-8', js:'text/javascript', mjs:'text/javascript', css:'text/css',
    json:'application/json', wasm:'application/wasm', txt:'text/plain; charset=utf-8', pdf:'application/pdf',
    png:'image/png', jpg:'image/jpeg', jpeg:'image/jpeg', webp:'image/webp', svg:'image/svg+xml',
    gif:'image/gif', wav:'audio/wav', mp3:'audio/mpeg', m4a:'audio/mp4', ogg:'audio/ogg',
    webm:'audio/webm', flac:'audio/flac', woff2:'font/woff2'
};
const hash = data => createHash('sha256').update(data).digest('hex');

const compress = promisify(gzip);
const unpack = promisify(gunzip);

// The previous digest is a trusted build input, never inferred from the directory.
async function previousBuild(previous,project,access) {
    if (!previous) return;
    const root=resolve(previous.outputDir);
    const raw=await readFile(join(root,'manifest.json'));
    requireSite(raw.length<=8*1024*1024 && hash(raw)===previous.manifestSha256,'INVALID_PREVIOUS_SITE');
    const manifest=JSON.parse(raw);
    requireSite(manifest.project===project && manifest.access===access &&
        [1,2,3].includes(manifest.schema),'INVALID_PREVIOUS_SITE');
    return {root,manifest};
}

async function reuseChunk(previous,key,record,index,part,flat,stored) {
    if (!previous) return;
    const {manifest,root}=previous;
    const {packageId,contentType,keyId}=record.metadata;
    if (!Object.hasOwn(manifest.files,packageId)) return;
    const old=manifest.files[packageId];
    if (old.bytes!==record.bytes || old.metadata.contentType!==contentType ||
        (manifest.access==='external' && old.metadata.keyId!==keyId)) return;
    const prior=flat ? (!old.chunks && old) : old.chunks?.[index];
    if (!prior || (!flat && (prior.bytes!==part.bytes || prior.encoding!==part.encoding ||
        prior.storedBytes!==part.storedBytes))) return;
    requireSite(/^[a-f0-9]{64}$/.test(prior.sha256) && prior.file==='packages/'+prior.sha256+'.mux','INVALID_PREVIOUS_SITE');
    const encrypted=await readFile(join(root,prior.file));
    requireSite(hash(encrypted)===prior.sha256,'INVALID_PREVIOUS_SITE');
    const sourceRelease=prior.sourceRelease ?? manifest.release;
    const expected=sourceMetadata(record,index,part,flat,sourceRelease,manifest.access);
    const decoded=await DecryptBytes(encrypted,{key,expected,maxBytes:stored.length});
    try { if (stored.equals(decoded.bytes)) return {encrypted,sourceRelease}; }
    finally { decoded.bytes.fill(0); }
}

// File inputs stay on disk. A short read must never silently truncate a release.
async function packFile(entry, metadata, key, settings, write, totals) {
    const {maxBytes, chunkBytes, compression} = settings;
    const {path} = entry;
    requireSite(path === undefined || typeof path === 'string' || path instanceof URL, 'INVALID_SITE_INPUT');
    const data = path === undefined ? ByteView(entry.bytes) : undefined;
    const handle = data ? undefined : await open(path,'r');
    try {
        const before = await handle?.stat();
        const size = data ? data.byteLength : before.size;
        requireSite((!before || before.isFile()) && size <= maxBytes,'SIZE_LIMIT');
        const record = {metadata, bytes:size, chunks:[]};
        const count = Math.max(1,Math.ceil(size/chunkBytes));
        for (let index=0; index<count; index++) {
            const offset = index*chunkBytes, length = Math.min(chunkBytes,size-offset);
            const plain = data ? Buffer.from(data.subarray(offset,offset+length)) : Buffer.alloc(length);
            let zipped;
            try {
                for (let n=0; handle && n<length;) {
                    const {bytesRead} = await handle.read(plain,n,length-n,offset+n);
                    requireSite(bytesRead>0,'SITE_INPUT_CHANGED');
                    n += bytesRead;
                }
                if ((entry.compression ?? compression)==='auto' && length>=32) zipped = await compress(plain);
                const stored = zipped && zipped.length<length ? zipped : plain;
                const part = {bytes:length,storedBytes:stored.length,encoding:stored===plain?'identity':'gzip'};
                const flat = count===1 && stored===plain;
                const reuse=await reuseChunk(settings.previous,key,record,index,part,flat,stored);
                if (reuse) {
                    (flat ? record : part).sourceRelease=reuse.sourceRelease;
                    totals.reusedChunks++;
                    totals.reusedBytes+=reuse.encrypted.length;
                }
                const expected=sourceMetadata(record,index,part,flat,reuse?.sourceRelease,settings.access);
                const encrypted = reuse?.encrypted ?? await EncryptBytes(stored,{key,metadata:expected,maxBytes:chunkBytes});
                const decoded = await DecryptBytes(encrypted,{key,expected,maxBytes:chunkBytes});
                let restored;
                try {
                    restored = stored===plain ? decoded.bytes : await unpack(decoded.bytes,{maxOutputLength:length});
                    requireSite(plain.equals(restored),'SITE_ROUNDTRIP');
                } finally { decoded.bytes.fill(0); restored?.fill(0); }
                const sha256 = hash(encrypted), file = 'packages/'+sha256+'.mux';
                await write(file,encrypted);
                totals.cipherBytes += encrypted.length;
                totals.storedBytes += stored.length;
                totals.plainBytes += length;
                totals.chunks++;
                if (stored!==plain) totals.compressedChunks++;
                if (flat) {
                    delete record.chunks;
                    Object.assign(record,{file,sha256});
                } else record.chunks.push({...part,file,sha256});
            } finally { plain.fill(0); zipped?.fill(0); }
        }
        if (handle) {
            const after = await handle.stat();
            requireSite(after.size===size && after.mtimeMs===before.mtimeMs,'SITE_INPUT_CHANGED');
        }
        return record;
    } finally { await handle?.close(); }
}

// Only caller-selected release inputs. No directory traversal or in-place updates.
export async function PackageSite({ outputDir, project, version, files, access, key, keyId,
    maxBytes = 128 * 1024 * 1024, cacheBytes = 0, chunkBytes = 1024 * 1024, compression = 'auto', previous, preload = [], ...delivery }) {
    const start=performance.now();
    requireSite(typeof outputDir === 'string' && outputDir.trim() && Array.isArray(files) && files.length);
    requireSite(typeof project === 'string' && project.trim() && project.length <= 128);
    requireSite(typeof version === 'string' && /^[a-zA-Z0-9_-][a-zA-Z0-9._-]{0,120}$/.test(version));
    requireSite(access === 'public-anonymous' ? key === undefined && keyId === undefined :
        access === 'external' && key && typeof keyId === 'string' && keyId.length && cacheBytes === 0, 'INVALID_SITE_ACCESS');
    ByteLimit(maxBytes); ByteLimit(cacheBytes); checkChunkBytes(chunkBytes);
    requireSite(['auto','none'].includes(compression),'INVALID_COMPRESSION');
    const names = new Set();
    for (const file of files) {
        checkName(file.name);
        requireSite(file.compression===undefined || ['auto','none'].includes(file.compression),'INVALID_COMPRESSION');
        requireSite(!names.has(file.name), 'DUPLICATE_SITE_PATH');
        names.add(file.name);
        requireSite((file.path !== undefined) !== (file.bytes !== undefined), 'INVALID_SITE_INPUT');
    }
    const limits=deliveryOptions(delivery);
    requireSite(Array.isArray(preload) && preload.every(name=>names.has(name)) &&
        (!preload.length || (names.has('index.html') && (limits.persistentBytes || cacheBytes))) &&
        new Set(preload).size===preload.length,'INVALID_PRELOAD');
    const prior=await previousBuild(previous,project,access);
    const root = resolve(outputDir);
    const release = version + '-' + randomUUID();
    await mkdir(root);
    const publicKey = access === 'public-anonymous' ? (prior ? Buffer.from(prior.manifest.key,'base64') : GenerateKey()) : undefined;
    const manifest = { schema:1, project, version, release, access, files:Object.create(null) };
    const write = (name, data) => writeFile(join(root,name),data,{flag:'wx'});
    const totals = {reusedBytes:0,reusedChunks:0,cipherBytes:0,plainBytes:0,storedBytes:0,chunks:0,compressedChunks:0};
    try {
        if (publicKey) manifest.key = Buffer.from(publicKey).toString('base64');
        await mkdir(join(root,'packages'));
        for (const entry of files) {
            const { name } = entry;
            const contentType = entry.contentType ?? mime[extname(name).slice(1).toLowerCase()] ?? 'application/octet-stream';
            requireSite(typeof contentType === 'string' && /^[\x20-\x7e]+$/.test(contentType), 'INVALID_SITE_MIME');
            const metadata = { keyId:keyId ?? 'public-' + release, packageId:name, release, contentType };
            const record = await packFile(entry,metadata,publicKey ?? key,{maxBytes,chunkBytes,compression,previous:prior,access},write,totals);
            manifest.files[name] = record;
            if (record.chunks) {
                manifest.schema = 2;
                manifest.chunkBytes = chunkBytes;
            }
        }
        if (totals.reusedChunks) {
            manifest.schema=3;
            manifest.chunkBytes=chunkBytes;
        }
        const json = JSON.stringify(manifest);
        requireSite(Buffer.byteLength(json) <= 8 * 1024 * 1024, 'MANIFEST_SIZE');
        const config = {project,release,access,manifestSha256:hash(json),maxBytes,cacheBytes,...limits};
        checkConfig(config);
        await mkdir(join(root,'vendor'));
        for (const name of ['index.mjs','browser.mjs','site-common.mjs','delivery.mjs','service-worker.mjs'])
            await copyFile(new URL(name,import.meta.url), join(root,'vendor',name));
        const provider = publicKey ? '' : "import {resolveKey} from './key-provider.mjs';\n";
        await write('worker.mjs', provider + "import {InstallSiteWorker} from './vendor/service-worker.mjs';\n" +
            'InstallSiteWorker({...'+JSON.stringify(config)+(publicKey?'':',resolveKey')+'});\n');
        await write('manifest.json',json);
        if (names.has('index.html')) {
            await write('boot.mjs', "import {RegisterSite,PreloadSite} from './vendor/service-worker.mjs';\n" +
                "try { const url=await RegisterSite(new URL('./',import.meta.url),"+JSON.stringify(release)+");"+
                (preload.length ? "await PreloadSite(url,"+JSON.stringify(preload).replaceAll('<','\\u003c')+");" : "")+
                "url.search=location.search;url.hash=location.hash;location.replace(url); }"+
                "catch { document.body.textContent='Unable to start this release. Reload to retry.'; }\n");
            await write('index.html','<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Loading</title><body><script type="module" src="./boot.mjs?release='+release+'"></script>');
        }
        return { ...config, version, files:names.size, chunkBytes, elapsedMs:performance.now()-start, ...totals };
    } catch (error) {
        // Only this newly created staging tree belongs to us. Never remove an existing destination.
        await rm(root,{recursive:true,force:true});
        throw error;
    } finally { publicKey?.fill(0); }
}
