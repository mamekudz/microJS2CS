// Optional PHP layout host. The pipe belongs to a fresh browser, never a user session.
import {spawn} from 'node:child_process';
import {mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {once} from 'node:events';
import {createInterface} from 'node:readline';

// Runs in a blank document. Only data crosses from the PHP DOM.
async function Layout({nodes, point, resources, base, live, version}) {
    const previous=globalThis.muLayout;
    const structure=JSON.stringify(nodes.map(([parent,name])=>[parent,name]));
    const rebuild=!previous || previous.structure!==structure;
    if (!previous) {
        const policy=document.createElement('meta');
        policy.httpEquiv='Content-Security-Policy';
        policy.content="default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:; base-uri 'none'; form-action 'none'";
        document.head.append(policy);
        const defaults=document.createElement('style');
        defaults.textContent=':where(html){background:white;color:black;color-scheme:light} :where(body){margin:0}'+
            (live?'':' *,*::before,*::after{animation:none!important;transition:none!important}');
        document.head.append(defaults);
    }
    if (rebuild && previous) document.body.replaceChildren();
    const elements=rebuild?[]:previous.elements;
    const shadows=rebuild?new Map():previous.shadows;
    const ids=new Map();
    const assets=new Map(resources??previous?.assets);
    const resolve=(url,origin)=>{try {return new URL(url,origin).href;} catch {return '';}};
    function Data(url,origin,image=false) {
        const entry=assets.get(resolve(url,origin));
        if (!entry || entry[0]==='text/css' || (image && !entry[0].startsWith('image/'))) return '';
        return 'data:'+entry[0]+';base64,'+entry[1];
    }
    function Css(value,origin=base) {
        return String(value).replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/gi,(_,q,url)=>
            'url("'+Data(url.trim(),origin)+'")');
    }
    const tags=new Set(('div span p section article main aside nav header footer figure figcaption blockquote pre code '+
        'b i em strong small sub sup u s mark br wbr bdi bdo ruby rt rp h1 h2 h3 h4 h5 h6 ul ol li dl dt dd '+
        'table thead tbody tr th td label button input select option textarea form fieldset legend a style slot img').split(' '));
    for (const [index,node] of nodes.entries()) {
        const [parent,name,attrs,styles,content,bounds]=node;
        const tag=name.toLowerCase();
        if (tag==='#open' || tag==='#closed') {
            if (rebuild) {
                elements[index]=elements[parent].attachShadow({mode:tag.slice(1)});
                shadows.set(elements[parent],elements[index]);
            }
            continue;
        }
        let el=elements[index];
        if (rebuild) {
            el=tag==='html'?document.documentElement:tag==='body'?document.body:
                document.createElement(tag==='link'?'style':tags.has(tag)?tag:'div');
            if (el!==document.documentElement && el!==document.body) elements[parent].append(el);
            elements[index]=el;
        }
        ids.set(el,index);
        if (!rebuild && version===previous.version && base===previous.base &&
            JSON.stringify(node)===JSON.stringify(previous.nodes[index])) continue;
        for (const attr of Array.from(el.attributes)) el.removeAttribute(attr.name);
        for (const [key,value] of Object.entries(attrs)) {
            if (key==='src' || key==='href' || key==='rel') continue;
            el.setAttribute(key,key==='style'?Css(value):value);
        }
        if (tag==='img' && attrs.src) {
            const src=Data(attrs.src,base,true);
            if (src) el.src=src;
        }
        for (const [key,raw] of Object.entries(styles)) {
            const value=Css(raw);
            if (key.startsWith('--') || key.includes('-')) el.style.setProperty(key,value);
            else if (key==='cssText' || (Object.hasOwn(el.style,key) && typeof el.style[key]==='string')) el.style[key]=value;
            else if (/^[a-zA-Z]+$/.test(key)) el.style.setProperty(key.replace(/[A-Z]/g,c=>'-'+c.toLowerCase()),value);
        }
        if (bounds) {
            const [x,y,w,h]=bounds;
            Object.assign(el.style,{position:'fixed',left:x+'px',top:y+'px',width:w+'px',height:h+'px',boxSizing:'border-box',margin:'0'});
        }
        let text=tag==='style'?Css(content):content;
        if (tag==='link') {
            const url=resolve(attrs.href,base), entry=assets.get(url);
            text=attrs.rel?.toLowerCase()==='stylesheet' && entry?.[0]==='text/css' ? Css(entry[1],url) : '';
        }
        if (el.firstChild?.nodeType===Node.TEXT_NODE) el.firstChild.remove();
        if (text) el.prepend(document.createTextNode(text));
    }
    globalThis.muLayout={nodes,structure,elements,shadows,assets,base,version};
    // Chromium resolves @font-face in the document font set even for shadow text.
    const faces=[];
    for (const root of shadows.values()) {
        for (const sheet of root.styleSheets) {
            for (const rule of sheet.cssRules) if (rule.type===CSSRule.FONT_FACE_RULE) faces.push(rule.cssText);
        }
    }
    const fonts=previous?.fonts??document.createElement('style');
    if (!previous) document.head.append(fonts);
    const css=faces.join('\n');
    if (fonts.textContent!==css) fonts.textContent=css;
    globalThis.muLayout.fonts=fonts;
    document.body.getBoundingClientRect();
    await Promise.all(elements.filter(el=>el.tagName==='IMG' && el.src).map(el=>el.decode()));
    await document.fonts.ready;
    const rect=r=>[r.x,r.y,r.width,r.height];
    const boxes=elements.map(el=>{
        if (el instanceof ShadowRoot) return [[0,0,0,0],[],0,0,0,0,[]];
        const fragments=[];
        for (const child of el.childNodes) {
            if (child.nodeType!==Node.TEXT_NODE || el.tagName==='STYLE') continue;
            const range=document.createRange();
            range.selectNodeContents(child);
            for (const r of range.getClientRects()) fragments.push(rect(r));
        }
        return [rect(el.getBoundingClientRect()),fragments,el.scrollWidth,el.scrollHeight,el.clientWidth,el.clientHeight,Array.from(el.getClientRects(),rect)];
    });
    const hits=[], visited=new Set();
    function Collect(root) {
        if (visited.has(root)) return;
        visited.add(root);
        for (const el of root.elementsFromPoint(...point)) {
            if (root!==document && el.getRootNode()!==root && !el.assignedSlot) continue;
            if (shadows.has(el)) Collect(shadows.get(el));
            if (ids.has(el) && !hits.includes(ids.get(el))) hits.push(ids.get(el));
        }
    }
    if (point) Collect(document);
    return {boxes,hits};
}

async function Render() {
    const profile = mkdtempSync(join(tmpdir(),'mu-php-layout-'));
    const browser = spawn(process.argv[2],[
        '--headless=new','--remote-debugging-pipe','--user-data-dir='+profile,
        '--no-first-run','--disable-extensions','--disable-background-networking',
        '--disable-sync','--disable-component-update','--disable-gpu','--hide-scrollbars','about:blank'
    ],{windowsHide:true,stdio:['ignore','ignore','ignore','pipe','pipe']});
    const closed = once(browser,'close').catch(()=>{});
    let Send, id=0, buffer='';
    const waiting = new Map();
    function Fail() {
        for (const {reject} of waiting.values()) reject(new Error('Browser pipe closed'));
        waiting.clear();
    }
    browser.once('error',Fail);
    browser.once('exit',Fail);
    const Timeout=()=>setTimeout(()=>{ Fail(); browser.kill(); },15000);
    let timer=Timeout();
    try {
        const reader=browser.stdio[4], writer=browser.stdio[3];
        reader.on('error',Fail);
        writer.on('error',Fail);
        reader.setEncoding('utf8');
        reader.on('data',chunk=>{
            buffer+=chunk;
            let end;
            while ((end=buffer.indexOf('\0'))>=0) {
                const msg=JSON.parse(buffer.slice(0,end));
                buffer=buffer.slice(end+1);
                const job=waiting.get(msg.id);
                if (!job) continue;
                waiting.delete(msg.id);
                if (msg.error) job.reject(new Error('Browser command failed'));
                else job.resolve(msg.result);
            }
        });
        Send = (method,params={},sessionId) => {
            return new Promise((resolve,reject)=>{
                if (browser.exitCode!==null || writer.destroyed) return reject(new Error('Browser unavailable'));
                waiting.set(++id,{resolve,reject});
                writer.write(JSON.stringify({id,method,params,sessionId})+'\0');
            });
        };
        const {targetId}=await Send('Target.createTarget',{url:'about:blank'});
        const {sessionId}=await Send('Target.attachToTarget',{targetId,flatten:true});
        const call=(method,params)=>Send(method,params,sessionId);
        await call('Network.enable');
        await call('Network.setBlockedURLs',{urls:['http://*','https://*','file://*','ftp://*','ws://*','wss://*']});
        await call('Page.enable');
        const {frameTree}=await call('Page.getFrameTree');
        await call('Page.setDocumentContent',{frameId:frameTree.frame.id,html:'<!doctype html><html><head></head><body></body></html>'});
        let width,height;
        clearTimeout(timer);
        const lines=createInterface({input:process.stdin,crlfDelay:Infinity});
        for await (const line of lines) {
            timer=Timeout();
            const input=JSON.parse(line);
            if (input.width!==width || input.height!==height) {
                ({width,height}=input);
                await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
            }
            const {result,exceptionDetails}=await call('Runtime.evaluate',{
                expression:'('+Layout.toString()+')('+JSON.stringify(input)+')',awaitPromise:true,returnByValue:true
            });
            if (exceptionDetails || !result.value) throw new Error('Document layout failed');
            if (input.paint) result.value.png=(await call('Page.captureScreenshot',{format:'png',optimizeForSpeed:true})).data;
            process.stdout.write(JSON.stringify(result.value)+'\n');
            clearTimeout(timer);
        }
    } finally {
        clearTimeout(timer);
        timer=Timeout();
        if (browser.exitCode===null && !browser.killed) {
            if (Send) await Send('Browser.close').catch(()=>browser.kill());
            else browser.kill();
        }
        await closed;
        clearTimeout(timer);
        rmSync(profile,{recursive:true,force:true,maxRetries:5,retryDelay:100});
    }
}
try {
    await Render();
} catch {
    process.stdin.destroy();
    process.exitCode=1;
}
