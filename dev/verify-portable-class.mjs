import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {PrepareClassArtifact} from '../src/prepare-class.mjs';
import {ConvertClass} from '../src/class.mjs';
import {PortableRuntimeSources} from '../src/compiler/index.mjs';

const root=resolve('build/compiler100/classes');mkdirSync(root,{recursive:true});
const run=(exe,args)=>execFileSync(exe,args,{cwd:root,windowsHide:true,encoding:'utf8'}).trim();
const source='class Point { constructor(/*#double*/x,/*#double*/y,/*#bool*/active){this.x=x;this.y=y;this.active=active;} Sum(/*#double*/d)/*#double*/{return this.x+this.y+d;} Active()/*#bool*/{return this.active;} Magnitude()/*#double*/{return Math.sqrt(this.x*this.x+this.y*this.y);} }';
const Point=Function(source+';return Point;')();
const p=new Point(3,4,true),q=new Point(0,2,false),alias=p;
assert.notEqual(p,q);assert.equal(alias,p);
const expected=[p.Sum(2),p.Magnitude(),p.Active(),q.Sum(2),q.Active()];
p.x=6;expected.push(alias.Sum(2));
assert.deepEqual(expected,[9,5,true,4,false,12]);
const artifact=PrepareClassArtifact(source,{types:{x:'double',y:'double',active:'bool'}});
const javaHome=process.env.MU_JAVA_HOME??process.env.JAVA_HOME,kotlinHome=process.env.MU_KOTLIN_HOME;
assert.ok(javaHome&&kotlinHome,'Set MU_JAVA_HOME and MU_KOTLIN_HOME');
const java=join(javaHome,'bin',process.platform==='win32'?'java.exe':'java');
for(const target of ['python','kotlin','go']) {
    const runtime=readFileSync(PortableRuntimeSources[target],'utf8'), code=ConvertClass(artifact,{target});
    let response;
    if(target==='python') {
        writeFileSync(join(root,'main.py'),runtime+'\n'+code+'\np=MuClass_Point(3,4,True)\nq=MuClass_Point(0,2,False)\na=p\nassert p is not q and a is p\nvalues=[p.mu_Sum(2),p.mu_Magnitude(),p.mu_Active(),q.mu_Sum(2),q.mu_Active()]\np.muField0=6\nvalues.append(a.mu_Sum(2))\nprint(",".join(str(x).lower().removesuffix(".0") for x in values))\n');
        response=run(process.env.MU_PYTHON??'python',['main.py']);
    }else if(target==='kotlin') {
        writeFileSync(join(root,'Main.kt'),runtime+'\n'+code+'\nfun main(){ val p=MuClass_Point(3.0,4.0,true); val q=MuClass_Point(0.0,2.0,false); val a=p; check(p !== q && a === p); val v=mutableListOf<Any>(p.mu_Sum(2.0),p.mu_Magnitude(),p.mu_Active(),q.mu_Sum(2.0),q.mu_Active()); p.muField0=6.0; v.add(a.mu_Sum(2.0)); println(v.joinToString(","){it.toString().removeSuffix(".0")}) }\n');
        run(java,['-cp',join(kotlinHome,'lib','*'),'org.jetbrains.kotlin.cli.jvm.K2JVMCompiler','-kotlin-home',kotlinHome,'-jvm-target','17','-d','classes','Main.kt']);
        response=run(java,['-cp',['classes',join(kotlinHome,'lib','kotlin-stdlib.jar')].join(process.platform==='win32'?';':':'),'MainKt']);
    }else {
        writeFileSync(join(root,'main.go'),runtime.replace('package generated','package main').replace('import "math"','import ("math";"fmt")')+'\n'+code+'\nfunc main(){p:=NewMuClass_Point(3,4,true);q:=NewMuClass_Point(0,2,false);a:=p;if p==q || a!=p {panic("identity")};fmt.Printf("%v,%v,%v,%v,%v,",p.Mu_Sum(2),p.Mu_Magnitude(),p.Mu_Active(),q.Mu_Sum(2),q.Mu_Active());p.MuField0=6;fmt.Println(a.Mu_Sum(2))}\n');
        const wsl=process.env.MU_NATIVE_WSL,exe=process.env.MU_GO??'go';
        const path=root.replace(/^([A-Za-z]):/,(_,d)=>'/mnt/'+d.toLowerCase()).replaceAll('\\','/');
        response=wsl?run('wsl',['-d',wsl,'--cd',path,'--',exe,'run','main.go']):run(exe,['run','main.go']);
    }
    assert.equal(response,expected.join(','));
    console.log(target+': native class identity, fields and methods match JavaScript');
}
