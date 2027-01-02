import { LoadBytes, ImportKey } from './browser.mjs';
import { createDelivery } from './delivery.mjs';
import { ByteLimit } from './index.mjs';
import { checkConfig, checkName, checkChunkBytes, sourceMetadata, digestPattern, requireSite } from './site-common.mjs';

const noStore = { 'Cache-Control':'no-store', 'X-Content-Type-Options':'nosniff' };
const failure = status => new Response(null,{status,headers:noStore});
function validateFile(entry, manifest, config, name) {
    const {bytes,metadata,chunks} = entry;
    requireSite(Number.isSafeInteger(bytes) && bytes>=0 && bytes<=config.maxBytes &&
        metadata.packageId===name && metadata.release===config.release &&
        typeof metadata.keyId==='string' && typeof metadata.contentType==='string');
    const validPath = p => typeof p.sha256==='string' && digestPattern.test(p.sha256) &&
        (p.sourceRelease===undefined || (manifest.schema===3 && typeof p.sourceRelease==='string' &&
            /^[a-zA-Z0-9_-][a-zA-Z0-9._-]{0,199}$/.test(p.sourceRelease))) &&
        p.file==='packages/'+p.sha256+'.mux';
    if (chunks===undefined) {
        requireSite(!Object.hasOwn(entry,'encoding') && !Object.hasOwn(entry,'storedBytes') &&
            validPath(entry) && (manifest.schema===1 || bytes<=manifest.chunkBytes));
        return;
    }
    const size = manifest.chunkBytes;
    requireSite(manifest.schema>=2 && !Object.hasOwn(entry,'file') && Array.isArray(chunks) &&
        bytes>0 && chunks.length===Math.ceil(bytes/size));
    for (const [i,part] of chunks.entries()) {
        requireSite(validPath(part) && part.bytes===Math.min(size,bytes-i*size) &&
            (part.encoding==='identity' ? part.storedBytes===part.bytes :
             part.encoding==='gzip' && Number.isSafeInteger(part.storedBytes) &&
             part.storedBytes>0 && part.storedBytes<part.bytes));
    }
}

// Decode only authenticated payloads and stop before exceeding the pinned size.
async function inflate(bytes,length) {
    const output = new Uint8Array(length);
    let offset = 0;
    try {
        const stream = new Response(bytes).body.pipeThrough(new DecompressionStream('gzip'));
        const reader = stream.getReader();
        try {
            for (;;) {
                const {value,done} = await reader.read();
                if (done) break;
                requireSite(offset+value.length<=length,'SIZE_LIMIT');
                output.set(value,offset);
                offset += value.length;
            }
            requireSite(offset===length,'INVALID_CHUNK_LENGTH');
            return output;
        } catch (error) {
            output.fill(0);
            await reader.cancel().catch(()=>{});
            throw error;
        } finally { reader.releaseLock(); }
    } finally { bytes.fill(0); }
}

async function respond(request, entry, load, access) {
    const type = entry.metadata.contentType;
    const headers = {...noStore,'Content-Type':type,'Accept-Ranges':'bytes'};
    const size = entry.bytes;
    let start = 0, end = size - 1;
    const range = request.headers.get('range');
    if (range !== null) {
        const match = /^bytes=(\d*)-(\d*)$/i.exec(range.trim());
        if (match) {
            start = match[1] ? Number(match[1]) : Math.max(0,size-Number(match[2]));
            if (match[1] && match[2]) end = Math.min(end,Number(match[2]));
        }
        if (!match || start > end || !Number.isSafeInteger(start) || !Number.isSafeInteger(end))
            return new Response(null,{status:416,headers:{...noStore,'Content-Range':'bytes */'+size}});
        headers['Content-Range'] = 'bytes '+start+'-'+end+'/'+size;
    }
    headers['Content-Length'] = String(end-start+1);
    const init = {status:range===null?200:206,headers};
    if (request.method==='HEAD') return new Response(null,init);
    if (!entry.chunks) return new Response((await load({...entry,metadata:sourceMetadata(entry,0,entry,true,entry.sourceRelease,access)})).subarray(start,end+1),init);

    const chunkSize=entry.chunks[0].bytes;
    let index=Math.floor(start/chunkSize);
    const last=Math.floor(end/chunkSize);
    async function next() {
        const i=index++, part=entry.chunks[i], offset=i*chunkSize;
        const data=await load({...part,metadata:sourceMetadata(entry,i,part,false,part.sourceRelease,access)});
        // Never expose a mutable view of the shared cache to a stream reader.
        return data.slice(Math.max(0,start-offset),Math.min(part.bytes,end+1-offset));
    }
    // Fail before returning headers if the first required chunk cannot authenticate.
    if (index===last) return new Response(await next(),init);
    let first=await next(), cancelled=false;
    const body = new ReadableStream({
        async pull(controller) {
            const data = first ?? await next();
            first=null;
            if (cancelled) return;
            controller.enqueue(data);
            if (index>last) controller.close();
        },
        cancel() { cancelled=true; first=null; }
    },{highWaterMark:0});
    return new Response(body,init);
}

async function manifestFor(config, base, fetcher) {
    const url = new URL('manifest.json',base);
    url.searchParams.set('release',config.release);
    const response = await fetcher(url,{cache:'no-store',redirect:'error'});
    const result = await LoadBytes(response,{policy:'allow-plaintext',expectedSha256:config.manifestSha256,maxBytes:8*1024*1024});
    const manifest = JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(result.bytes));
    if (manifest.schema>=2) checkChunkBytes(manifest.chunkBytes);
    requireSite([1,2,3].includes(manifest.schema) && manifest.project===config.project && manifest.release===config.release &&
        manifest.access===config.access && manifest.files && typeof manifest.files==='object' && !Array.isArray(manifest.files));
    for (const [name,entry] of Object.entries(manifest.files)) {
        checkName(name);
        validateFile(entry,manifest,config,name);
    }
    let publicKey;
    if (config.access==='public-anonymous') {
        const raw = Uint8Array.from(atob(manifest.key),c=>c.charCodeAt(0));
        try { publicKey = await ImportKey(raw); } finally { raw.fill(0); }
    } else requireSite(!Object.hasOwn(manifest,'key'));
    return {files:manifest.files,publicKey};
}

// Persistent storage is limited to authenticated ciphertext. Only public releases may share decrypted bytes.
export function CreateSiteHandler(input) {
    const config = {maxBytes:128*1024*1024,cacheBytes:0,...input};
    checkConfig(config);
    ByteLimit(config.maxBytes); ByteLimit(config.cacheBytes);
    const external = config.access==='external';
    requireSite(!external || (typeof config.resolveKey==='function' && config.cacheBytes===0),'INVALID_SITE_ACCESS');
    const base = new URL(config.baseURL);
    requireSite(/^https?:$/.test(base.protocol) && base.pathname.endsWith('/') && !base.search && !base.hash);
    const prefix = base.pathname+'game/', current = prefix+config.release+'/';
    const delivery=createDelivery(config,base);
    const fetcher=delivery.manifest;
    const pending = new Map(), cache = new Map();
    let loading, retained = 0;
    async function read(entry,key) {
        return delivery.read(entry,async response=>{
            const result = await LoadBytes(response,{key,policy:'encrypted',expected:entry.metadata,
                expectedSha256:entry.sha256,maxBytes:entry.storedBytes ?? entry.bytes});
            requireSite(result.bytes.length===(entry.storedBytes ?? entry.bytes));
            if (entry.encoding==='gzip') return inflate(result.bytes,entry.bytes);
            return result.bytes;
        });
    }
    async function publicBytes(name,entry,key) {
        if (cache.has(name)) {
            const bytes = cache.get(name);
            cache.delete(name); cache.set(name,bytes);
            return bytes;
        }
        if (!pending.has(name)) pending.set(name,read(entry,key).then(bytes=>{
            if (bytes.length && bytes.length<=config.cacheBytes) {
                while (retained+bytes.length>config.cacheBytes) {
                    const oldest = cache.keys().next().value;
                    retained -= cache.get(oldest).length;
                    cache.delete(oldest);
                }
                cache.set(name,bytes); retained += bytes.length;
            }
            return bytes;
        }).finally(()=>pending.delete(name)));
        return pending.get(name);
    }
    function restart(url) {
        const next = new URL(base);
        next.search=url.search;
        return Response.redirect(next,302);
    }
    async function serve(request,url) {
        if (!['GET','HEAD'].includes(request.method)) return failure(405);
        if (!url.pathname.startsWith(current)) {
            if (request.mode!=='navigate') return failure(409);
            return restart(url);
        }
        let name;
        try { name = decodeURIComponent(url.pathname.slice(current.length)) || 'index.html'; checkName(name); }
        catch { return failure(404); }
        // Revalidate on navigation, including direct reloads from an older tab.
        // An unpinned manifest can only trigger a return to the local bootstrap.
        if (!loading || request.mode==='navigate') {
            const next = manifestFor(config,base,fetcher);
            loading = next;
            next.catch(()=>{if(loading===next)loading=undefined;});
        }
        let site;
        try { site = await loading; }
        catch (error) {
            if (request.mode!=='navigate' || error.code!=='DIGEST_MISMATCH') throw error;
            const response = await fetcher(new URL('manifest.json',base),{cache:'no-store',redirect:'error'});
            const {bytes} = await LoadBytes(response,{policy:'allow-plaintext',maxBytes:8*1024*1024});
            const latest = JSON.parse(new TextDecoder().decode(bytes));
            if (latest.project===config.project && latest.release!==config.release) return restart(url);
            throw error;
        }
        const {files,publicKey} = site;
        if (!Object.hasOwn(files,name)) return failure(404);
        const entry = files[name];
        if (external) {
            const key = await config.resolveKey(entry.metadata.keyId,{project:config.project,release:config.release,packageId:name});
            if (!key) return failure(403);
            return respond(request,entry,part=>read(part,key),config.access);
        }
        return respond(request,entry,part=>publicBytes(part.sha256,part,publicKey),config.access);
    }
    return request=>{
        const url = new URL(request.url);
        if (url.origin!==base.origin || !url.pathname.startsWith(prefix)) return undefined;
        return serve(request,url).catch(()=>failure(502));
    };
}

export function InstallSiteWorker(config) {
    const requested = new URL(self.location.href).searchParams.get('release');
    requireSite(requested===null || requested===config.release,'STALE_SITE_WORKER');
    const handler = CreateSiteHandler({...config,baseURL:self.registration.scope});
    self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()));
    self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
    self.addEventListener('fetch',event=>{
        const response = handler(event.request);
        if (response) event.respondWith(response);
    });
}

export async function RegisterSite(baseURL,release) {
    const base = new URL(baseURL,location.href);
    requireSite(base.origin===location.origin && base.pathname.endsWith('/') && !base.search && !base.hash &&
        /^[a-zA-Z0-9_-][a-zA-Z0-9._-]{0,199}$/.test(release));
    const worker = new URL('worker.mjs',base);
    worker.searchParams.set('release',release);
    const sw = navigator.serviceWorker;
    await sw.register(worker,{type:'module',scope:base.href,updateViaCache:'none'});
    await new Promise((resolve,reject)=>{
        const done = error=>{
            clearTimeout(timer);
            sw.removeEventListener('controllerchange',check);
            if (error) reject(error); else resolve();
        };
        const check = ()=>{ if (sw.controller?.scriptURL===worker.href) done(); };
        const timer = setTimeout(()=>done(new Error('Worker activation timed out')),20000);
        sw.addEventListener('controllerchange',check);
        check();
    });
    return new URL('game/'+release+'/index.html',base);
}

// Keep the application in control of saving state before navigation.
export function WatchSiteUpdates(current, notify) {
    const sw=navigator.serviceWorker;
    const url=new URL(current,location.href);
    const match=/^(.*\/)game\/([a-zA-Z0-9._-]+)\//.exec(url.pathname);
    requireSite(url.origin===location.origin && match && typeof notify==='function','INVALID_SITE');
    const base=new URL(match[1],url.origin);
    const worker=new URL('worker.mjs',base);
    let last=match[2];
    function check() {
        if (!sw.controller) return;
        const script=new URL(sw.controller.scriptURL);
        const release=script.searchParams.get('release');
        if (worker.origin!==script.origin || worker.pathname!==script.pathname ||
            !release || release===last) return;
        last=release;
        const restart=new URL(base);
        restart.search=url.search;
        restart.hash=url.hash;
        notify({release,restart});
    }
    sw.addEventListener('controllerchange',check);
    globalThis.addEventListener('pageshow',check);
    check();
    return ()=>{
        sw.removeEventListener('controllerchange',check);
        globalThis.removeEventListener('pageshow',check);
    };
}

// Consume streams incrementally so preloading does not retain whole files.
export async function PreloadSite(indexURL, names, {signal,onProgress,concurrency=2,respectSaveData=true}={}) {
    const base=new URL('./',indexURL);
    requireSite(Array.isArray(names) && Number.isInteger(concurrency) && concurrency>=1 && concurrency<=16,
        'INVALID_PRELOAD');
    const files=[...new Set(names)];
    for (const name of files) checkName(name);
    const start=performance.now();
    let next=0,completed=0,bytes=0;
    const skipped=respectSaveData && !!globalThis.navigator?.connection?.saveData;
    const controller=new AbortController();
    const abort=()=>controller.abort(signal.reason);
    signal?.throwIfAborted();
    signal?.addEventListener('abort',abort,{once:true});
    async function consume() {
        while (next<files.length) {
            controller.signal.throwIfAborted();
            const name=files[next++];
            const url=new URL(name.split('/').map(encodeURIComponent).join('/'),base);
            const response=await fetch(url,{signal:controller.signal,redirect:'error'});
            if (response.status!==200) {
                await response.body?.cancel();
                requireSite(false,'PRELOAD_FAILED');
            }
            const reader=response.body?.getReader();
            let loaded=0;
            const total=Number(response.headers.get('Content-Length'));
            try {
                while (reader) {
                    const {value,done}=await reader.read();
                    if (done) break;
                    loaded+=value.length;
                    bytes+=value.length;
                    onProgress?.({name,loaded,total,completed,files:files.length,bytes});
                }
                if (response.headers.has('Content-Length')) requireSite(loaded===total,'PRELOAD_FAILED');
                completed++;
                onProgress?.({name,loaded,total,completed,files:files.length,bytes});
            } finally { reader?.releaseLock(); }
        }
    }
    try {
        if (!skipped) await Promise.all(Array.from({length:Math.min(concurrency,files.length)},consume));
        return {completed,bytes,skipped,elapsedMs:performance.now()-start};
    } catch (error) { controller.abort(); throw error; }
    finally { signal?.removeEventListener('abort',abort); }
}
