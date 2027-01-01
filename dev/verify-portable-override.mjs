import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {PrepareClassArtifact} from '../src/prepare-class.mjs';
import {ConvertClass} from '../src/class.mjs';
import {PortableRuntimeSources} from '../src/compiler/index.mjs';
const root=resolve('build/compiler100/override');mkdirSync(root,{recursive:true});
const run=(exe,args)=>execFileSync(exe,args,{cwd:root,windowsHide:true,encoding:'utf8'}).trim();
const a='class Base {constructor(/*#double*/x){this.x=x;} Read(/*#double*/v)/*#double*/{return this.x+v;} Inc()/*#double*/{return ++this.x;}}';
const b='class Middle extends Base {constructor(/*#double*/x){super(x);} Read(/*#double*/v)/*#double*/{return super.Read(v)+10;}}';
const c='class Leaf extends Middle {constructor(/*#double*/x){super(x);} Read(/*#double*/v)/*#double*/{return super.Read(v)+super.Inc()+20;}}';
const [Base,Middle,Leaf]=Function(a+';'+b+';'+c+';return [Base,Middle,Leaf];')();
const leaf=new Leaf(3),mid=new Middle(2),plain=new Base(1),baseRef=leaf;
assert.ok(leaf instanceof Base && leaf instanceof Middle && leaf instanceof Leaf);
const expected=[plain.Read(1),mid.Read(1),leaf.Read(1),baseRef.Inc(),baseRef.Read(1),mid.Read(1)];
assert.deepEqual(expected,[2,13,38,5,42,13]);
const artifact=PrepareClassArtifact(c,{types:{x:'double'},bases:{Base:a,Middle:b}});
const javaHome=process.env.MU_JAVA_HOME??process.env.JAVA_HOME,kotlinHome=process.env.MU_KOTLIN_HOME;
assert.ok(javaHome&&kotlinHome,'Set MU_JAVA_HOME and MU_KOTLIN_HOME');
const java=join(javaHome,'bin',process.platform==='win32'?'java.exe':'java');
for(const target of ['python','kotlin','go']) {
    const runtime=readFileSync(PortableRuntimeSources[target],'utf8'),code=ConvertClass(artifact,{target});let response;
    if(target==='python') {
        writeFileSync(join(root,'main.py'),runtime+'\n'+code+'\na=MuClass_Base(1)\nb=MuClass_Middle(2)\nc=MuClass_Leaf(3)\nr=c\nassert isinstance(c,MuClass_Base) and isinstance(c,MuClass_Middle)\nv=[a.mu_Read(1),b.mu_Read(1),c.mu_Read(1),r.mu_Inc(),r.mu_Read(1),b.mu_Read(1)]\nprint(",".join(str(x).removesuffix(".0") for x in v))\n');
        response=run(process.env.MU_PYTHON??'python',['main.py']);
    } else if(target==='kotlin') {
        writeFileSync(join(root,'Main.kt'),runtime+'\n'+code+'\nfun main(){val a=MuClass_Base(1.0);val b=MuClass_Middle(2.0);val c=MuClass_Leaf(3.0);val r:MuClass_Base=c;val v=listOf(a.mu_Read(1.0),b.mu_Read(1.0),c.mu_Read(1.0),r.mu_Inc(),r.mu_Read(1.0),b.mu_Read(1.0));println(v.joinToString(","){it.toString().removeSuffix(".0")})}\n');
        run(java,['-cp',join(kotlinHome,'lib','*'),'org.jetbrains.kotlin.cli.jvm.K2JVMCompiler','-kotlin-home',kotlinHome,'-jvm-target','17','-d','classes','Main.kt']);
        response=run(java,['-cp',['classes',join(kotlinHome,'lib','kotlin-stdlib.jar')].join(process.platform==='win32'?';':':'),'MainKt']);
    } else {
        writeFileSync(join(root,'main.go'),runtime.replace('package generated','package main').replace('import "math"','import ("math";"fmt")')+'\n'+code+'\nfunc main(){a:=NewMuClass_Base(1);b:=NewMuClass_Middle(2);c:=NewMuClass_Leaf(3);r:=c.MuClass_Middle.MuClass_Base;v:=[]float64{a.Mu_Read(1),b.Mu_Read(1),c.Mu_Read(1),r.Mu_Inc(),r.Mu_Read(1),b.Mu_Read(1)};for i,x:=range v{if i>0{fmt.Print(",")};fmt.Print(x)};fmt.Println()}\n');
        const wsl=process.env.MU_NATIVE_WSL,exe=process.env.MU_GO??'go',path=root.replace(/^([A-Za-z]):/,(_,d)=>'/mnt/'+d.toLowerCase()).replaceAll('\\','/');
        response=wsl?run('wsl',['-d',wsl,'--cd',path,'--',exe,'run','main.go']):run(exe,['run','main.go']);
    }
    assert.equal(response,expected.join(','));console.log(target+': multilevel override and base-view dispatch match JavaScript');
}
