import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync,mkdirSync,mkdtempSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {CompileSource,CompileTypeScriptProject,PortableRuntimeSources} from '../src/compiler/index.mjs';
import {sources,scalarNames} from '../test/fixtures/portable-mixed-keys.mjs';
const base=resolve('build/compiler100/mixed-keys');mkdirSync(base,{recursive:true});const root=mkdtempSync(join(base,'run-'));
const run=(exe,args)=>execFileSync(exe,args,{cwd:root,windowsHide:true,encoding:'utf8'}).trim();
const js=Function(sources.javascript+';return {'+[...scalarNames,'StringParam','UnitsParam','Factory'].join(',')+'};')();
const expected=scalarNames.map(name=>js[name]());assert.deepEqual(expected,[289,36,25,9,1,10,2,8,2,1,4,2,15,5,13,4,4,10]);
const original=new Map([['a',10],[{},20]]),f=js.Factory(original);expected.push(js.StringParam('😀'),js.UnitsParam('\ud800'),f(),f(),f());
const programs=[{name:'javascript',compile:()=>CompileSource(sources.javascript,{targets:['python','kotlin','go']})},{name:'typescript',compile:()=>CompileSource(sources.typescript,{language:'typescript',targets:['python','kotlin','go']})},{name:'typescript modules',compile:()=>CompileTypeScriptProject('source.ts',{'source.ts':"import {Factory as Cursor, StringParam as TestString, Lookup as Access} from './other'; export function ModuleRun():number{const m=new Map<unknown,number>();m.set({},5).set('s',6);const f=Cursor(m);return f()+f()+TestString('😀')+Access({})+Cursor(m)();}",'other.ts':sources.typescript+' export function Lookup(key:unknown):number{const m=new Map<unknown,number>();m.set(key,9);return m.get(key)??0;}'},{targets:['python','kotlin','go']})}];
const j=process.env.MU_JAVA_HOME??process.env.JAVA_HOME,k=process.env.MU_KOTLIN_HOME;assert.ok(j&&k);const java=join(j,'bin',process.platform==='win32'?'java.exe':'java');
for(const program of programs)for(const {target,methods} of program.compile().outputs){
 const runtime=readFileSync(PortableRuntimeSources[target],'utf8'),code=methods.map(m=>m.source).join('\n\n'),module=program.name==='typescript modules';let output;
 const calls=scalarNames.map(name=>(target==='go'?'Mu_':'mu_')+name+'()');
 if(target==='python'){
 writeFileSync(join(root,'main.py'),runtime+'\n'+code+'\n'+`import gc,weakref
values=[${calls.join(',')}]
values.append(mu_StringParam(MuString.FromText('😀')))
units=[0xd800]
text=MuString(units)
units[0]=0
values.append(mu_UnitsParam(text))
m=MuKeyMap().Set(MuKeyFromString(MuString.FromText('a')),10.0).Set(MuKeyFromObject(MuKeyObject()),20.0)
f=mu_Factory(m)
values.extend([f(),f(),f()])
host=MuKeyMap().Set(MuKeyFromNumber(1),1.0).Set(MuKeyFromBoolean(True),2.0).Set(MuKeyFromString(MuString.FromText('1')),3.0).Set(MuKeyNull(),4.0).Set(MuKeyUndefined(),5.0)
obj=MuKeyObject()
host.Set(MuKeyFromObject(obj),6.0)
assert host.Size()==6 and host.Get(MuKeyFromObject(obj))==6 and not host.Has(MuKeyFromObject(MuKeyObject()))
for make in (lambda:MuKeyMap().Set(MuKeyNull(),1.0),lambda:MuKeySet([MuKeyNull()])):
    for method in ('KeyIterator','ValueIterator'):
        owner=make()
        ref=weakref.ref(owner)
        it=getattr(owner,method)()
        del owner
        gc.collect()
        assert ref() is not None
        it.Remaining()
        gc.collect()
        assert ref() is None
owner=MuKeyMap()
key=MuKeyObject()
ref=weakref.ref(key)
owner.Set(MuKeyFromObject(key),1.0)
del key
snapshot=owner.KeyIterator().Remaining()
owner.Clear()
gc.collect()
assert ref() is not None
del snapshot
gc.collect()
assert ref() is None
${module?'values.append(mu_ModuleRun())':''}
print(','.join(str(v).removesuffix('.0') for v in values))\n`);output=run(process.env.MU_PYTHON??'python',['main.py']);
 }else if(target==='kotlin'){
 writeFileSync(join(root,'Main.kt'),runtime+'\n'+code+'\n'+`fun main(){val values=mutableListOf(${calls.join(',')});values.add(mu_StringParam(MuString.FromText("😀")));val units=intArrayOf(0xd800);val text=MuString(units);units[0]=0;values.add(mu_UnitsParam(text));val m=MuKeyMap().Set(MuKeyFromString(MuString.FromText("a")),10.0).Set(MuKeyFromObject(MuKeyObject()),20.0);val f=mu_Factory(m);values.addAll(listOf(f(),f(),f()));val host=MuKeyMap().Set(MuKeyFromNumber(1.0),1.0).Set(MuKeyFromBoolean(true),2.0).Set(MuKeyFromString(MuString.FromText("1")),3.0).Set(MuKeyNull(),4.0).Set(MuKeyUndefined(),5.0);val obj=MuKeyObject();host.Set(MuKeyFromObject(obj),6.0);check(host.Size()==6.0 && host.Get(MuKeyFromObject(obj))==6.0 && !host.Has(MuKeyFromObject(MuKeyObject())));${module?'values.add(mu_ModuleRun());':''}println(values.joinToString(","){it.toString().removeSuffix(".0")})}\n`);
 run(java,['-cp',join(k,'lib','*'),'org.jetbrains.kotlin.cli.jvm.K2JVMCompiler','-kotlin-home',k,'-jvm-target','17','-d','classes','Main.kt']);output=run(java,['-cp',['classes',join(k,'lib','kotlin-stdlib.jar')].join(process.platform==='win32'?';':':'),'MainKt']);
 }else{
 writeFileSync(join(root,'main.go'),runtime.replace('package generated','package main').replace('import "math"','import ("math";"fmt")')+'\n'+code+'\n'+`func main(){values:=[]float64{${calls.join(',')}};values=append(values,Mu_StringParam(MuStringFromText("😀")));units:=[]uint16{0xd800};text:=MuStringFromUnits(units);units[0]=0;values=append(values,Mu_UnitsParam(text));m:=NewMuKeyMap().Set(MuKeyFromString(MuStringFromText("a")),10).Set(MuKeyFromObject(NewMuKeyObject()),20);f:=Mu_Factory(m);values=append(values,f(),f(),f());host:=NewMuKeyMap().Set(MuKeyFromNumber(1),1).Set(MuKeyFromBoolean(true),2).Set(MuKeyFromString(MuStringFromText("1")),3).Set(MuKeyNull(),4).Set(MuKeyUndefined(),5);obj:=NewMuKeyObject();host.Set(MuKeyFromObject(obj),6);if host.Size()!=6 || host.Get(MuKeyFromObject(obj))!=6 || host.Has(MuKeyFromObject(NewMuKeyObject())){panic("host keys")};for _,first:=range []bool{false,true}{a,b:=NewMuKeyObject(),NewMuKeyObject();released:=NewMuKeyMap().Set(MuKeyFromObject(a),1).Set(MuKeyFromObject(b),2);victim:=b;if first{victim=a};released.Delete(MuKeyFromObject(victim));for _,entry:=range released.entries[len(released.entries):cap(released.entries)]{if entry.key.reference!=nil{panic("deleted key retained by slice capacity")}}};${module?'values=append(values,Mu_ModuleRun());':''}for i,v:=range values{if i>0{fmt.Print(",")};fmt.Print(v)};fmt.Println()}\n`);
 const w=process.env.MU_NATIVE_WSL,e=process.env.MU_GO??'go',p=root.replace(/^([A-Za-z]):/,(_,d)=>'/mnt/'+d.toLowerCase()).replaceAll('\\','/');output=w?run('wsl',['-d',w,'--cd',p,'--',e,'run','main.go']):run(e,['run','main.go']);
 }
 assert.equal(output,[...expected,...(module?[32]:[])].join(','));console.log(program.name+' -> '+target+': mixed keys, UTF-16, identity and iterator consumers match JavaScript');
}
