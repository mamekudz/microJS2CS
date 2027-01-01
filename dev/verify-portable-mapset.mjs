import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {CompileSource,CompileTypeScriptProject,PortableRuntimeSources} from '../src/compiler/index.mjs';
import {sources} from '../test/fixtures/portable-mapset.mjs';
const root=resolve('build/compiler100/mapset');mkdirSync(root,{recursive:true});
const run=(exe,args)=>execFileSync(exe,args,{cwd:root,windowsHide:true,encoding:'utf8'}).trim();
const js=Function(sources.javascript+';return {Make,Keys,Values,Read,Lazy,Order,NaNValue,ZeroValue,Modify,Counter,Clear,SetMake,SetKeys,SetEdit,SetClear};')();
const m=js.Make(),keys=js.Keys(m);assert.deepEqual(keys,[0,2,NaN]);assert.equal(Object.is(keys[0],-0),false);assert.deepEqual(js.Values(m),[40,20,30]);assert.equal(js.Lazy(m),40);assert.equal(js.Read(m,8),99);assert.equal(js.Read(m,NaN),30);assert.ok(js.Modify(m));assert.deepEqual(js.Keys(m),[0,NaN,2,4]);const f=js.Counter(m);assert.equal(f(),5);assert.equal(f(),5);assert.equal(js.Read(m,9),2);assert.equal(js.Clear(m),0);assert.equal(js.Read(m,0),99);assert.equal(js.Lazy(m),2);
assert.equal(js.Order(js.Make()),41);assert.equal(js.Order(new Map()),4);assert.ok(Number.isNaN(js.NaNValue(new Map())));assert.equal(js.ZeroValue(new Map()),0);
const s=js.SetMake();assert.deepEqual(js.SetKeys(s),[0,2,NaN]);assert.ok(js.SetEdit(s));assert.deepEqual(js.SetKeys(s),[0,NaN,2]);assert.equal(js.SetClear(s),0);
const j=process.env.MU_JAVA_HOME??process.env.JAVA_HOME,k=process.env.MU_KOTLIN_HOME;assert.ok(j&&k);const java=join(j,'bin',process.platform==='win32'?'java.exe':'java');
const programs=[{name:'javascript',compile:()=>CompileSource(sources.javascript,{targets:['python','kotlin','go']})},{name:'typescript',compile:()=>CompileSource(sources.typescript,{language:'typescript',targets:['python','kotlin','go']})},{name:'typescript modules',compile:()=>CompileTypeScriptProject('source.ts',{'source.ts':"import {Make as MakeAlias, Counter as FactoryAlias} from './collections'; export function Aliased():number {const m=MakeAlias();const f=FactoryAlias(m);return f();}",'collections.ts':sources.typescript},{targets:['python','kotlin','go']})}];
for(const program of programs)for(const {target,methods} of program.compile().outputs){
 const code=methods.map(m=>m.source).join('\n\n');
 const runtime=readFileSync(PortableRuntimeSources[target],'utf8');let output;
 const moduleCheck=program.name==='typescript modules';
 if(target==='python'){
 writeFileSync(join(root,'main.py'),runtime+'\n'+code+`\nm=mu_Make()
keys=mu_Keys(m)
assert keys[0]==0 and math.copysign(1,keys[0])==1 and keys[1]==2 and math.isnan(keys[2])
assert mu_Values(m)==[40,20,30] and mu_Lazy(m)==40 and mu_Read(m,8)==99 and mu_Read(m,float('nan'))==30
assert mu_Modify(m)
keys=mu_Keys(m)
assert keys[0]==0 and math.isnan(keys[1]) and keys[2:]==[2,4]
keys[0]=77
assert mu_Read(m,0)==40
f=mu_Counter(m)
assert f()==5 and f()==5 and mu_Read(m,9)==2
assert mu_Clear(m)==0 and mu_Read(m,0)==99 and mu_Lazy(m)==2
s=mu_SetMake()
assert len(mu_SetKeys(s))==3 and mu_SetEdit(s)
assert math.isnan(mu_SetKeys(s)[1]) and mu_SetKeys(s)[2]==2
assert mu_SetClear(s)==0
assert mu_Order(mu_Make())==41 and mu_Order(MuNumberMap())==4
assert math.isnan(mu_NaNValue(MuNumberMap())) and mu_ZeroValue(MuNumberMap())==0
${moduleCheck?'assert mu_Aliased()==4':''}
print('passed')\n`);output=run(process.env.MU_PYTHON??'python',['main.py']);
 }else if(target==='kotlin'){
 writeFileSync(join(root,'Main.kt'),runtime+'\n'+code+`\nfun main(){val m=mu_Make();val keys=mu_Keys(m);check(keys.size==3 && keys[0].toRawBits()==0L && keys[1]==2.0 && keys[2].isNaN());check(mu_Values(m)==listOf(40.0,20.0,30.0));check(mu_Lazy(m)==40.0 && mu_Read(m,8.0)==99.0 && mu_Read(m,Double.NaN)==30.0);check(mu_Modify(m));val ks=mu_Keys(m);check(ks[1].isNaN() && ks[2]==2.0 && ks[3]==4.0);ks[0]=77.0;check(mu_Read(m,0.0)==40.0);val f=mu_Counter(m);check(f()==5.0 && f()==5.0 && mu_Read(m,9.0)==2.0);check(mu_Clear(m)==0.0 && mu_Read(m,0.0)==99.0 && mu_Lazy(m)==2.0);val s=mu_SetMake();check(mu_SetKeys(s).size==3 && mu_SetEdit(s));check(mu_SetKeys(s)[1].isNaN() && mu_SetKeys(s)[2]==2.0);check(mu_SetClear(s)==0.0);check(mu_Order(mu_Make())==41.0 && mu_Order(MuNumberMap())==4.0);check(mu_NaNValue(MuNumberMap()).isNaN() && mu_ZeroValue(MuNumberMap())==0.0);${moduleCheck?'check(mu_Aliased()==4.0);':''}println("passed")}\n`);
 run(java,['-cp',join(k,'lib','*'),'org.jetbrains.kotlin.cli.jvm.K2JVMCompiler','-kotlin-home',k,'-jvm-target','17','-d','classes','Main.kt']);output=run(java,['-cp',['classes',join(k,'lib','kotlin-stdlib.jar')].join(process.platform==='win32'?';':':'),'MainKt']);
 }else{
 writeFileSync(join(root,'main.go'),runtime.replace('package generated','package main').replace('import "math"','import ("math";"fmt")')+'\n'+code+`\nfunc main(){m:=Mu_Make();keys:=Mu_Keys(m);if len(keys)!=3 || math.Signbit(keys[0]) || keys[1]!=2 || !math.IsNaN(keys[2]){panic("keys")};v:=Mu_Values(m);if v[0]!=40 || v[1]!=20 || v[2]!=30 || Mu_Lazy(m)!=40 || Mu_Read(m,8)!=99 || Mu_Read(m,math.NaN())!=30{panic("get")};if !Mu_Modify(m){panic("alias")};ks:=Mu_Keys(m);if !math.IsNaN(ks[1]) || ks[2]!=2 || ks[3]!=4{panic("order")};ks[0]=77;if Mu_Read(m,0)!=40{panic("snapshot")};f:=Mu_Counter(m);if f()!=5 || f()!=5 || Mu_Read(m,9)!=2 {panic("capture")};if Mu_Clear(m)!=0 || Mu_Read(m,0)!=99 || Mu_Lazy(m)!=2 {panic("clear")};s:=Mu_SetMake();if len(Mu_SetKeys(s))!=3 || !Mu_SetEdit(s) || !math.IsNaN(Mu_SetKeys(s)[1]) || Mu_SetKeys(s)[2]!=2 || Mu_SetClear(s)!=0 {panic("set")};if Mu_Order(Mu_Make())!=41 || Mu_Order(NewMuNumberMap())!=4 || !math.IsNaN(Mu_NaNValue(NewMuNumberMap())) || Mu_ZeroValue(NewMuNumberMap())!=0 {panic("fallback")};${moduleCheck?'if Mu_Aliased()!=4{panic("module alias")};':''}fmt.Println("passed")}\n`);
 const w=process.env.MU_NATIVE_WSL,e=process.env.MU_GO??'go',p=root.replace(/^([A-Za-z]):/,(_,d)=>'/mnt/'+d.toLowerCase()).replaceAll('\\','/');output=w?run('wsl',['-d',w,'--cd',p,'--',e,'run','main.go']):run(e,['run','main.go']);
 }
 assert.equal(output,'passed');console.log(program.name+' -> '+target+': numeric Map/Set match JavaScript');
}
