import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync,mkdirSync,mkdtempSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {CompileSource,CompileTypeScriptProject,PortableRuntimeSources} from '../src/compiler/index.mjs';
import {sources,names,errors,errorNames} from '../test/fixtures/portable-object-iterators.mjs';
const base=resolve('build/compiler100/object-iterators');mkdirSync(base,{recursive:true});const root=mkdtempSync(join(base,'run-'));
const run=(exe,args)=>execFileSync(exe,args,{cwd:root,windowsHide:true,encoding:'utf8',maxBuffer:4*1024*1024}).trim();
const oracle=Function(sources.javascript+';return {'+names.join(',')+'}')();
const expected=names.map(n=>oracle[n]());
assert.deepEqual(expected,[19,18,17,60,21,41,12,233,1121,233,20,6,3,2,23,51,12,4,3,103,8,3,5,6,12,2,5]);
const errorOracle=Function(errors+';return {'+[...errorNames,'ReturnObject'].join(',')+'}')();
const errorExpected=errorNames.map(name=>{const trace={closed:0};assert.throws(()=>errorOracle[name](trace));return 10+trace.closed;});
assert.deepEqual(errorExpected,[10,11,11,10,10,10,11]);assert.equal(errorOracle.ReturnObject(),1);
const moduleLibrary=sources.typescript+' export function MakeBuiltin():Iterable<number>{return new Set<number>([2,3]);} export function Make():IterableIterator<number>{let n=0;return {next:()=>({value:++n,done:n>2}),[Symbol.iterator](){return this;}};} export function Read(source:Iterable<number>):number{let n=0;for(const x of source){n+=x;}return n;} export function PairFactory(m:Map<string,number>):MapIterator<[string,number]>{return m.entries();}';
const moduleEntry="import {Entries as Scan,MutableCaptures as Captures,Make as Build,Read as Drain,PairFactory as Pairs,MakeBuiltin as Builtin} from './other';export function ModuleRun():number{const m=new Map<string,number>();m.set('x',7);let total=0;for(const [k,v] of Pairs(m)){total+=v;}return Scan()+Captures()+Drain(Build())+Drain(Builtin())+total;}";
const programs=[{name:'javascript',compile:()=>CompileSource(sources.javascript,{targets:['python','kotlin','go']})},{name:'typescript',compile:()=>CompileSource(sources.typescript,{language:'typescript',targets:['python','kotlin','go']})},{name:'typescript modules',compile:()=>CompileTypeScriptProject('source.ts',{'source.ts':moduleEntry,'other.ts':moduleLibrary},{targets:['python','kotlin','go']})}];
const lifetime=String.raw`
import gc,weakref
key=MuObject()
ref=weakref.ref(key)
owner=MuKeyMap().Set(MuKeyFromObject(key),1.0)
owner_ref=weakref.ref(owner)
iterator=muEntries(owner)
del key,owner
gc.collect()
assert owner_ref() is not None
snapshot=iterator.Remaining()
gc.collect()
assert owner_ref() is None and ref() is not None
del snapshot
gc.collect()
assert ref() is None
owner=MuArrayFromValues([muKeyNumber(1.0)])
ref=weakref.ref(owner.value)
iterator=muObjectIterator(owner)
del owner
gc.collect()
assert ref() is not None
iterator.Remaining()
gc.collect()
assert ref() is None
for end in (False,True):
    owner=MuObjectFromEntries([MuKey(7),muKeyReference(MuMethod(lambda self:self)),muKeyString(MuString.FromText('next')),muKeyReference(MuMethod(lambda self:muObjectNew([muKeyString(MuString.FromText('done')),muKeyBoolean(True)])))])
    ref=weakref.ref(owner.value)
    iterator=muObjectIterator(owner)
    del owner
    gc.collect()
    assert ref() is not None
    if end: iterator.Next()
    else: iterator.Close()
    gc.collect()
    assert ref() is None
`;
const j=process.env.MU_JAVA_HOME??process.env.JAVA_HOME,k=process.env.MU_KOTLIN_HOME;assert.ok(j&&k);const java=join(j,'bin',process.platform==='win32'?'java.exe':'java');
for(const program of programs)for(const {target,methods} of program.compile().outputs){
    const errorMethods=CompileSource(errors,{targets:[target]}).outputs[0].methods;
    const runtime=readFileSync(PortableRuntimeSources[target],'utf8'),code=[...methods,...errorMethods].map(m=>m.source).join('\n\n'),module=program.name==='typescript modules';let output;
    const calls=[...names,...(module?['ModuleRun']:[])].map(n=>(target==='go'?'Mu_':'mu_')+n+'()');
    if(target==='python'){
        writeFileSync(join(root,'main.py'),runtime+'\n'+code+'\nassert mu_AssignFlag(True) is False\nassert mu_ReturnObject()==1\nvalues=['+calls.join(',')+']\nfor probe in ['+errorNames.map(n=>'mu_'+n).join(',')+']:\n    trace=muObjectNew([muKeyString(MuString.FromText("closed")),muKeyNumber(0.0)])\n    try: probe(trace);raise AssertionError("Expected failure")\n    except (TypeError,ValueError) as error:\n        if probe is mu_BodyFailure: assert str(error)=="Expected object"\n    values.append(10+muKeyToNumber(muObjectGet(trace,muKeyString(MuString.FromText("closed")))))\nprint(",".join(str(v).removesuffix(".0") for v in values))\n');output=run(process.env.MU_PYTHON??'python',['main.py']);
    }else if(target==='kotlin'){
        writeFileSync(join(root,'Main.kt'),runtime+'\n'+code+'\nfun main(){check(!mu_AssignFlag(true));check(mu_ReturnObject()==1.0);val values=mutableListOf('+calls.join(',')+');for(probe in listOf('+errorNames.map(n=>'::mu_'+n).join(',')+')){val trace=muObjectNew(mutableListOf(muName("closed"),muKeyNumber(0.0)));var failed=false;try{probe(trace)}catch(e:Exception){if(probe==::mu_BodyFailure)check(e.message=="Expected object");failed=true};check(failed);values.add(10+muKeyToNumber(muObjectGet(trace,muName("closed"))))};println(values.joinToString(","){it.toString().removeSuffix(".0")})}\n');
        run(java,['-cp',join(k,'lib','*'),'org.jetbrains.kotlin.cli.jvm.K2JVMCompiler','-kotlin-home',k,'-jvm-target','17','-d','classes','Main.kt']);output=run(java,['-cp',['classes',join(k,'lib','kotlin-stdlib.jar')].join(process.platform==='win32'?';':':'),'MainKt']);
    }else{
        writeFileSync(join(root,'main.go'),runtime.replace('package generated','package main').replace('import "math"','import ("math";"fmt")')+'\n'+code+'\nfunc main(){if Mu_ReturnObject()!=1{panic("object return")};if Mu_AssignFlag(true){panic("boolean parameter assignment")};values:=[]float64{'+calls.join(',')+'};for index,probe:=range []func(MuKey)float64{'+errorNames.map(n=>'Mu_'+n).join(',')+'}{trace:=muObjectNew([]MuKey{muName("closed"),muKeyNumber(0)});failed:=false;func(){defer func(){if problem:=recover();problem!=nil{if index==2&&fmt.Sprint(problem)!="Expected object"{panic("body error was replaced")};failed=true}}();probe(trace)}();if !failed{panic("Expected failure")};values=append(values,10+muKeyToNumber(muObjectGet(trace,muName("closed"))))};for i,v:=range values{if i>0{fmt.Print(",")};fmt.Print(v)};fmt.Println()}\n');
        const w=process.env.MU_NATIVE_WSL,e=process.env.MU_GO??'go',p=root.replace(/^([A-Za-z]):/,(_,d)=>'/mnt/'+d.toLowerCase()).replaceAll('\\','/');output=w?run('wsl',['-d',w,'--cd',p,'--',e,'run','main.go']):run(e,['run','main.go']);
    }
    if(target==='python'){writeFileSync(join(root,'lifetime.py'),runtime+'\n'+lifetime);run(process.env.MU_PYTHON??'python',['lifetime.py']);}
    assert.equal(output,[...expected,...(module?[268]:[]),...errorExpected].join(','),program.name+' '+target);console.log(program.name+' -> '+target+': objects, custom iterators, entries, loop captures and seven failure cases match JavaScript');
}
