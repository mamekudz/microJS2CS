import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync,mkdirSync,mkdtempSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {CompileSource,CompileTypeScriptProject,PortableRuntimeSources} from '../src/compiler/index.mjs';
import {sources,scalarNames} from '../test/fixtures/portable-iterator-cases.mjs';
const base=resolve('build/compiler100/iterators');mkdirSync(base,{recursive:true});
const root=mkdtempSync(join(base,'run-'));
const run=(exe,args)=>execFileSync(exe,args,{cwd:root,windowsHide:true,encoding:'utf8'}).trim();
const js=Function(sources.javascript+';return {'+[...scalarNames,'BooleanSnapshot','Factory','Make','DoneFactory'].join(',')+'};')();
const scalar=scalarNames.map(name=>js[name]());assert.deepEqual(scalar,[12,1,51,4,4,13,2,17,1]);
assert.deepEqual(js.BooleanSnapshot(),[false,true]);const f=js.Factory(js.Make()),expected=[...scalar,f(),f(),f(),f()];assert.deepEqual(expected.slice(-4),[10,20,-1,-1]);
const oracleDone=js.DoneFactory(js.Make());assert.deepEqual([oracleDone(),oracleDone(),oracleDone(),oracleDone()],[false,false,true,true]);
const programs=[{name:'javascript',compile:()=>CompileSource(sources.javascript,{targets:['python','kotlin','go']})},{name:'typescript',compile:()=>CompileSource(sources.typescript,{language:'typescript',targets:['python','kotlin','go']})},{name:'typescript modules',compile:()=>CompileTypeScriptProject('source.ts',{'source.ts':"import {Make as Build, Factory as Cursor, MakeBoolean as Switches, Iterator as KeysAlias, Drain as DrainAlias, DoneFactory as Finished} from './other'; export function RunModule():number{const f=Cursor(Build());const m=Switches();return f()+f()+(m.get(true)??0);} export function RunIteratorModule():number{return DrainAlias(KeysAlias(Build())).length;} export function RunDone():boolean{const done=Finished(Build());const a=done();const b=done();return !a&&!b&&done();}",'other.ts':sources.typescript+' export function MakeBoolean():Map<boolean,number>{const m=new Map<boolean,number>();m.set(true,7);return m;}'},{targets:['python','kotlin','go']})}];
const j=process.env.MU_JAVA_HOME??process.env.JAVA_HOME,k=process.env.MU_KOTLIN_HOME;assert.ok(j&&k);const java=join(j,'bin',process.platform==='win32'?'java.exe':'java');
for(const program of programs)for(const {target,methods} of program.compile().outputs){
 const runtime=readFileSync(PortableRuntimeSources[target],'utf8'),code=methods.map(m=>m.source).join('\n\n'),module=program.name==='typescript modules';let output;
 const calls=scalarNames.map(name=>(target==='go'?'Mu_':'mu_')+name+'()');
 if(target==='python'){
 writeFileSync(join(root,'main.py'),runtime+'\n'+code+'\n'+`import gc, weakref
assert mu_BooleanSnapshot()==[False,True]
done=mu_DoneFactory(mu_Make())
states=[done(),done(),done(),done()]
assert states==[False,False,True,True] and all(type(v) is bool for v in states)
owner=mu_Make()
ref=weakref.ref(owner)
owned=mu_Iterator(owner)
del owner
gc.collect()
assert ref() is not None
mu_Drain(owned)
gc.collect()
assert ref() is None
for make in (lambda: MuNumberMap().Set(1.0,2.0), lambda: MuNumberSet([1.0]), lambda: MuBooleanMap().Set(True,2.0), lambda: MuBooleanSet([False])):
    for method in ('KeyIterator','ValueIterator'):
        owner=make()
        ref=weakref.ref(owner)
        owned=getattr(owner,method)()
        del owner
        gc.collect()
        assert ref() is not None
        owned.Remaining()
        gc.collect()
        assert ref() is None
values=[${calls.join(',')}]
f=mu_Factory(mu_Make())
values.extend([f(),f(),f(),f()])
${module?'values.append(mu_RunModule());values.append(mu_RunIteratorModule());values.append(1 if mu_RunDone() else 0)':''}
print(','.join(str(v).removesuffix('.0') for v in values))\n`);output=run(process.env.MU_PYTHON??'python',['main.py']);
 }else if(target==='kotlin'){
 writeFileSync(join(root,'Main.kt'),runtime+'\n'+code+'\n'+`fun main(){check(mu_BooleanSnapshot()==listOf(false,true));val done=mu_DoneFactory(mu_Make());check(!done() && !done() && done() && done());val values=mutableListOf(${calls.join(',')});val f=mu_Factory(mu_Make());values.addAll(listOf(f(),f(),f(),f()));${module?'values.add(mu_RunModule());values.add(mu_RunIteratorModule());values.add(if(mu_RunDone())1.0 else 0.0);':''}println(values.joinToString(","){it.toString().removeSuffix(".0")})}\n`);
 run(java,['-cp',join(k,'lib','*'),'org.jetbrains.kotlin.cli.jvm.K2JVMCompiler','-kotlin-home',k,'-jvm-target','17','-d','classes','Main.kt']);output=run(java,['-cp',['classes',join(k,'lib','kotlin-stdlib.jar')].join(process.platform==='win32'?';':':'),'MainKt']);
 }else{
 writeFileSync(join(root,'main.go'),runtime.replace('package generated','package main').replace('import "math"','import ("math";"fmt")')+'\n'+code+'\n'+`func main(){done:=Mu_DoneFactory(Mu_Make());if done() || done() || !done() || !done(){panic("boolean closure")};b:=Mu_BooleanSnapshot();if len(b)!=2 || b[0] || !b[1]{panic("boolean keys")};values:=[]float64{${calls.join(',')}};f:=Mu_Factory(Mu_Make());values=append(values,f(),f(),f(),f());${module?'values=append(values,Mu_RunModule(),Mu_RunIteratorModule());if Mu_RunDone(){values=append(values,1)}else{values=append(values,0)};':''}for i,v:=range values{if i>0{fmt.Print(",")};fmt.Print(v)};fmt.Println()}\n`);
 const w=process.env.MU_NATIVE_WSL,e=process.env.MU_GO??'go',p=root.replace(/^([A-Za-z]):/,(_,d)=>'/mnt/'+d.toLowerCase()).replaceAll('\\','/');output=w?run('wsl',['-d',w,'--cd',p,'--',e,'run','main.go']):run(e,['run','main.go']);
 }
 assert.equal(output,[...expected,...(module?[37,2,1]:[])].join(','));console.log(program.name+' -> '+target+': boolean keys and live iterators match JavaScript');
}
