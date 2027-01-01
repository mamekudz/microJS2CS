import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {PrepareClassArtifact} from '../src/prepare-class.mjs';
import {ConvertClass} from '../src/class.mjs';
import {PortableRuntimeSources} from '../src/compiler/index.mjs';

const root=resolve('build/compiler100/class-inheritance');mkdirSync(root,{recursive:true});
const run=(exe,args)=>execFileSync(exe,args,{cwd:root,windowsHide:true,encoding:'utf8'}).trim();
const base='class Base { constructor(/*#double*/x){this.x=x;} Add(/*#double*/v)/*#double*/{return this.x+=v;} }';
const child='class Child extends Base { constructor(/*#double*/x,/*#double*/y){super(x);this.y=y;} Sum()/*#double*/{return this.x+this.y;} AddY(/*#double*/v)/*#double*/{return this.y+=v;} }';
const [Base,Child]=Function(base+';'+child+';return [Base,Child];')();
const c=new Child(3,5),baseRef=c,other=new Child(10,20);
assert.ok(c instanceof Child && c instanceof Base && c===baseRef && c!==other);
const expected=[c.Sum(),baseRef.Add(2),c.Sum(),c.AddY(3),c.Sum(),other.Sum()];
assert.deepEqual(expected,[8,5,10,8,13,30]);
const artifact=PrepareClassArtifact(child,{types:{x:'double',y:'double'},bases:{Base:base}});
const javaHome=process.env.MU_JAVA_HOME??process.env.JAVA_HOME,kotlinHome=process.env.MU_KOTLIN_HOME;
assert.ok(javaHome&&kotlinHome,'Set MU_JAVA_HOME and MU_KOTLIN_HOME');
const java=join(javaHome,'bin',process.platform==='win32'?'java.exe':'java');
for(const target of ['python','kotlin','go']) {
    const runtime=readFileSync(PortableRuntimeSources[target],'utf8'),code=ConvertClass(artifact,{target});
    let response;
    if(target==='python') {
        writeFileSync(join(root,'main.py'),runtime+'\n'+code+'\nc=MuClass_Child(3,5)\na=c\nother=MuClass_Child(10,20)\nassert isinstance(c,MuClass_Base) and isinstance(c,MuClass_Child) and a is c and c is not other\nv=[c.mu_Sum(),a.mu_Add(2),c.mu_Sum(),c.mu_AddY(3),c.mu_Sum(),other.mu_Sum()]\nprint(",".join(str(x).removesuffix(".0") for x in v))\n');
        response=run(process.env.MU_PYTHON??'python',['main.py']);
    }else if(target==='kotlin') {
        writeFileSync(join(root,'Main.kt'),runtime+'\n'+code+'\nfun main(){val c=MuClass_Child(3.0,5.0);val a:MuClass_Base=c;val other=MuClass_Child(10.0,20.0);check(a===c && c!==other);val v=listOf(c.mu_Sum(),a.mu_Add(2.0),c.mu_Sum(),c.mu_AddY(3.0),c.mu_Sum(),other.mu_Sum());println(v.joinToString(","){it.toString().removeSuffix(".0")})}\n');
        run(java,['-cp',join(kotlinHome,'lib','*'),'org.jetbrains.kotlin.cli.jvm.K2JVMCompiler','-kotlin-home',kotlinHome,'-jvm-target','17','-d','classes','Main.kt']);
        response=run(java,['-cp',['classes',join(kotlinHome,'lib','kotlin-stdlib.jar')].join(process.platform==='win32'?';':':'),'MainKt']);
    }else {
        writeFileSync(join(root,'main.go'),runtime.replace('package generated','package main').replace('import "math"','import ("math";"fmt")')+'\n'+code+'\nfunc main(){c:=NewMuClass_Child(3,5);a:=c.MuClass_Base;other:=NewMuClass_Child(10,20);if a!=c.MuClass_Base || c==other{panic("identity")};v:=[]float64{c.Mu_Sum(),a.Mu_Add(2),c.Mu_Sum(),c.Mu_AddY(3),c.Mu_Sum(),other.Mu_Sum()};for i,x:=range v{if i>0{fmt.Print(",")};fmt.Print(x)};fmt.Println()}\n');
        const wsl=process.env.MU_NATIVE_WSL,exe=process.env.MU_GO??'go';
        const path=root.replace(/^([A-Za-z]):/,(_,d)=>'/mnt/'+d.toLowerCase()).replaceAll('\\','/');
        response=wsl?run('wsl',['-d',wsl,'--cd',path,'--',exe,'run','main.go']):run(exe,['run','main.go']);
    }
    assert.equal(response,expected.join(','));
    console.log(target+': base initialization, inherited method and shared fields match JavaScript');
}
