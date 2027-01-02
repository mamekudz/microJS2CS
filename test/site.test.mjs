import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, readFile, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { gzipSync } from 'node:zlib';
import { createHash, randomBytes } from 'node:crypto';
import { PackageSite } from 'gulp-mu-js2xxl/site';
import { CreateSiteHandler, PreloadSite } from 'gulp-mu-js2xxl/service-worker';
import { GenerateKey, EncryptBytes } from 'gulp-mu-js2xxl/node';
import { LoadBytes } from 'gulp-mu-js2xxl/browser';

const baseURL = 'https://example.test/edition/';
const hash = data => createHash('sha256').update(data).digest('hex');
async function fixture(t, options={}) {
    const dir=await mkdtemp(join(tmpdir(),'mu-site-test-'));
    t.after(()=>rm(dir,{recursive:true,force:true}));
    const outputDir=join(dir,'site'), path=join(dir,'clip.wav');
    await writeFile(path,'abcdef');
    const config={outputDir, project:'demo', version:'1.2.3',access:'public-anonymous',
        files:[{name:'música/clip.wav',path},{name:'core.wasm',bytes:Uint8Array.of(0,97,115,109,1,0,0,0)},
            {name:'index.html',bytes:Buffer.from('private page')},{name:'empty.bin',bytes:new Uint8Array()}],...options};
    const report=await PackageSite(config);
    const manifest=JSON.parse(await readFile(join(outputDir,'manifest.json'),'utf8'));
    const requests=[];
    const fetch=async url=>{
        const file=url.pathname.slice(new URL(baseURL).pathname.length);
        requests.push(file);
        return new Response(await readFile(join(outputDir,file)));
    };
    const handler=extra=>CreateSiteHandler({...report,baseURL,fetch,...extra});
    const request=(name,init)=>new Request(baseURL+'game/'+report.release+'/'+name,init);
    return {report,manifest,request,handler,requests,fetch,outputDir,config};
}

test('PackageSite writes only selected encrypted payloads and refuses overwrite',async t=>{
    const {manifest,outputDir,config,report}=await fixture(t);
    assert.equal(report.files,4);
    assert.equal(manifest.access,'public-anonymous');
    assert.ok(!JSON.stringify(report).includes(manifest.key));
    assert.equal(report.manifestSha256,hash(await readFile(join(outputDir,'manifest.json'))));
    assert.ok(!(await readFile(join(outputDir,'index.html'),'utf8')).includes('private page'));
    assert.equal((await readdir(join(outputDir,'packages'))).length,4);
    for(const entry of Object.values(manifest.files)){
        const bytes=await readFile(join(outputDir,entry.file));
        assert.equal(hash(bytes),entry.sha256);
        assert.equal(entry.file,'packages/'+entry.sha256+'.mux');
    }
    await assert.rejects(PackageSite(config),{code:'EEXIST'});
    assert.equal(report.manifestSha256,hash(await readFile(join(outputDir,'manifest.json'))));
});

test('Reject unsafe names, accidental key disclosure and oversized files',async t=>{
    const {config,outputDir}=await fixture(t);
    const pack=extra=>PackageSite({...config,outputDir:outputDir+'-next',...extra});
    for(const name of ['../other','/x','a%2fb','x?y','a//b','x#y','.env','key.pem','x.js.map','src.rs','__proto__']){
        await assert.rejects(pack({files:[{name,bytes:new Uint8Array()}]}),{code:'INVALID_SITE_PATH'});
    }
    await assert.rejects(pack({files:[config.files[0],config.files[0]]}),{code:'DUPLICATE_SITE_PATH'});
    await assert.rejects(pack({access:undefined}),{code:'INVALID_SITE_ACCESS'});
    await assert.rejects(pack({key:GenerateKey()}),{code:'INVALID_SITE_ACCESS'});
    await assert.rejects(pack({maxBytes:1}),{code:'SIZE_LIMIT'});
    await assert.rejects(readdir(outputDir+'-next'),{code:'ENOENT'});
});

test('Worker scopes requests and supports single, open and suffix byte ranges',async t=>{
    const {handler,request,requests}=await fixture(t);
    const serve=handler();
    assert.equal(serve(new Request(baseURL+'custom-level.json')),undefined);
    assert.equal(serve(new Request('https://elsewhere.test/edition/game/release/file')),undefined);
    assert.equal((await serve(new Request(baseURL+'game/old/file'))).status,409);
    assert.equal((await serve(request('x',{method:'POST'}))).status,405);
    assert.equal(requests.length,0);
    assert.equal((await serve(request('missing'))).status,404);
    assert.equal((await serve(request('%FF'))).status,404);
    assert.equal(await (await serve(request(''))).text(),'private page');
    const range=value=>serve(request('música/clip.wav',{headers:{Range:'bytes='+value}}));
    for(const [spec,text] of [['1-2','bc'],['2-','cdef'],['-2','ef'],['0-999','abcdef']]){
        const res=await range(spec);
        assert.equal(res.status,206);
        assert.equal(res.headers.get('Cache-Control'),'no-store');
        assert.equal(await res.text(),text);
    }
    for(const spec of ['-','-0','3-2','9-','0-1,3-4']) assert.equal((await range(spec)).status,416);
    const res=await serve(request('empty.bin'));
    assert.equal(res.headers.get('content-length'),'0');
    const head=await serve(request('core.wasm',{method:'HEAD'}));
    assert.equal(head.headers.get('content-type'),'application/wasm');
    assert.equal(head.headers.get('content-length'),'8');
    assert.equal(await head.text(),'');
    assert.equal((await LoadBytes(Uint8Array.of(1,2),{policy:'allow-plaintext'})).authenticated,false);
});

test('Public cache coalesces requests, respects byte budget and retries after failure',async t=>{
    const {handler,request,requests,fetch}=await fixture(t,{cacheBytes:8});
    const serve=handler(),get=async name=>(await serve(request(name))).arrayBuffer();
    await Promise.all([get('core.wasm'),get('core.wasm')]);
    await get('core.wasm');
    assert.equal(requests.length,2);
    await get('música/clip.wav');await get('core.wasm');
    assert.equal(requests.length,4);
    await get('index.html');await get('index.html');
    assert.equal(requests.length,6);
    let fail=true;
    const retry=handler({fetch:url=>{
        if(fail&&url.pathname.endsWith('.mux')){fail=false;return new Response('damaged');}
        return fetch(url);
    }});
    assert.equal((await retry(request('core.wasm'))).status,502);
    assert.equal((await retry(request('core.wasm'))).status,200);
});

test('Manifest pin and package metadata block swaps across releases and paths',async t=>{
    const {manifest,handler,request}=await fixture(t);
    const invalid=handler({manifestSha256:'0'.repeat(64)});
    assert.equal((await invalid(request('core.wasm'))).status,502);
    manifest.files['core.wasm'].metadata.release='other';
    const json=JSON.stringify(manifest);
    const mixed=handler({manifestSha256:hash(json),fetch:async()=>new Response(json)});
    assert.equal((await mixed(request('core.wasm'))).status,502);
});

test('External keys stay out of distribution and require permission on every request',async t=>{
    const key=GenerateKey();
    const {config,manifest,handler,request,requests,outputDir}=await fixture(t,{access:'external',key,keyId:'session'});
    assert.equal(manifest.key,undefined);
    for(const name of ['manifest.json','worker.mjs','boot.mjs']){
        assert.ok(!(await readFile(join(outputDir,name),'utf8')).includes(Buffer.from(key).toString('base64')));
    }
    assert.throws(()=>handler(),{code:'INVALID_SITE_ACCESS'});
    await assert.rejects(PackageSite({...config,cacheBytes:100}),{code:'INVALID_SITE_ACCESS'});
    let granted=false;
    const serve=handler({resolveKey:(id,context)=>id==='session'&&context.packageId==='core.wasm'&&granted?key:undefined});
    assert.equal((await serve(request('core.wasm'))).status,403);
    assert.equal(requests.length,1);
    granted=true;
    assert.equal((await serve(request('core.wasm'))).status,200);
    granted=false;
    assert.equal((await serve(request('core.wasm'))).status,403);
    const wrong=handler({resolveKey:()=>GenerateKey()});
    assert.equal((await wrong(request('core.wasm'))).status,502);
    key.fill(0);
});

const block=65536;
test('Site chunks preserve mixed binary data and compress only when smaller',async t=>{
    const data=Buffer.concat([Buffer.alloc(block,55),randomBytes(block),Buffer.from('tail')]);
    const original=Buffer.from(data);
    const {manifest,report,handler,request}=await fixture(t,{chunkBytes:block,files:[
        {name:'mixed.bin',bytes:data},{name:'plain.bin',bytes:data,compression:'none'}
    ]});
    assert.equal(manifest.schema,2);
    assert.deepEqual(manifest.files['mixed.bin'].chunks.map(p=>p.encoding),['gzip','identity','identity']);
    assert.equal(report.chunks,6);
    assert.equal(report.compressedChunks,1);
    assert.equal(report.plainBytes,2*data.length);
    assert.ok(report.storedBytes<report.plainBytes);
    for(const name of ['mixed.bin','plain.bin']){
        const response=await handler()(request(name));
        assert.equal(response.headers.get('Content-Length'),String(data.length));
        assert.equal(response.headers.get('content-encoding'),null);
        assert.deepEqual(Buffer.from(await response.arrayBuffer()),original);
    }
    assert.deepEqual(data,original);
});

test('Path input streams from disk and supports exact ranges, HEAD and cancellation',async t=>{
    const dir=await mkdtemp(join(tmpdir(),'mu-site-path-'));
    t.after(()=>rm(dir,{recursive:true,force:true}));
    const path=join(dir,'track.wav'), original=Buffer.concat([1,2,3,4].map(v=>Buffer.alloc(block,v)));
    await writeFile(path,original);
    const {handler,request,manifest,requests}=await fixture(t,{chunkBytes:block,files:[{name:'track.wav',path}]});
    const serve=handler(),parts=manifest.files['track.wav'].chunks;
    assert.equal(parts.length,4);
    const get=range=>serve(request('track.wav',{headers:{Range:'bytes='+range}}));
    assert.equal((await serve(request('track.wav',{method:'HEAD'}))).status,200);
    assert.equal((await get('999999-')).status,416);
    assert.equal(requests.length,1);
    const cross=await get('131070-131073');
    assert.equal(cross.status,206);
    assert.deepEqual([...new Uint8Array(await cross.arrayBuffer())],[2,2,3,3]);
    assert.deepEqual(requests.slice(1),[parts[1].file,parts[2].file]);
    const stream=await serve(request('track.wav'));
    const reader=stream.body.getReader();
    assert.equal((await reader.read()).value.length,block);
    await reader.cancel();
    assert.equal(requests.length,4);
    assert.deepEqual(Buffer.from(await (await get('-10')).arrayBuffer()),original.subarray(-10));
    assert.equal(requests.at(-1),parts[3].file);
    assert.deepEqual(await readFile(path),original);
});

test('Chunk identity, size and layout are checked even with an updated manifest digest',async t=>{
    const {handler,request,manifest,fetch}=await fixture(t,{chunkBytes:block,files:[{name:'data.bin',bytes:Buffer.alloc(block*2)}]});
    for(const mutate of [parts=>parts.reverse(),parts=>parts.pop(),parts=>parts[0].bytes--,
        parts=>parts[0].encoding='unknown',parts=>parts[0].storedBytes++]){
        const copy=structuredClone(manifest);
        mutate(copy.files['data.bin'].chunks);
        const json=JSON.stringify(copy);
        const serve=handler({manifestSha256:hash(json),fetch:url=>url.pathname.endsWith('.json')?new Response(json):fetch(url)});
        assert.equal((await serve(request('data.bin'))).status,502);
    }
});

test('Mid-stream damage rejects the body and never returns the corrupt part',async t=>{
    const {handler,request,manifest,fetch}=await fixture(t,{chunkBytes:block,files:[{name:'data.bin',bytes:Buffer.alloc(block*3)}]});
    const damaged=manifest.files['data.bin'].chunks[1].file;
    const serve=handler({fetch:url=>url.pathname.endsWith(damaged)?new Response('bad'):fetch(url)});
    const response=await serve(request('data.bin'));
    const reader=response.body.getReader();
    assert.equal((await reader.read()).value.length,block);
    await assert.rejects(reader.read(),{code:'DIGEST_MISMATCH'});
    assert.equal((await serve(request('data.bin',{headers:{Range:'bytes=65536-'}}))).status,502);
    assert.equal((await serve(request('data.bin',{headers:{Range:'bytes=-5'}}))).status,206);
});

test('Gzip expansion is limited to the exact authenticated original size',async t=>{
    const {handler,request,manifest}=await fixture(t,{files:[{name:'small.txt',bytes:Buffer.alloc(4096)}]});
    const entry=manifest.files['small.txt'], part=entry.chunks[0];
    const packed=gzipSync(Buffer.alloc(1024*1024));
    const key=Buffer.from(manifest.key,'base64');
    const encrypted=await EncryptBytes(packed,{key,metadata:{...entry.metadata,
        release:[manifest.release,0,4096,4096,'gzip'].join(':')}});
    part.storedBytes=packed.length;
    part.sha256=hash(encrypted);
    part.file='packages/'+part.sha256+'.mux';
    const json=JSON.stringify(manifest);
    const serve=handler({manifestSha256:hash(json),fetch:url=>new Response(url.pathname.endsWith('.json')?json:encrypted)});
    assert.equal((await serve(request('small.txt'))).status,502);
});

test('Site chunk options reject invalid limits and unknown codecs',async t=>{
    const {config}=await fixture(t);
    for(const chunkBytes of [0,block-1,block+0.5,16777217]){
        await assert.rejects(PackageSite({...config,chunkBytes}),{code:'INVALID_CHUNK_SIZE'});
    }
    await assert.rejects(PackageSite({...config,compression:'lossy'}),{code:'INVALID_COMPRESSION'});
});

test('Schema 1 remains readable for uncompressed small files',async t=>{
    const {manifest,handler,request}=await fixture(t,{compression:'none'});
    assert.equal(manifest.schema,1);
    assert.equal(await (await handler()(request('index.html'))).text(),'private page');
});

test('Transient failures retry within budget, permanent failures never retry',async t=>{
    const f=await fixture(t,{retryDelayMs:0});
    const events=[];
    let attempts=0;
    const handler=f.handler({onProgress:e=>events.push(e),fetch:url=>{
        if(url.pathname.endsWith('.mux')){
            attempts++;
            if(attempts===1)throw new TypeError('network');
            if(attempts===2)return new Response(null,{status:503});
        }
        return f.fetch(url);
    }});
    assert.equal(await (await handler(f.request('index.html'))).text(),'private page');
    assert.equal(events[0].retries,2);
    assert.ok(events[0].transferred>events[0].bytes);
    for(const [status,count] of [[404,1],[403,1],[503,3],[429,3]]){
        let n=0;
        const fail=f.handler({fetch:()=>{n++;return new Response(null,{status});}});
        assert.equal((await fail(f.request('index.html'))).status,502);
        assert.equal(n,count);
    }
    for(const option of [{concurrency:0},{retries:-1},{retryDelayMs:5001},{persistentBytes:-1},{preload:['missing']}])
        await assert.rejects(PackageSite({...f.config,...option}));
});

test('Concurrency covers body streaming and recovers after a dropped body',async t=>{
    const f=await fixture(t,{concurrency:2,retryDelayMs:0});
    let active=0,peak=0,dropped=false;
    const handler=f.handler({fetch:async url=>{
        const res=await f.fetch(url);
        if(!url.pathname.endsWith('.mux'))return res;
        peak=Math.max(peak,++active);
        return new Response(new ReadableStream({async start(c){
            await new Promise(resolve=>setTimeout(resolve,10));
            active--;
            if(!dropped){dropped=true;c.error(new TypeError('disconnect'));return;}
            c.enqueue(new Uint8Array(await res.arrayBuffer()));c.close();
        }}));
    }});
    await Promise.all(Object.keys(f.manifest.files).map(async name=>{
        assert.equal((await handler(f.request(name))).status,200);
    }));
    assert.equal(peak,2);assert.equal(active,0);assert.ok(dropped);
});

function cacheFixture(t){
    const map=new Map();
    const cache={keys:async()=>Array.from(map.keys(),url=>new Request(url)),
        match:async key=>map.get(key.url??key)?.clone(),delete:async key=>map.delete(key.url??key),
        put:async (key,res)=>map.set(key,res.clone())};
    const original=Object.getOwnPropertyDescriptor(globalThis,'caches');
    Object.defineProperty(globalThis,'caches',{configurable:true,value:{open:async()=>cache}});
    t.after(()=>{if(original)Object.defineProperty(globalThis,'caches',original);else delete globalThis.caches;});
    return map;
}

test('Persistent cache stores ciphertext only and always requires external authorization',async t=>{
    const map=cacheFixture(t);
    const key=GenerateKey();
    const f=await fixture(t,{access:'external',key,keyId:'session',persistentBytes:512});
    let authorized=true,calls=0;
    const events=[];
    const opts={resolveKey:()=>{calls++;return authorized?key:undefined;},onProgress:e=>events.push(e)};
    const load=()=>f.handler(opts)(f.request('index.html'));
    assert.equal(await (await load()).text(),'private page');
    const [url,res]=map.entries().next().value;
    assert.equal(hash(Buffer.from(await res.arrayBuffer())),f.manifest.files['index.html'].sha256);
    authorized=false;
    assert.equal((await load()).status,403);
    authorized=true;
    map.set(url,new Response('damaged'));
    assert.equal(await (await load()).text(),'private page');
    assert.equal(await (await load()).text(),'private page');
    assert.equal(calls,4);
    assert.deepEqual(events.map(e=>e.source),['network','network','persistent']);
    assert.equal(events[2].transferred,0);
    for(const name of Object.keys(f.manifest.files))await f.handler(opts)(f.request(name));
    assert.ok([...map.values()].reduce((s,r)=>s+Number(r.headers.get('Content-Length')),0)<=512);
    assert.ok(map.size<4);
});

test('Incremental public and external releases reuse only authenticated unchanged parts',async t=>{
    for(const auth of [{access:'public-anonymous'},{access:'external',keyId:'same',key:GenerateKey()}]){
        const bytes=Buffer.alloc(2*block,11);
        const f=await fixture(t,{...auth,chunkBytes:block,files:[
            {name:'index.html',bytes:Buffer.from('first')},{name:'payload.bin',bytes}
        ]});
        bytes[block]=13;
        const previous={outputDir:f.outputDir,manifestSha256:f.report.manifestSha256};
        await assert.rejects(PackageSite({...f.config,previous:{...previous,manifestSha256:'0'.repeat(64)}}),
            {code:'INVALID_PREVIOUS_SITE'});
        let last=previous;
        for(const n of [2,3]){
            const outputDir=f.outputDir+n;
            const report=await PackageSite({...f.config,version:String(n),previous:last,outputDir});
            assert.equal(report.reusedChunks,n===2?2:3);
            assert.ok(report.reusedBytes>0);
            const manifest=JSON.parse(await readFile(join(outputDir,'manifest.json')));
            assert.equal(manifest.schema,3);
            assert.equal(manifest.files['payload.bin'].chunks[0].file,f.manifest.files['payload.bin'].chunks[0].file);
            assert.notEqual(manifest.files['payload.bin'].chunks[1].file,f.manifest.files['payload.bin'].chunks[1].file);
            const handler=CreateSiteHandler({...report,baseURL,resolveKey:()=>auth.key,
                fetch:async url=>new Response(await readFile(join(outputDir,url.pathname.slice('/edition/'.length))))});
            const request=name=>new Request(baseURL+'game/'+report.release+'/'+name);
            assert.equal(await (await handler(request('index.html'))).text(),'first');
            assert.deepEqual(Buffer.from(await (await handler(request('payload.bin'))).arrayBuffer()),bytes);
            assert.equal((await handler(f.request('index.html'))).status,409);
            last={outputDir,manifestSha256:report.manifestSha256};
        }
        await writeFile(join(f.outputDir,f.manifest.files['index.html'].file),'bad');
        await assert.rejects(PackageSite({...f.config,previous,outputDir:f.outputDir+'bad'}),{code:'INVALID_PREVIOUS_SITE'});
    }
});

test('Data saver skips speculative work and caps worker concurrency',async t=>{
    const f=await fixture(t,{concurrency:4});
    const descriptor=Object.getOwnPropertyDescriptor(globalThis,'navigator');
    Object.defineProperty(globalThis,'navigator',{configurable:true,value:{connection:{saveData:true}}});
    t.after(()=>{if(descriptor)Object.defineProperty(globalThis,'navigator',descriptor);else delete globalThis.navigator;});
    const index=f.request('index.html').url;
    const result=await PreloadSite(index,['core.wasm']);
    assert.ok(result.skipped);
    assert.equal(result.bytes,0);
    const handler=f.handler({fetch:async url=>{
        active++;
        peak=Math.max(peak,active);
        await new Promise(resolve=>setTimeout(resolve,5));
        active--;
        return f.fetch(url);
    }});
    let active=0,peak=0;
    const responses=await Promise.all(Object.keys(f.manifest.files).map(name=>handler(f.request(name))));
    assert.ok(responses.every(r=>r.status===200));
    assert.equal(peak,1);
    await assert.rejects(PreloadSite(index,['../x']),{code:'INVALID_SITE_PATH'});
    await assert.rejects(PreloadSite(index,[],{signal:AbortSignal.abort()}),{name:'AbortError'});
});

test('Persistent cache survives a release change without leaking old content',async t=>{
    cacheFixture(t);
    const f=await fixture(t,{persistentBytes:8192});
    const first=f.handler();
    for(const name of ['index.html','core.wasm'])await first(f.request(name));
    const outputDir=f.outputDir+'-v2';
    const report=await PackageSite({...f.config,outputDir,files:[
        {name:'index.html',bytes:Buffer.from('updated')},f.config.files[1]
    ],previous:{outputDir:f.outputDir,manifestSha256:f.report.manifestSha256}});
    const events=[];
    const next=CreateSiteHandler({...report,baseURL,onProgress:e=>events.push(e),
        fetch:async url=>new Response(await readFile(join(outputDir,url.pathname.slice('/edition/'.length))))});
    const load=name=>next(new Request(baseURL+'game/'+report.release+'/'+name));
    assert.equal(await (await load('index.html')).text(),'updated');
    assert.equal((await load('core.wasm')).status,200);
    assert.deepEqual(events.map(e=>e.source),['network','persistent']);
    assert.equal((await next(f.request('core.wasm'))).status,409);
});
