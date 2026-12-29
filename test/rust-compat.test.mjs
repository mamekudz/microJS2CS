import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {ConvertMethodSource,ConvertClass,RustRuntimeSource} from 'gulp-mu-js2xxl';
import {collectionCases,collectionClass,RunCollectionCase} from './fixtures/collection-reference-cases.mjs';
import {compatibilityCases} from './fixtures/rust-compat-cases.mjs';
import {composition,classOptions,models} from './fixtures/rust-class-cases.mjs';
import {GenerateClass} from 'gulp-mu-vary/class-generator';
test('Rust class acceptance fixture matches the actual µVary composer',()=>assert.deepEqual(JSON.parse(JSON.stringify(GenerateClass(models))),composition));
for(const target of ['rust','wasm']){
    for(const c of [...collectionCases,...compatibilityCases])test(`${target}: ${c.name} reference compatibility`,()=>{
        assert.ok(Object.is(RunCollectionCase(c),c.expected));
        for(const [name,source] of Object.entries(c.methods))assert.match(ConvertMethodSource(name,source,{target,rustCompatibility:true}),/pub fn mu_.*_value/);
    });
    test(`${target}: classes preserve composition and reference ABI`,()=>{
        assert.match(ConvertClass(collectionClass,{target}),/mu_Holder_new_value/);
        const code=ConvertClass(composition,{...classOptions,target});
        assert.match(code,/mu_OxydObject_Concrete_StaticOnIntoLifeMeth/);
        assert.match(code,/Value::bound/);
        assert.match(code,/mu_OxydObject_statics/);
        if(target==='wasm')assert.match(code,/mu_receiver: u32/);
    });
    test(`${target}: invalid compatibility forms fail at conversion`,()=>{
        for(const [source,code] of [
            ['function()/*#double*/{var /*#double*/x=2;return x**2;}','UNSUPPORTED_OPERATOR'],
            ['function()/*#double*/{return Math.hypot(3,4);}','UNSUPPORTED_MATH'],
            ['function()/*#double*/{return Math.sqrt();}','UNSUPPORTED_MATH_ARITY'],
            ['function(){var /*#int[]*/a=[,1];}','SPARSE_ARRAY'],
            ['function(){var /*#Dictionary<int,int>*/a={bad:1};}','INVALID_DICTIONARY_KEY'],
            ['function(){var /*#int[]*/a=new Array(1,2);}','MISSING_ARRAY_TYPE'],
            ['function(){const /*#int*/x=1;x=2;}','IR_CONST_ASSIGNMENT'],
            ['function(){let /*#int*/x=x;}','IR_UNINITIALIZED_BINDING'],
            ['async function(){}','UNSUPPORTED_SIGNATURE'],
            ['function(){eval("1");}','UNSUPPORTED_CALL']
        ])assert.throws(()=>ConvertMethodSource('Bad',source,{target,rustCompatibility:true}),{code});
    });
    test(`${target}: class method provenance reaches the new backend`,()=>{
        const text='function(){this.Items[0]=7;}';
        const origin={kind:'mu.annotated-source',schemaVersion:1,sourceId:'class.js',original:text,text,mappings:[{generatedStart:0,generatedEnd:text.length,originalStart:0,originalEnd:text.length,line:1,column:1}]};
        const sourceMap=[];ConvertClass({...collectionClass,sourceOrigins:{Change:origin}},{target,sourceMap});
        assert.equal(sourceMap[0].sourceId,'class.js');
    });
}
test('Rust runtime is included by its public file URL',()=>assert.match(readFileSync(RustRuntimeSource,'utf8'),/pub mod mu_js/));
