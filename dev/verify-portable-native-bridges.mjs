import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync,mkdirSync,mkdtempSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {CompileSource,CompileTypeScriptProject,PortableRuntimeSources} from '../src/compiler/index.mjs';
import {cycleFiles,sources,names,errors,errorNames} from '../test/fixtures/portable-native-bridges.mjs';
const base=resolve('build/compiler100/native-bridges');mkdirSync(base,{recursive:true});const root=mkdtempSync(join(base,'run-'));
const run=(exe,args)=>execFileSync(exe,args,{cwd:root,windowsHide:true,encoding:'utf8',maxBuffer:4*1024*1024}).trim();
const oracle=Function('"use strict";'+sources.javascript+';return {'+names.join(',')+'}')();
const expected=names.map(n=>oracle[n]());
assert.deepEqual(expected,[22,5,121,7,15,1,20,4,11,4,4,8,6,9,4,13,5,117,15,8,16,13,19]);
const errorOracle=Function('"use strict";'+errors+';return {'+[...errorNames,'ReturnObject','ErrorState'].join(',')+'}')();
const errorExpected=errorNames.map(name=>{const trace={closed:0,obj:{}};assert.throws(()=>errorOracle[name](trace));return errorOracle.ErrorState(trace);});
assert.deepEqual(errorExpected,[10,10,10,10,10,10]);assert.equal(errorOracle.ReturnObject(),1);
const moduleLibrary=sources.typescript;
const moduleEntry="import {Counter as C,ForwardFn as Forward,Plus as P,CallbackUse as Use} from './other';export function ModuleRun():number{const f:(x:number)=>number=P;return C()()+Use(Forward(f))+(f===P?10:0);}";
const programs=[{name:'javascript',compile:()=>CompileSource(sources.javascript,{targets:['python','kotlin','go']})},{name:'typescript',compile:()=>CompileSource(sources.typescript,{language:'typescript',targets:['python','kotlin','go']})},{name:'typescript modules',compile:()=>CompileTypeScriptProject('source.ts',{...cycleFiles,'source.ts':cycleFiles['source.ts']+moduleEntry,'other.ts':moduleLibrary},{targets:['python','kotlin','go']})}];
const lifetime=String.raw`
host=[1.0,2.0]
assert mu_IdentityArray(host) is host
key=MuKeyFromNumberArray(host)
view=muKeyToNumberArray(key)
view.SetKey(0,muKeyNumber(9.0))
assert host[0]==9.0
host[1]=7.0
assert muKeyToNumber(view.GetKey(1))==7.0 and muKeyStrict(key,muKeyNumberArray(view))
boxed=muKeyReference(MuArrayObject([muKeyNumber(1.0)]))
view=muKeyToNumberArray(boxed)
view.SetKey(0,muKeyNumber(4.0))
assert muKeyToNumber(boxed.value.values[0])==4.0
try: view.Raw();raise AssertionError('raw number export must not copy')
except TypeError: pass
assert muKeyToKeyArray(boxed).Raw() is boxed.value.values
callback=lambda x:x+1.0
assert mu_ForwardFn(callback) is callback

f=mu_Counter()
scope=next(v for v in f.__defaults__ if isinstance(v,MuParameterScope))
import gc,weakref
for end in (False,True):
    owner=muNativeNumberArray([1.0])
    array_ref=weakref.ref(owner)
    cursor=muBridgeArrayIterator(owner)
    del owner
    gc.collect()
    assert array_ref() is not None
    if end: cursor.Next();cursor.Next()
    else: cursor.Close()
    gc.collect()
    assert array_ref() is None
ref=weakref.ref(scope)
del scope
gc.collect()
assert ref() is not None
del f
gc.collect()
assert ref() is None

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
    const calls=[...names,...(module?['ModuleRun','CycleRun']:[])].map(n=>(target==='go'?'Mu_':'mu_')+n+'()');
    if(target==='python'){
        writeFileSync(join(root,'main.py'),runtime+'\n'+code+'\nassert mu_AssignFlag(True) is False\nassert mu_ReturnObject()==1\nvalues=['+calls.join(',')+']\nfor probe in ['+errorNames.map(n=>'mu_'+n).join(',')+']:\n    trace=muObjectNew([muKeyString(MuString.FromText("closed")),muKeyNumber(0.0),muName("obj"),muObjectNew([])])\n    try: probe(trace);raise AssertionError("Expected failure")\n    except (TypeError,ValueError,ReferenceError) as error:\n        if probe is mu_BodyFailure: assert str(error)=="Expected object"\n    values.append(mu_ErrorState(trace))\nprint(",".join(str(v).removesuffix(".0") for v in values))\n');output=run(process.env.MU_PYTHON??'python',['main.py']);
    }else if(target==='kotlin'){
        writeFileSync(join(root,'Main.kt'),runtime+'\n'+code+'\nfun main(){val host=mutableListOf(1.0,2.0);check(mu_IdentityArray(host)===host);val key=MuKeyFromNumberArray(host);val view=muKeyToNumberArray(key);view.SetKey(0,muKeyNumber(9.0));check(host[0]==9.0);host[1]=7.0;check(muKeyToNumber(view.GetKey(1))==7.0&&muKeyStrict(key,muKeyNumberArray(view)));val boxed=muKeyReference(MuArrayObject(mutableListOf(muKeyNumber(1.0))));val mixed=muKeyToNumberArray(boxed);mixed.SetKey(0,muKeyNumber(4.0));check(muKeyToNumber((boxed.value as MuArrayObject).values[0])==4.0);var denied=false;try{mixed.Raw()}catch(e:Exception){denied=true};check(denied);check(muKeyToKeyArray(boxed).Raw()===(boxed.value as MuArrayObject).values);val callback:(Double)->Double={it+1};check(mu_ForwardFn(callback)===callback);check(!mu_AssignFlag(true));check(mu_ReturnObject()==1.0);val values=mutableListOf('+calls.join(',')+');for((index,probe) in listOf<(MuKey)->Double>('+errorNames.map(n=>'{ t:MuKey -> mu_'+n+'(t) }').join(',')+').withIndex()){val trace=muObjectNew(mutableListOf(muName("closed"),muKeyNumber(0.0),muName("obj"),muObjectNew(mutableListOf())));var failed=false;try{probe(trace)}catch(e:Exception){if(index==4)check(e.message=="Expected object");failed=true};check(failed);values.add(mu_ErrorState(trace))};println(values.joinToString(","){it.toString().removeSuffix(".0")})}\n');
        run(java,['-cp',join(k,'lib','*'),'org.jetbrains.kotlin.cli.jvm.K2JVMCompiler','-kotlin-home',k,'-jvm-target','17','-d','classes','Main.kt']);output=run(java,['-cp',['classes',join(k,'lib','kotlin-stdlib.jar')].join(process.platform==='win32'?';':':'),'MainKt']);
    }else{
        writeFileSync(join(root,'main.go'),runtime.replace('package generated','package main').replace('import "math"','import ("math";"fmt")')+'\n'+code+'\nfunc main(){host:=[]float64{1,2};alias:=Mu_IdentityArray(host);alias[0]=9;if host[0]!=9{panic("host alias")};key:=MuKeyFromNumberArray(host);view:=muKeyToNumberArray(key);host[1]=7;if muKeyToNumber(view.GetKey(1))!=7||!muKeyStrict(key,muKeyNumberArray(view)){panic("view identity")};boxed:=muKeyReference(&MuArrayObject{values:[]MuKey{muKeyNumber(1)}});mixed:=muKeyToNumberArray(boxed);mixed.SetKey(0,muKeyNumber(4));if muKeyToNumber(boxed.reference.(*MuArrayObject).values[0])!=4{panic("view storage")};denied:=false;func(){defer func(){if recover()!=nil{denied=true}}();mixed.Raw()}();if !denied{panic("raw export copied")};muKeyToKeyArray(boxed).Raw()[0]=muKeyNumber(5);if muKeyToNumber(boxed.reference.(*MuArrayObject).values[0])!=5{panic("key raw alias")};if Mu_ForwardFn(func(x float64)float64{return x+1})(2)!=3{panic("callback ABI")};if Mu_ReturnObject()!=1{panic("object return")};if Mu_AssignFlag(true){panic("boolean parameter assignment")};values:=[]float64{'+calls.join(',')+'};for index,probe:=range []func(MuKey)float64{'+errorNames.map(n=>'func(t MuKey)float64{return Mu_'+n+'(t)}').join(',')+'}{trace:=muObjectNew([]MuKey{muName("closed"),muKeyNumber(0),muName("obj"),muObjectNew(nil)});failed:=false;func(){defer func(){if problem:=recover();problem!=nil{if index==4&&fmt.Sprint(problem)!="Expected object"{panic("body error was replaced")};failed=true}}();probe(trace)}();if !failed{panic("Expected failure")};values=append(values,Mu_ErrorState(trace))};for i,v:=range values{if i>0{fmt.Print(",")};fmt.Print(v)};fmt.Println()}\n');
        const w=process.env.MU_NATIVE_WSL,e=process.env.MU_GO??'go',p=root.replace(/^([A-Za-z]):/,(_,d)=>'/mnt/'+d.toLowerCase()).replaceAll('\\','/');output=w?run('wsl',['-d',w,'--cd',p,'--',e,'run','main.go']):run(e,['run','main.go']);
    }
    if(target==='python'){writeFileSync(join(root,'lifetime.py'),runtime+'\n'+code+'\n'+lifetime);run(process.env.MU_PYTHON??'python',['lifetime.py']);}
    assert.equal(output,[...expected,...(module?[15,117]:[]),...errorExpected].join(','),program.name+' '+target);console.log(program.name+' -> '+target+': native reference bridges, initializer closures and six failure cases match JavaScript');
}
