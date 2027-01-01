import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {PrepareClassArtifact} from '../src/prepare-class.mjs';
import {ConvertClass} from '../src/class.mjs';
import {PortableRuntimeSources} from '../src/compiler/index.mjs';

const root=resolve('build/compiler100/class-write');mkdirSync(root,{recursive:true});
const run=(exe,args)=>execFileSync(exe,args,{cwd:root,windowsHide:true,encoding:'utf8'}).trim();
const source='class Counter { constructor(/*#double*/x,/*#double*/y){this.x=x;this.y=y;} Step(/*#double*/v)/*#double*/{return (this.x+=v)+this.x++;} Nested()/*#double*/{return this.x+=(this.x=3);} Conditional(/*#bool*/b)/*#double*/{return b ? ++this.x : this.y--;} Read()/*#double*/{return this.x+this.y;} }';
const Counter=Function(source+';return Counter;')();
const c=new Counter(2,7),other=new Counter(10,20),alias=c;
const expected=[c.Step(3),c.Read(),alias.Nested(),c.Read(),c.Conditional(false),c.Conditional(true),other.Read(),c.Read()];
assert.deepEqual(expected,[10,13,9,16,7,10,30,16]);
const artifact=PrepareClassArtifact(source,{types:{x:'double',y:'double'}});
const javaHome=process.env.MU_JAVA_HOME??process.env.JAVA_HOME,kotlinHome=process.env.MU_KOTLIN_HOME;
assert.ok(javaHome&&kotlinHome,'Set MU_JAVA_HOME and MU_KOTLIN_HOME');
const java=join(javaHome,'bin',process.platform==='win32'?'java.exe':'java');
for(const target of ['python','kotlin','go']) {
    const runtime=readFileSync(PortableRuntimeSources[target],'utf8'),code=ConvertClass(artifact,{target});
    let response;
    if(target==='python') {
        writeFileSync(join(root,'main.py'),runtime+'\n'+code+'\nc=MuClass_Counter(2,7)\nother=MuClass_Counter(10,20)\na=c\nv=[c.mu_Step(3),c.mu_Read(),a.mu_Nested(),c.mu_Read(),c.mu_Conditional(False),c.mu_Conditional(True),other.mu_Read(),c.mu_Read()]\nprint(",".join(str(x).removesuffix(".0") for x in v))\n');
        response=run(process.env.MU_PYTHON??'python',['main.py']);
    }else if(target==='kotlin') {
        writeFileSync(join(root,'Main.kt'),runtime+'\n'+code+'\nfun main(){val c=MuClass_Counter(2.0,7.0);val other=MuClass_Counter(10.0,20.0);val a=c;val v=listOf(c.mu_Step(3.0),c.mu_Read(),a.mu_Nested(),c.mu_Read(),c.mu_Conditional(false),c.mu_Conditional(true),other.mu_Read(),c.mu_Read());println(v.joinToString(","){it.toString().removeSuffix(".0")})}\n');
        run(java,['-cp',join(kotlinHome,'lib','*'),'org.jetbrains.kotlin.cli.jvm.K2JVMCompiler','-kotlin-home',kotlinHome,'-jvm-target','17','-d','classes','Main.kt']);
        response=run(java,['-cp',['classes',join(kotlinHome,'lib','kotlin-stdlib.jar')].join(process.platform==='win32'?';':':'),'MainKt']);
    }else {
        writeFileSync(join(root,'main.go'),runtime.replace('package generated','package main').replace('import "math"','import ("math";"fmt")')+'\n'+code+'\nfunc main(){c:=NewMuClass_Counter(2,7);other:=NewMuClass_Counter(10,20);a:=c;v:=[]float64{c.Mu_Step(3),c.Mu_Read(),a.Mu_Nested(),c.Mu_Read(),c.Mu_Conditional(false),c.Mu_Conditional(true),other.Mu_Read(),c.Mu_Read()};for i,x:=range v{if i>0{fmt.Print(",")};fmt.Print(x)};fmt.Println()}\n');
        const wsl=process.env.MU_NATIVE_WSL,exe=process.env.MU_GO??'go';
        const path=root.replace(/^([A-Za-z]):/,(_,d)=>'/mnt/'+d.toLowerCase()).replaceAll('\\','/');
        response=wsl?run('wsl',['-d',wsl,'--cd',path,'--',exe,'run','main.go']):run(exe,['run','main.go']);
    }
    assert.equal(response,expected.join(','));
    console.log(target+': field assignments, aliasing and evaluation order match JavaScript');
}
