import assert from 'node:assert/strict';
import test from 'node:test';
import {existsSync} from 'node:fs';
import {ConvertMethodSource} from 'gulp-mu-js2xxl';
import {CsReferenceRuntimeSource,CppReferenceRuntimeHeader} from 'gulp-mu-js2xxl/reference';
import {coreCases,rejectedCoreCases,RunCoreCase} from './fixtures/core-cases.mjs';
import {nativeCoreCases} from './fixtures/native-core-cases.mjs';
for(const target of ['cs','cpp']){
    const options={target,referenceCompatibility:true};
    for(const c of [...coreCases,...nativeCoreCases])test(target+' reference core: '+c.name,()=>{
        assert.ok(Object.is(RunCoreCase(c),c.jsExpected??c.expected));
        for(const [name,source] of Object.entries(c.methods))assert.ok(ConvertMethodSource(name,source,options));
    });
    for(const [source,code] of rejectedCoreCases)test(target+' reference rejects '+code+' '+source,()=>{
        assert.throws(()=>ConvertMethodSource('Bad',source,options),{code:code.replace(/^RUST_/,'CORE_')});
    });
}
test('Reference runtime resources and explicit target boundary',()=>{
    assert.ok(existsSync(CsReferenceRuntimeSource));assert.ok(existsSync(CppReferenceRuntimeHeader));
    for(const target of ['java','rust','wasm'])assert.throws(()=>ConvertMethodSource('Run','function(){return;}',{target,referenceCompatibility:true}),{code:'UNSUPPORTED_REFERENCE_TARGET'});
    assert.match(ConvertMethodSource('Read','function(/*#double[]*/items)/*#double*/{return items.length;}'),/double\[\] items/);
});
for(const target of ['cs','cpp']){
    const options={target,referenceCompatibility:true};
    test(target+' rejects unbounded for-in and switch local function',()=>{
        assert.throws(()=>ConvertMethodSource('Bad','function(){var /*#double[]*/a=[];for(const k in a){}}',options),{code:'CORE_FOR_IN_DICTIONARY_REQUIRED'});
        assert.throws(()=>ConvertMethodSource('Bad','function(){switch(1){case 1:const f=()=>2;f();}}',options),{code:'CORE_SWITCH_LOCAL_FUNCTION'});
    });
}
