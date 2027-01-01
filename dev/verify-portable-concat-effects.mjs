import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {CompileSource,PortableRuntimeSources} from '../src/compiler/index.mjs';
const root=resolve('build/compiler100/concat-effects');mkdirSync(root,{recursive:true});
const run=(exe,args)=>execFileSync(exe,args,{cwd:root,windowsHide:true,encoding:'utf8'}).trim();
const a=[1,2],cb=x=>{a[0]=5;return x+2;},expected=a.concat([cb(1)]);assert.deepEqual(expected,[5,2,3]);
const source='export function Merge(a:number[],f:(x:number)=>number):number[]{return a.concat([f(1)]);}';
const j=process.env.MU_JAVA_HOME??process.env.JAVA_HOME,k=process.env.MU_KOTLIN_HOME;assert.ok(j&&k);const java=join(j,'bin',process.platform==='win32'?'java.exe':'java');
for(const {target,methods} of CompileSource(source,{language:'typescript',targets:['python','kotlin','go']}).outputs){
 const runtime=readFileSync(PortableRuntimeSources[target],'utf8'),code=methods[0].source;let output;
 if(target==='python'){writeFileSync(join(root,'main.py'),runtime+'\n'+code+'\na=[1.0,2.0]\ndef cb(x):\n    a[0]=5.0\n    return x+2\nr=mu_Merge(a,cb)\nassert r==[5.0,2.0,3.0] and r is not a\nprint("passed")\n');output=run(process.env.MU_PYTHON??'python',['main.py']);}
 else if(target==='kotlin'){writeFileSync(join(root,'Main.kt'),runtime+'\n'+code+'\nfun main(){val a=mutableListOf(1.0,2.0);val r=mu_Merge(a){x->a[0]=5.0;x+2.0};check(r==listOf(5.0,2.0,3.0) && r!==a);println("passed")}\n');run(java,['-cp',join(k,'lib','*'),'org.jetbrains.kotlin.cli.jvm.K2JVMCompiler','-kotlin-home',k,'-jvm-target','17','-d','classes','Main.kt']);output=run(java,['-cp',['classes',join(k,'lib','kotlin-stdlib.jar')].join(process.platform==='win32'?';':':'),'MainKt']);}
 else {writeFileSync(join(root,'main.go'),runtime.replace('package generated','package main').replace('import "math"','import ("math";"fmt")')+'\n'+code+'\nfunc main(){a:=[]float64{1,2};r:=Mu_Merge(a,func(x float64)float64{a[0]=5;return x+2});if len(r)!=3 || r[0]!=5 || r[2]!=3 || &r[0]==&a[0] {panic("order")};fmt.Println("passed")}\n');const w=process.env.MU_NATIVE_WSL,e=process.env.MU_GO??'go',p=root.replace(/^([A-Za-z]):/,(_,d)=>'/mnt/'+d.toLowerCase()).replaceAll('\\','/');output=w?run('wsl',['-d',w,'--cd',p,'--',e,'run','main.go']):run(e,['run','main.go']);}
 assert.equal(output,'passed');console.log(target+': concat reads receiver after argument effects');
}
