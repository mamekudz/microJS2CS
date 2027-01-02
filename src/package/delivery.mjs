import { ReadResponseBytes } from './browser.mjs';
import { ByteLimit } from './index.mjs';
import { requireSite } from './site-common.mjs';

export function deliveryOptions({retries=2, retryDelayMs=150, concurrency=3, persistentBytes=0}) {
    for (const [value,min,max] of [[retries,0,5],[retryDelayMs,0,5000],[concurrency,1,16]]) {
        requireSite(Number.isInteger(value) && value>=min && value<=max,'INVALID_DELIVERY_OPTIONS');
    }
    ByteLimit(persistentBytes);
    return {retries,retryDelayMs,concurrency,persistentBytes};
}

// A permit covers the body, verification and decompression, not just HTTP headers.
export function createDelivery(config,base) {
    const {retries,retryDelayMs,concurrency,persistentBytes}=deliveryOptions(config);
    // Browser hints are optional. Never exceed the explicit caller limit.
    const device=globalThis.navigator;
    const constrained=device?.connection?.saveData || device?.deviceMemory<=2;
    const parallel=constrained ? 1 : concurrency;
    const fetcher=config.fetch ?? ((url,init)=>fetch(url,init));
    const queue=[];
    let active=0;
    async function run(task) {
        if (active<parallel) active++;
        else await new Promise(resolve=>queue.push(resolve));
        try { return await task(); }
        finally { if (queue.length) queue.shift()(); else active--; }
    }
    async function download(url,limit) {
        for (let attempt=0;;attempt++) {
            try {
                const response=await fetcher(url,{cache:'no-store',redirect:'error'});
                if (response.ok) return {data:await ReadResponseBytes(response,limit),attempt};
                await response.body?.cancel().catch(()=>{});
                requireSite([408,429,500,502,503,504].includes(response.status),'HTTP_ERROR');
                if (attempt===retries) requireSite(false,'HTTP_ERROR');
            } catch(error) {
                if (attempt===retries || !(error instanceof TypeError || error.name==='NetworkError')) throw error;
            }
            await new Promise(resolve=>setTimeout(resolve,Math.min(5000,retryDelayMs*2**attempt)));
        }
    }

    // CacheStorage contains only authenticated envelopes. The manifest and keys
    // are always resolved separately. Storage quota failures are non-fatal.
    const name='mu-site:'+JSON.stringify([base.href,config.project]);
    let opening, writes=Promise.resolve(), used=0;
    const sizes=new Map();
    function forget(url) {
        used-=sizes.get(url) ?? 0;
        sizes.delete(url);
    }
    async function trim(cache,budget) {
        while (used>budget) {
            const url=sizes.keys().next().value;
            await cache.delete(url);
            forget(url);
        }
    }
    async function openCache() {
        const cache=await globalThis.caches.open(name);
        // Scan headers once per worker lifetime, never once per downloaded chunk.
        for (const key of await cache.keys()) {
            const hit=await cache.match(key);
            const size=Number(hit?.headers.get('Content-Length'));
            if (!Number.isSafeInteger(size) || size<=0 || size>persistentBytes) {
                await cache.delete(key);
            } else {
                sizes.set(key.url,size);
                used+=size;
            }
        }
        await trim(cache,persistentBytes);
        return cache;
    }
    function storage() { return opening ??= openCache(); }
    async function remember(url,data) {
        if (!persistentBytes || data.length>persistentBytes) return;
        writes=writes.then(async()=>{
            const cache=await storage();
            forget(url.href);
            await trim(cache,persistentBytes-data.length);
            await cache.put(url.href,new Response(data,{headers:{'Content-Length':String(data.length)}}));
            sizes.set(url.href,data.length);
            used+=data.length;
        }).catch(()=>{});
        await writes;
    }
    async function read(entry,decode) {
        const url=new URL(entry.file,base);
        const limit=(entry.storedBytes ?? entry.bytes)+4172;
        const start=performance.now();
        return run(async()=>{
            let bytes,source='network',attempt=0,transferred=0;
            if (persistentBytes) {
                try {
                    const hit=await (await storage()).match(url.href);
                    if (hit) {
                        bytes=await decode(await ReadResponseBytes(hit,limit));
                        source='persistent';
                    }
                } catch {
                    try { await (await storage()).delete(url.href); } catch {}
                }
            }
            if (!bytes) {
                const result=await download(url,limit);
                bytes=await decode(result.data);
                attempt=result.attempt;
                transferred=result.data.length;
                await remember(url,result.data);
            }
            try { config.onProgress?.({release:config.release, name:entry.metadata.packageId,source,
                bytes:entry.bytes,storedBytes:entry.storedBytes ?? entry.bytes,transferred,
                retries:attempt,elapsedMs:performance.now()-start}); } catch {}
            return bytes;
        });
    }
    return {read,manifest:url=>run(async()=>new Response((await download(url,8*1024*1024)).data))};
}
