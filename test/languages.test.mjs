import {test} from 'node:test';
import assert from 'node:assert/strict';
import {LanguageRegistry,ResolveLanguage,LanguageVariants,ResolveTarget,ResolveTargets} from '../src/languages.mjs';
import {SelectSource} from '../src/source.mjs';
test('language IDs and aliases are unambiguous and immutable',()=>{
    const ids=new Set();
    for(const entry of LanguageRegistry)for(const id of [entry.id,...entry.aliases]){assert.ok(!ids.has(id));ids.add(id);assert.equal(ResolveLanguage(id.toUpperCase()),entry);}
    assert.throws(()=>LanguageRegistry[0].aliases.push('other'),TypeError);
    assert.equal(ResolveLanguage('C#').id,'csharp');
    assert.throws(()=>ResolveLanguage('wasm'),{code:'UNKNOWN_LANGUAGE_ID'});
    assert.throws(()=>ResolveLanguage('UCS'),{code:'UNKNOWN_LANGUAGE_ID'});
});
test('profiles and artifacts become explicit legacy-compatible variant tags',()=>{
    assert.deepEqual(LanguageVariants({language:'cs',profile:'unity',tags:['Desktop','Desktop']}),['CS','UCS','Desktop']);
    assert.deepEqual(LanguageVariants({language:'js',profile:'browser'}),['JS','WJS']);
    assert.deepEqual(LanguageVariants({language:'rust',artifact:'webassembly'}),['RUST','WASM']);
    assert.throws(()=>LanguageVariants({language:'python',profile:'unity'}),{code:'UNKNOWN_LANGUAGE_PROFILE'});
    assert.throws(()=>LanguageVariants({language:'python',tags:['a,b']}),TypeError);
    const selected=SelectSource('//@ONLY_ALL_OF:JS,WJS\nvisible\n//@END\n//@NEVER_ANY_OF:JS\nhidden\n//@END',LanguageVariants({language:'javascript',profile:'browser'}));
    assert.match(selected.source,/visible/);assert.doesNotMatch(selected.source,/hidden/);
});

test('output aliases resolve to distinct canonical IDs including the WASM artifact',()=>{
    const names=['C#',' C++ ','Rs','WebAssembly','JAVA','SwiftLang','KT','php8','py3','Golang'];
    const ids=['cs','cpp','rust','wasm','java','swift','kotlin','php','python','go'];
    assert.deepEqual(ResolveTargets(names),ids);
    assert.deepEqual(ResolveTargets(['.cs','.cxx','.rs','.wasm','.java','.swift','.kt','.php','.py','.go']),ids);
    for(const entry of LanguageRegistry) {
        for(const extension of entry.extensions.filter(e=>e!=='.h')) assert.equal(ResolveLanguage(extension),entry);
    }
    for(const bad of ['.h','jvm','js','ts','c','']) assert.throws(()=>ResolveTarget(bad),{code:'UNSUPPORTED_TARGET'});
    assert.throws(()=>ResolveTargets(['cs','C#']),{code:'UNSUPPORTED_TARGET'});
    assert.deepEqual(LanguageVariants({language:'rs',artifact:'WebAssembly'}),['RUST','WASM']);
});

test('aliases work on function, class and compiler entry points',async()=>{
    const {ConvertMethodSource,ConvertClass}=await import('gulp-mu-js2xxl');
    const {PrepareClassArtifact}=await import('gulp-mu-js2xxl/class');
    const {CompileSource,CompileTypeScriptProject}=await import('gulp-mu-js2xxl/compiler');
    const source='function(/*#double*/x)/*#double*/{return x+1;}';
    for(const [alt,id] of [['C#','cs'],['C++','cpp'],['WebAssembly','wasm'],['kt','kotlin'],['py','python'],['Golang','go']]){
        assert.equal(ConvertMethodSource('Add',source,{target:alt}),ConvertMethodSource('Add',source,{target:id}));
    }
    const cls=PrepareClassArtifact('class Demo { Read()/*#double*/{ return 1; } }',{target:'PHP8'});
    assert.match(ConvertClass(cls,{target:'PHP'}),/MuClass_Demo/);
    const files={'source.ts':'export function Twice(x:number):number{return x*2;}'};
    const options={targets:['Py','GoLang']};
    const result=CompileSource(files['source.ts'],{...options,language:'TS'});
    assert.equal(result.language,'typescript');
    assert.deepEqual(result.outputs.map(o=>o.target),['python','go']);
    assert.deepEqual(CompileTypeScriptProject('source.ts',files,options).outputs,result.outputs);
});
