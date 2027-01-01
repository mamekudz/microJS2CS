import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {CompileSource,PortableRuntimeSources} from '../src/compiler/index.mjs';

const root=resolve('build/compiler100/arrays');mkdirSync(root,{recursive:true});
const run=(exe,args)=>execFileSync(exe,args,{cwd:root,windowsHide:true,encoding:'utf8'}).trim();
const javaHome=process.env.MU_JAVA_HOME??process.env.JAVA_HOME, kotlinHome=process.env.MU_KOTLIN_HOME;
assert.ok(javaHome && kotlinHome,'Set MU_JAVA_HOME and MU_KOTLIN_HOME');
const java=join(javaHome,'bin',process.platform==='win32'?'java.exe':'java');
const sources={
    typescript:'export function Identity(a:number[]):number[]{const b=a;return b;} export function Make(seed:number):(y:number)=>number{return (y:number)=>seed+y;} export function MakeSquare():(y:number)=>number{return (y:number)=>y*y;} export function MakeZero(seed:number):()=>number{return ()=>seed;} export function ApplyZero(fn:()=>number):number{return fn();} export function Apply(fn:(y:number)=>number,v:number):number{return fn(v);} export function Capture(x:number):number{const f=(y:number)=>x+y;return f(3);} export function UseFactory(x:number):number{const f=Make(x);return f(3);} export function Once(fn:(x:number)=>number):number{return [fn(1)].length;} export function Order(fn:(x:number)=>number):number{return ((a:number,b:number)=>a-b)(fn(1),fn(2));}',
    javascript:'function Identity(/*#double[]*/a)/*#double[]*/{const /*#double[]*/b=a;return b;} function Make(/*#double*/seed)/*#numfn*/{return (/*#double*/y)=>seed+y;} function MakeSquare()/*#numfn*/{return (/*#double*/y)=>y*y;} function MakeZero(/*#double*/seed)/*#numfn0*/{return ()=>seed;} function ApplyZero(/*#numfn0*/fn)/*#double*/{return fn();} function Apply(/*#numfn*/fn,/*#double*/v)/*#double*/{return fn(v);} function Capture(/*#double*/x)/*#double*/{const /*#numfn*/f=(/*#double*/y)=>x+y;return f(3);} function UseFactory(/*#double*/x)/*#double*/{return ((/*#double*/y)=>x+y)(3);} function Once(/*#numfn*/fn)/*#double*/{return [fn(1)].length;} function Order(/*#numfn*/fn)/*#double*/{return ((/*#double*/a,/*#double*/b)=>a-b)(fn(1),fn(2));}'
};
// Test fixtures are trusted; this executes JavaScript solely as the independent oracle.
const oracle=Function(sources.javascript+';return {Identity,Make,MakeSquare,MakeZero,ApplyZero,Apply,Capture,UseFactory,Once,Order};')();
const original=[1,2],same=oracle.Identity(original);assert.equal(same,original);
const expected=[oracle.Make(4)(3),oracle.Make(9)(3),oracle.Apply(oracle.Make(4),2),oracle.Capture(5),oracle.UseFactory(5)];
assert.deepEqual(expected,[7,12,6,8,8]);
let oracleCalls=0;assert.equal(oracle.Once(x=>{oracleCalls++;return x+1;}),1);assert.equal(oracleCalls,1);
assert.equal(oracle.ApplyZero(oracle.MakeZero(42)),42);
const squareBits=Buffer.alloc(8);squareBits.writeDoubleBE(oracle.MakeSquare()(9007199254740993));
const oracleOrder=[];assert.equal(oracle.Order(x=>{oracleOrder.push(x);return x+1;}),-1);assert.deepEqual(oracleOrder,[1,2]);
for(const language of ['javascript','typescript']) {
const result=CompileSource(sources[language],{language,targets:['python','kotlin','go']});
for(const output of result.outputs) {
    const target=output.target, runtime=readFileSync(PortableRuntimeSources[target],'utf8'), method=output.methods.map(m=>m.source).join('\n\n');
    let response;
    if(target==='python') {
        writeFileSync(join(root,'main.py'),runtime+'\nimport struct\n'+method+'\na=[1.0,2.0]\nb=mu_Identity(a)\nassert b is a\nb[0]=7.0\nassert a[0]==7.0\nf=mu_Make(4.0)\ng=mu_Make(9.0)\nassert f(3.0)==7.0 and g(3.0)==12.0 and mu_Apply(f,2.0)==6.0 and mu_Capture(5.0)==8.0 and mu_UseFactory(5.0)==8.0\nassert mu_ApplyZero(mu_MakeZero(42.0))==42.0\nassert mu_ApplyZero(lambda:9007199254740993)==9007199254740992.0\nassert struct.pack(">d",mu_MakeSquare()(9007199254740993)).hex()=='+JSON.stringify(squareBits.toString('hex'))+'\nassert mu_Apply(lambda _:9007199254740993,0.0)==9007199254740992.0\ncalls=[]\ndef cb(x):\n    calls.append(x)\n    return x+1\nassert mu_Once(cb)==1.0 and calls==[1.0]\ncalls.clear()\nassert mu_Order(cb)==-1.0 and calls==[1.0,2.0]\nprint("passed")\n');
        response=run(process.env.MU_PYTHON??'python',['main.py']);
    }else if(target==='kotlin') {
        writeFileSync(join(root,'Main.kt'),runtime+'\n'+method+'\nfun main(){ val a=mutableListOf(1.0,2.0); val b=mu_Identity(a); check(a===b); b[0]=7.0; check(a[0]==7.0); val f=mu_Make(4.0); val g=mu_Make(9.0); check(f(3.0)==7.0 && g(3.0)==12.0 && mu_Apply(f,2.0)==6.0 && mu_Capture(5.0)==8.0 && mu_UseFactory(5.0)==8.0); check(mu_ApplyZero(mu_MakeZero(42.0))==42.0); val calls=mutableListOf<Double>(); val cb:(Double)->Double={x -> calls.add(x); x+1}; check(mu_Once(cb)==1.0 && calls==listOf(1.0)); calls.clear(); check(mu_Order(cb)==-1.0 && calls==listOf(1.0,2.0)); println("passed") }\n');
        run(java,['-cp',join(kotlinHome,'lib','*'),'org.jetbrains.kotlin.cli.jvm.K2JVMCompiler','-kotlin-home',kotlinHome,'-jvm-target','17','-d','classes','Main.kt']);
        response=run(java,['-cp',['classes',join(kotlinHome,'lib','kotlin-stdlib.jar')].join(process.platform==='win32'?';':':'),'MainKt']);
    }else {
        writeFileSync(join(root,'main.go'),runtime.replace('package generated','package main').replace('import "math"','import ("math";"fmt")')+'\n'+method+'\nfunc main(){ a:=[]float64{1,2};b:=Mu_Identity(a);if &a[0]!=&b[0]{panic("identity")};b[0]=7;if a[0]!=7{panic("alias")};f:=Mu_Make(4);g:=Mu_Make(9);if f(3)!=7 || g(3)!=12 || Mu_Apply(f,2)!=6 || Mu_Capture(5)!=8 || Mu_UseFactory(5)!=8 {panic("closure")};if Mu_ApplyZero(Mu_MakeZero(42))!=42{panic("zero closure")};calls:=[]float64{};cb:=func(x float64)float64{calls=append(calls,x);return x+1};if Mu_Once(cb)!=1 || len(calls)!=1 || calls[0]!=1 {panic("effect")};calls=nil;if Mu_Order(cb)!=-1 || len(calls)!=2 || calls[0]!=1 || calls[1]!=2 {panic("order")};fmt.Println("passed") }\n');
        const wsl=process.env.MU_NATIVE_WSL, exe=process.env.MU_GO??'go';
        const path=root.replace(/^([A-Za-z]):/,(_,d)=>'/mnt/'+d.toLowerCase()).replaceAll('\\','/');
        response=wsl?run('wsl',['-d',wsl,'--cd',path,'--',exe,'run','main.go']):run(exe,['run','main.go']);
    }
    assert.equal(response,'passed');console.log(language+' -> '+target+': array alias and escaping closure passed');
}
}
