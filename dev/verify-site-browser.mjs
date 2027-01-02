import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { gzipSync } from 'node:zlib';
import { GenerateKey } from 'gulp-mu-js2xxl/node';
import { PackageSite } from 'gulp-mu-js2xxl/site';

const root = await mkdtemp(join(tmpdir(),'mu-site-browser-'));
const chrome = process.env.MU_TEST_BROWSER || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const releases = [], key=GenerateKey();
let current = 0, browser, timer, finish, fail;
const done = new Promise((resolve,reject)=>{finish=resolve;fail=reject;});
const server = createServer(async (req,res)=>{
    const path = new URL(req.url,'http://localhost').pathname;
    res.setHeader('Cache-Control','no-store');
    if(path==='/count') { res.end(String(releases[current].audioHits));return; }
    if (path==='/parts') {
        res.end(JSON.stringify(releases[current].seen));
        return;
    }
    if (path==='/key' && current===2) {
        res.end(key);
        return;
    }
    if (path==='/demo/key-provider.mjs' && current===2) {
        res.setHeader('Content-Type','text/javascript');
        res.end("export async function resolveKey(id,{packageId}){if(id!=='session'||packageId==='denied.bin')return;return (await fetch('/key',{cache:'no-store'})).arrayBuffer()}");
        return;
    }
    if (path==='/result' && req.method==='POST') {
        let data='';
        for await (const chunk of req) data+=chunk;
        res.end();
        if (data!=='ok-'+current) return fail(Error(data));
        if (current<2) current++; else finish();
        return;
    }
    try {
        if (!/^\/demo\/[a-zA-Z0-9._/-]*$/.test(path) || path.includes('..')) throw Error();
        const file = path.slice(6)||'index.html';
        let bytes = await readFile(join(root,String(current),file));
        res.setHeader('Content-Type',file.endsWith('.mjs')?'text/javascript':file.endsWith('.html')?'text/html':
            file.endsWith('.json')?'application/json':'application/vnd.mu-js2xxl.encrypted');
        if(file.endsWith('.mux')){
            const {parts,seen,badPart}=releases[current];
            if(file===releases[current].audio) releases[current].audioHits++;
            if (parts.includes(file)) seen.push(parts.indexOf(file));
            if (file===badPart || file===releases[current].damaged) bytes[bytes.length-1]^=1;
            bytes=gzipSync(bytes);
            res.setHeader('Content-Encoding','gzip');
        }
        res.setHeader('Content-Length',bytes.length);
        res.end(bytes);
    } catch { res.writeHead(404);res.end(); }
});

try {
    for(const n of [0,1,2]){
        const outputDir=join(root,String(n));
        const source = `<!doctype html><script type="module">
        try {
            const check=(v,name)=>{if(!v)throw Error(name)};
            check(location.search==='?slot=3'&&location.hash==='#load','launch parameters');
            const module = await WebAssembly.instantiateStreaming(fetch('./core.wasm'));
            check(module.instance instanceof WebAssembly.Instance,'wasm');
            const {PreloadSite,WatchSiteUpdates,RegisterSite}=await import('/demo/vendor/service-worker.mjs');
            if(${n}>0){
                const progress=[];
                const loaded=await PreloadSite(location.href,['audio.wav','audio.wav'],{
                    respectSaveData:false,onProgress:e=>progress.push(e)});
                check(loaded.bytes===4 && loaded.completed===1,'preload');
                check(progress.at(-1).loaded===4 && progress.at(-1).completed===1,'progress');
                const count=Number(await (await fetch('/count')).text());
                check(count===1,'encrypted cache hit '+count);
            }
            const range=await fetch('./audio.wav',{headers:{Range:'bytes=1-2'}});
            check(range.status===206&&range.headers.get('Content-Range')==='bytes 1-2/4'&&
                (await range.text())==='bc','range');
            const cross=await fetch('./long.wav',{headers:{Range:'bytes=65534-65537'}});
            check(cross.status===206 && await cross.text()==='AABB','cross chunk');
            check(JSON.stringify(await (await fetch('/parts')).json())==='[0,1]','unneeded chunks fetched');
            const tail=await fetch('./long.wav',{headers:{Range:'bytes=-2'}});
            check(await tail.text()==='CC','suffix');
            let rejected=false;
            try { await (await fetch('./broken.wav')).arrayBuffer(); } catch { rejected=true; }
            check(rejected,'damaged late chunk');
            const head=await fetch('./audio.wav',{method:'HEAD'});
            check(head.headers.get('Content-Length')==='4'&&!(await head.text()),'head');
            check((await fetch('./damaged.bin')).status===502,'damaged');
            check((await fetch('./missing')).status===404,'missing');
            check((await fetch('../old/file')).status===409,'release');
            check((await caches.keys()).length===(${n}===0?0:1),'persistent cache');
            if(${n}===2) check((await fetch('./denied.bin')).status===403,'denied');
            await fetch('/result',{method:'POST',body:'ok-${n}'});
            if(${n}===0) location.reload();
            if(${n}===1){
                let notice;
                const stop=WatchSiteUpdates(location.href,event=>{notice=event;});
                const next=await (await fetch('/demo/manifest.json')).json();
                await RegisterSite('/demo/',next.release);
                stop();
                check(notice?.release===next.release,'update notice');
                check((await fetch('./audio.wav')).status===409,'mixed tabs');
                location.replace(notice.restart);
            }
        } catch(e){await fetch('/result',{method:'POST',body:String(e)})}
        </script>`;
        await PackageSite({project:'test',version:'1.0.'+n,outputDir,chunkBytes:65536,persistentBytes:n?262144:0,preload:n?['audio.wav']:[],...(n===2?{access:'external',key,keyId:'session'}:{access:'public-anonymous'}),files:[
            {name:'index.html',bytes:Buffer.from(source)},
            {name:'core.wasm',bytes:Buffer.concat([
                Buffer.from([0,97,115,109,1,0,0,0,0,128,128,8,3,112,97,100]),Buffer.alloc(131072-4)])},
            {name:'long.wav',bytes:Buffer.concat([65,66,67].map(x=>Buffer.alloc(65536,x)))},
            {name:'broken.wav',bytes:Buffer.alloc(132000,68)},
            {name:'audio.wav',bytes:Buffer.from('abcd')},
            {name:'denied.bin',bytes:Buffer.from('denied')},
            {name:'damaged.bin',bytes:Buffer.from('bad')}
        ]});
        const manifest=JSON.parse(await readFile(join(outputDir,'manifest.json'),'utf8'));
        assert.equal(manifest.schema,2);
        assert.equal(manifest.files['core.wasm'].chunks[0].encoding,'gzip');
        releases.push({audioHits:0,audio:manifest.files['audio.wav'].file,parts:manifest.files['long.wav'].chunks.map(p=>p.file),seen:[],
            badPart:manifest.files['broken.wav'].chunks[1].file,damaged:manifest.files['damaged.bin'].file});
    }
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
    const url='http://127.0.0.1:'+server.address().port+'/demo/?slot=3#load';
    browser=spawn(chrome,['--headless=new','--disable-gpu','--no-first-run','--disable-background-networking',
        '--user-data-dir='+join(root,'profile'),url],{windowsHide:true,stdio:'ignore'});
    browser.on('error',fail);
    timer=setTimeout(()=>fail(Error('Browser timeout on release '+current)),45000);
    await done;
    assert.equal(current,2);
    console.log(JSON.stringify({passed:true,releases:3,checks:45}));
} finally {
    key.fill(0);
    clearTimeout(timer);
    browser?.kill();
    server.closeAllConnections();
    server.close();
    await rm(root,{recursive:true,force:true,maxRetries:20,retryDelay:100});
}
