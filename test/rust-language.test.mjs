import assert from 'node:assert/strict';
import test from 'node:test';
import {ConvertMethodSource,ConvertClass} from 'gulp-mu-js2xxl';
import {PrepareClassArtifact} from 'gulp-mu-js2xxl/class';
import {languageCases,classCases,counterSource,counterTypes,stoneSource,stoneTypes,RunLanguageCase,RunClassCase} from './fixtures/rust-language-cases.mjs';
for(const target of ['rust','wasm']){
    for(const c of languageCases)test(target+': required language form '+c.name,()=>{
        assert.ok(Object.is(RunLanguageCase(c),c.expected));
        assert.match(ConvertMethodSource(c.name,c.source,{target,rustCompatibility:true,...c.options}),/pub fn/);
    });
    test(target+': prepared ES classes and constructor control flow',()=>{
        assert.match(ConvertClass(PrepareClassArtifact(counterSource,{types:counterTypes,fields:['active']}),{target}),/mu_Counter_constructor_value/);
        assert.match(ConvertClass(PrepareClassArtifact(stoneSource,{types:stoneTypes}),{target,rustGlobals:{MODELS:'mu_models()'}}),/mu_ModelStone_Hit/);
        for(const c of classCases)assert.ok(Object.is(RunClassCase(c),c.expected),c.name);
    });
    test(target+': unsupported language contracts reject explicitly',()=>{
        for(const [body,code] of [
            ['var /*#int[]*/a=[1];var /*#value*/f=x=>x;','RUST_LOCAL_FUNCTION_SIGNATURE'],
            ['var /*#int[]*/a=[1];a.some(function(x){return x;});','RUST_PREDICATE_REQUIRED'],
            ['var /*#int[]*/a=[1];a.some(async x=>x);','RUST_PREDICATE_REQUIRED'],
            ['var /*#int[]*/a=[1];a.some(x=>{var y=1;return y;});','RUST_PREDICATE_VAR'],
            ['var /*#string*/a="ab";for(const x of a){}','RUST_SEQUENCE_REQUIRED'],
            ['var /*#int[]*/a=[1];for(const a of a){}','IR_UNINITIALIZED_BINDING'],
            ['var /*#int[]*/a=[1];a.push?.(2);','RUST_OPTIONAL_INTRINSIC'],
            ['var /*#Dictionary<string,double>*/a={};Object.assign(a,{get x(){return 1;}});','UNSUPPORTED_PROPERTY'],
            ['return TABLE[0];','RUST_UNBOUND_NAME']
        ])assert.throws(()=>ConvertMethodSource('Bad','function()/*#double*/{'+body+'}',{target,rustCompatibility:true}),{code});
        assert.throws(()=>ConvertClass(counterSource,{target}),{code:'INVALID_CLASS_ARTIFACT'});
    });
}
test('ES class preparation rejects unsupported class shapes',()=>{
    for(const source of ['class A extends B {}','class A {x=1;}','class A {static F(){}}','class A {get x(){return 1;}}','class A {#x=1;}'])assert.throws(()=>PrepareClassArtifact(source),SyntaxError);
});
