import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {CompileSource, CompileTypeScriptProject, PortableRuntimeSources} from '../src/compiler/index.mjs';
import {cases,expectations} from '../test/fixtures/portable-scalar-cases.mjs';
const root=resolve('build/compiler100/portable');mkdirSync(root,{recursive:true});
const run=(exe,args,options={})=>execFileSync(exe,args,{cwd:root,windowsHide:true,encoding:'utf8',maxBuffer:8*1024*1024,...options});
const wsl=process.env.MU_NATIVE_WSL;
const linuxPath=p=>p.replace(/^([A-Za-z]):/,(_,d)=>'/mnt/'+d.toLowerCase()).replaceAll('\\','/');
const javaHome=process.env.MU_JAVA_HOME??process.env.JAVA_HOME;
const kotlinHome=process.env.MU_KOTLIN_HOME;
assert.ok(javaHome && kotlinHome,'Set MU_JAVA_HOME and MU_KOTLIN_HOME; unavailable targets must not be skipped.');
const java=join(javaHome,'bin',process.platform==='win32'?'java.exe':'java');
const literal=(x,t)=>{
    if(Array.isArray(x)) return (t==='python'?'[':t==='go'?'[]float64{':'mutableListOf<Double>(')+x.map(item=>literal(item,t)).join(',')+(t==='python'?']':t==='go'?'}':')');
    if(typeof x==='boolean') return t==='python'?(x?'True':'False'):String(x);
    if(Number.isNaN(x)) return {python:"float('nan')",go:'math.NaN()',kotlin:'Double.NaN'}[t];
    if(!Number.isFinite(x)) return {python:`float('${x<0?'-':''}inf')`,go:`math.Inf(${x<0?-1:1})`,kotlin:`Double.${x<0?'NEGATIVE':'POSITIVE'}_INFINITY`}[t];
    if(Object.is(x,-0))return t==='go'?'math.Copysign(0,-1)':'-0.0';
    const text=String(x);return /[.eE]/.test(text)?text:text+'.0';
};
const reports=[];
for(const language of ['javascript','typescript']) {
    const source=cases.map(c=>c[language==='typescript'?'ts':'js']).join('\n');
    const targets=['python','kotlin','go'];
    const result=language==='typescript'
        ? CompileTypeScriptProject('source.ts',{'source.ts':"import type {Digit} from './types';\nimport {twice as helperScalar} from './helper';\n"+source.replace('type Digit = 1 | 2;','').replace('export function helperScalar(x:number):number{return x*2;}',''),'types.ts':'export type Digit = 1 | 2;','helper.ts':'export function twice(x:number):number{return x*2;}'}, {targets})
        : CompileSource(source,{language,targets});
    for(const output of result.outputs) {
        const target=output.target;
        const runtime=readFileSync(PortableRuntimeSources[target],'utf8');
        const methods=output.methods.map(m=>m.source).join('\n\n');
        const calls=expectations.map(e=>(target==='go'?'Mu_':'mu_')+e.name+'('+e.args.map(a=>literal(a,target)).join(',')+')');
        let actual;
        if(target==='python') {
            writeFileSync(join(root,'main.py'),runtime+'\nimport struct\n'+methods+`\ndef encode(x):\n    if isinstance(x,bool): return str(x).lower()\n    return 'nan' if math.isnan(x) else struct.pack('>d',x).hex()\n`+calls.map(c=>`print(encode(${c}))`).join('\n'));
            actual=run(process.env.MU_PYTHON??'python',['main.py']);
        }else if(target==='go') {
            writeFileSync(join(root,'main.go'),runtime.replace('package generated','package main').replace('import "math"','import ("math";"fmt")')+'\n'+methods+`\nfunc encode(v interface{}) string { if b,ok:=v.(bool);ok {return fmt.Sprint(b)}; x:=v.(float64);if math.IsNaN(x){return "nan"};return fmt.Sprintf("%016x",math.Float64bits(x)) }\nfunc main(){\n`+calls.map(c=>`fmt.Println(encode(${c}))`).join('\n')+'\n}');
            const exe=process.env.MU_GO??'go';
            actual=wsl?run('wsl',['-d',wsl,'--cd',linuxPath(root),'--',exe,'run','main.go']):run(exe,['run','main.go']);
        }else {
            const chunks=[];for(let i=0;i<calls.length;i+=100)chunks.push(calls.slice(i,i+100));
            writeFileSync(join(root,'Main.kt'),runtime+'\n'+methods+`\nprivate fun encode(v: Any): String { if(v is Boolean) return v.toString(); val x=v as Double; return if(x.isNaN()) "nan" else java.lang.Long.toUnsignedString(x.toRawBits(),16).padStart(16,'0') }\n`+chunks.map((chunk,i)=>`fun part${i}(){\n${chunk.map(c=>'println(encode('+c+'))').join('\n')}\n}`).join('\n')+'\nfun main(){'+chunks.map((_,i)=>`part${i}()`).join(';')+'}\n');
            run(java,['-cp',join(kotlinHome,'lib','*'),'org.jetbrains.kotlin.cli.jvm.K2JVMCompiler','-kotlin-home',kotlinHome,'-jvm-target','17','-d','classes','Main.kt']);
            actual=run(java,['-cp',['classes',join(kotlinHome,'lib','kotlin-stdlib.jar')].join(process.platform==='win32'?';':':'),'MainKt']);
        }
        const lines=actual.trim().split(/\r?\n/);assert.equal(lines.length,expectations.length);
        lines.forEach((value,i)=>assert.equal(value,expectations[i].expected,`${language} -> ${target} ${expectations[i].name}(${expectations[i].args.map(String)}) #${i}`));
        reports.push({language,target,status:'passed',executedComparisons:lines.length});console.log(JSON.stringify(reports.at(-1)));
        writeFileSync(join(root,'results.json'),JSON.stringify(reports,null,2));
    }
}
