import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {CompileSource,CompileTypeScriptProject,PortableRuntimeSources} from '../src/compiler/index.mjs';

const root=resolve('build/compiler100/array-copy');mkdirSync(root,{recursive:true});
const run=(exe,args)=>execFileSync(exe,args,{cwd:root,windowsHide:true,encoding:'utf8'}).trim();
const reference=[1,2],copy=reference.slice();assert.notEqual(reference,copy);copy[0]=7;assert.deepEqual(reference,[1,2]);
const programs=[
    {name:'javascript',entry:'Clone',result:()=>CompileSource('function Clone(/*#double[]*/a)/*#double[]*/{return a.slice();} function Join(/*#double[]*/a,/*#double[]*/b)/*#double[]*/{return a.concat(b);}',{targets:['python','kotlin','go']})},
    {name:'typescript',entry:'Clone',result:()=>CompileSource('export function Clone(a:number[]):number[]{return a.slice();} export function Join(a:number[],b:number[]):number[]{return a.concat(b);}',{language:'typescript',targets:['python','kotlin','go']})},
    {name:'typescript modules',entry:'Run',result:()=>CompileTypeScriptProject('source.ts',{'source.ts':"import {copy as clone, apply as execute, type Scalar as Value} from './other'; export function Run(a:number[]):number[]{return clone(a);} export function Join(a:number[],b:number[]):number[]{return a.concat(b);} export function RunCallback():Value{let n=10;const f=(x:number,y:number)=>n+=x-y;return execute(f,4,1)+execute(f,3,2);}",'other.ts':'export type Scalar=number; export function copy(a:number[]):number[]{return a.slice();} export function apply(f:(x:number,y:number)=>number,x:number,y:number):number{return f(x,y);}'},{targets:['python','kotlin','go']})}
];
const javaHome=process.env.MU_JAVA_HOME??process.env.JAVA_HOME,kotlinHome=process.env.MU_KOTLIN_HOME;
assert.ok(javaHome&&kotlinHome,'Set MU_JAVA_HOME and MU_KOTLIN_HOME');
const java=join(javaHome,'bin',process.platform==='win32'?'java.exe':'java');
for(const program of programs) for(const {target,methods} of program.result().outputs) {
    const runtime=readFileSync(PortableRuntimeSources[target],'utf8'),code=methods.map(m=>m.source).join('\n\n'),entry=(target==='go'?'Mu_':'mu_')+program.entry;
    let response;
    if(target==='python') {
        writeFileSync(join(root,'main.py'),runtime+'\n'+code+'\na=[1.0,2.0]\nb='+entry+'(a)\nassert b is not a and b==a\nb[0]=7.0\nassert a==[1.0,2.0] and b==[7.0,2.0]\nassert '+entry+'([])==[]\nc=mu_Join(a,[3.0])\nassert c==[1.0,2.0,3.0] and c is not a\nc[0]=9\nassert a[0]==1.0\n'+(program.name==='typescript modules'?'assert mu_RunCallback()==27.0\n':'')+'print("passed")\n');
        response=run(process.env.MU_PYTHON??'python',['main.py']);
    }else if(target==='kotlin') {
        writeFileSync(join(root,'Main.kt'),runtime+'\n'+code+'\nfun main(){val a=mutableListOf(1.0,2.0);val b='+entry+'(a);check(a!==b && a==b);b[0]=7.0;check(a==listOf(1.0,2.0) && b==listOf(7.0,2.0));check('+entry+'(mutableListOf()).isEmpty());val c=mu_Join(a,mutableListOf(3.0));check(c==listOf(1.0,2.0,3.0) && c!==a);c[0]=9.0;check(a[0]==1.0);'+(program.name==='typescript modules'?'check(mu_RunCallback()==27.0);':'')+'println("passed")}\n');
        run(java,['-cp',join(kotlinHome,'lib','*'),'org.jetbrains.kotlin.cli.jvm.K2JVMCompiler','-kotlin-home',kotlinHome,'-jvm-target','17','-d','classes','Main.kt']);
        response=run(java,['-cp',['classes',join(kotlinHome,'lib','kotlin-stdlib.jar')].join(process.platform==='win32'?';':':'),'MainKt']);
    }else {
        writeFileSync(join(root,'main.go'),runtime.replace('package generated','package main').replace('import "math"','import ("math";"fmt")')+'\n'+code+'\nfunc main(){a:=[]float64{1,2};b:='+entry+'(a);if &a[0]==&b[0] || b[0]!=1 {panic("copy")};b[0]=7;if a[0]!=1 || b[0]!=7 || len('+entry+'([]float64{}))!=0 {panic("mutation")};c:=Mu_Join(a,[]float64{3});if len(c)!=3 || c[2]!=3 || &c[0]==&a[0]{panic("concat")};c[0]=9;if a[0]!=1{panic("alias")};'+(program.name==='typescript modules'?'if Mu_RunCallback()!=27{panic("callback")};':'')+'fmt.Println("passed")}\n');
        const wsl=process.env.MU_NATIVE_WSL,exe=process.env.MU_GO??'go';
        const path=root.replace(/^([A-Za-z]):/,(_,d)=>'/mnt/'+d.toLowerCase()).replaceAll('\\','/');
        response=wsl?run('wsl',['-d',wsl,'--cd',path,'--',exe,'run','main.go']):run(exe,['run','main.go']);
    }
    assert.equal(response,'passed');
    console.log(program.name+' -> '+target+': copied array does not alias source');
}
