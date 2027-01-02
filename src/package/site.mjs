import { createHash, randomUUID } from 'node:crypto';
import { mkdir, open, writeFile, copyFile, rm } from 'node:fs/promises';
import { gzip, gunzip } from 'node:zlib';
import { promisify } from 'node:util';
import { join, extname, resolve } from 'node:path';
import { ByteLimit, ByteView, GenerateKey, EncryptBytes, DecryptBytes } from './index.mjs';
import { checkChunkBytes, chunkMetadata, checkName, checkConfig, requireSite } from './site-common.mjs';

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
                const expected = flat ? metadata : chunkMetadata(record,index,part);
                const encrypted = await EncryptBytes(stored,{key,metadata:expected,maxBytes:chunkBytes});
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
    maxBytes = 128 * 1024 * 1024, cacheBytes = 0, chunkBytes = 1024 * 1024, compression = 'auto' }) {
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
    const root = resolve(outputDir);
    const release = version + '-' + randomUUID();
    await mkdir(root);
    const publicKey = access === 'public-anonymous' ? GenerateKey() : undefined;
    const manifest = { schema:1, project, version, release, access, files:Object.create(null) };
    const write = (name, data) => writeFile(join(root,name),data,{flag:'wx'});
    const totals = {cipherBytes:0,plainBytes:0,storedBytes:0,chunks:0,compressedChunks:0};
    try {
        if (publicKey) manifest.key = Buffer.from(publicKey).toString('base64');
        await mkdir(join(root,'packages'));
        for (const entry of files) {
            const { name } = entry;
            const contentType = entry.contentType ?? mime[extname(name).slice(1).toLowerCase()] ?? 'application/octet-stream';
            requireSite(typeof contentType === 'string' && /^[\x20-\x7e]+$/.test(contentType), 'INVALID_SITE_MIME');
            const metadata = { keyId:keyId ?? 'public-' + release, packageId:name, release, contentType };
            const record = await packFile(entry,metadata,publicKey ?? key,{maxBytes,chunkBytes,compression},write,totals);
            manifest.files[name] = record;
            if (record.chunks) {
                manifest.schema = 2;
                manifest.chunkBytes = chunkBytes;
            }
        }
        const json = JSON.stringify(manifest);
        requireSite(Buffer.byteLength(json) <= 8 * 1024 * 1024, 'MANIFEST_SIZE');
        const config = {project,release,access,manifestSha256:hash(json),maxBytes,cacheBytes};
        checkConfig(config);
        await mkdir(join(root,'vendor'));
        for (const name of ['index.mjs','browser.mjs','site-common.mjs','service-worker.mjs'])
            await copyFile(new URL(name,import.meta.url), join(root,'vendor',name));
        const provider = publicKey ? '' : "import {resolveKey} from './key-provider.mjs';\n";
        await write('worker.mjs', provider + "import {InstallSiteWorker} from './vendor/service-worker.mjs';\n" +
            'InstallSiteWorker({...'+JSON.stringify(config)+(publicKey?'':',resolveKey')+'});\n');
        await write('manifest.json',json);
        if (names.has('index.html')) {
            await write('boot.mjs', "import {RegisterSite} from './vendor/service-worker.mjs';\n" +
                "try { const url=await RegisterSite(new URL('./',import.meta.url),"+JSON.stringify(release)+");"+
                "url.search=location.search;url.hash=location.hash;location.replace(url); }"+
                "catch { document.body.textContent='Unable to start this release. Reload to retry.'; }\n");
            await write('index.html','<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Loading</title><body><script type="module" src="./boot.mjs?release='+release+'"></script>');
        }
        return { ...config, version, files:names.size, chunkBytes, ...totals };
    } catch (error) {
        // Only this newly created staging tree belongs to us. Never remove an existing destination.
        await rm(root,{recursive:true,force:true});
        throw error;
    } finally { publicKey?.fill(0); }
}
