import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {CompileSource,PortableRuntimeSources} from '../src/compiler/index.mjs';

const root=resolve('build/compiler100/closure2');mkdirSync(root,{recursive:true});
const run=(exe,args)=>execFileSync(exe,args,{cwd:root,windowsHide:true,encoding:'utf8'}).trim();
const sources={
    javascript:'function Make(/*#double*/n)/*#numfn2*/{return (/*#double*/a,/*#double*/b)=>n+=a-b;} function Apply(/*#numfn2*/f,/*#double*/a,/*#double*/b)/*#double*/{return f(a,b);} function Order()/*#double*/{let /*#double*/n=1;const /*#numfn2*/f=(/*#double*/a,/*#double*/b)=>a-b;return f(n++,n++)+n;} function Params()/*#numfn2*/{return (/*#double*/a,/*#double*/b)=>a++ + ++b;}',
    typescript:'export function Make(n:number):(a:number,b:number)=>number{return (a:number,b:number)=>n+=a-b;} export function Apply(f:(a:number,b:number)=>number,a:number,b:number):number{return f(a,b);} export function Order():number{let n=1;const f=(a:number,b:number)=>a-b;return f(n++,n++)+n;} export function Params():(a:number,b:number)=>number{return (a:number,b:number)=>a++ + ++b;}'
};
const js=Function(sources.javascript+';return {Make,Apply,Order,Params};')(),f=js.Make(10),other=js.Make(2);
const expected=[f(4,1),js.Apply(f,3,2),other(4,1),js.Order(),js.Params()(2,3)];
assert.deepEqual(expected,[13,14,5,2,6]);
const javaHome=process.env.MU_JAVA_HOME??process.env.JAVA_HOME,kotlinHome=process.env.MU_KOTLIN_HOME;
assert.ok(javaHome&&kotlinHome,'Set MU_JAVA_HOME and MU_KOTLIN_HOME');
const java=join(javaHome,'bin',process.platform==='win32'?'java.exe':'java');
for(const language of ['javascript','typescript']) {
    const outputs=CompileSource(sources[language],{language,targets:['python','kotlin','go']}).outputs;
    for(const {target,methods} of outputs) {
        const runtime=readFileSync(PortableRuntimeSources[target],'utf8'),code=methods.map(m=>m.source).join('\n\n');
        let response;
        if(target==='python') {
            writeFileSync(join(root,'main.py'),runtime+'\n'+code+'\nf=mu_Make(10)\ng=mu_Make(2)\nv=[f(4,1),mu_Apply(f,3,2),g(4,1),mu_Order(),mu_Params()(2,3)]\nprint(",".join(str(x).removesuffix(".0") for x in v))\n');
            response=run(process.env.MU_PYTHON??'python',['main.py']);
        }else if(target==='kotlin') {
            writeFileSync(join(root,'Main.kt'),runtime+'\n'+code+'\nfun main(){val f=mu_Make(10.0);val g=mu_Make(2.0);val v=listOf(f(4.0,1.0),mu_Apply(f,3.0,2.0),g(4.0,1.0),mu_Order(),mu_Params()(2.0,3.0));println(v.joinToString(","){it.toString().removeSuffix(".0")})}\n');
            run(java,['-cp',join(kotlinHome,'lib','*'),'org.jetbrains.kotlin.cli.jvm.K2JVMCompiler','-kotlin-home',kotlinHome,'-jvm-target','17','-d','classes','Main.kt']);
            response=run(java,['-cp',['classes',join(kotlinHome,'lib','kotlin-stdlib.jar')].join(process.platform==='win32'?';':':'),'MainKt']);
        }else {
            writeFileSync(join(root,'main.go'),runtime.replace('package generated','package main').replace('import "math"','import ("math";"fmt")')+'\n'+code+'\nfunc main(){f:=Mu_Make(10);g:=Mu_Make(2);v:=[]float64{f(4,1),Mu_Apply(f,3,2),g(4,1),Mu_Order(),Mu_Params()(2,3)};for i,x:=range v{if i>0{fmt.Print(",")};fmt.Print(x)};fmt.Println()}\n');
            const wsl=process.env.MU_NATIVE_WSL,exe=process.env.MU_GO??'go';
            const path=root.replace(/^([A-Za-z]):/,(_,d)=>'/mnt/'+d.toLowerCase()).replaceAll('\\','/');
            response=wsl?run('wsl',['-d',wsl,'--cd',path,'--',exe,'run','main.go']):run(exe,['run','main.go']);
        }
        assert.equal(response,expected.join(','));
        console.log(language+' -> '+target+': two-argument closures, captures and order match JavaScript');
    }
}
