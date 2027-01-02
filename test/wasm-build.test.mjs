import test from 'node:test';
import assert from 'node:assert/strict';
import { BuildWasm, CompileWasm, InspectWasm } from 'gulp-mu-js2xxl/wasm';

const empty = Uint8Array.of(0,97,115,109,1,0,0,0);
const memory = Uint8Array.of(...empty,5,3,1,0,1,7,5,1,1,109,2,0);
test('WASM inspection checks exact byte ranges and exposes a serializable report', () => {
    const view = Uint8Array.of(99,...memory,98).subarray(1,-1);
    const report = InspectWasm(view,{requiredExports:['m'],allowedExports:['m'],maxBytes:memory.length});
    assert.deepEqual(report.exports,[{name:'m',kind:'memory'}]);
    assert.deepEqual(report.imports,[]);
    assert.deepEqual(JSON.parse(JSON.stringify(report)),InspectWasm(memory));
    assert.equal(report.bytes,memory.length);
});
test('WASM validation rejects malformed modules, forbidden exports and size violations', () => {
    assert.throws(()=>InspectWasm(empty.slice(1)),{code:'WASM_INVALID'});
    assert.throws(()=>InspectWasm(memory,{allowedExports:[]}),{code:'WASM_EXPORT'});
    assert.throws(()=>InspectWasm(memory,{requiredExports:['M']}),{code:'WASM_MISSING_EXPORT'});
    assert.throws(()=>InspectWasm(memory,{maxBytes:memory.length-1}),{code:'WASM_SIZE'});
});
test('WASM validation rejects debug and source mapping sections',()=>{
    for (const name of ['name','sourceMappingURL','external_debug_info','.debug_line','.debug_info']) {
        const bytes = Buffer.from(name);
        assert.throws(()=>InspectWasm(Uint8Array.of(...empty,0,1+bytes.length,bytes.length,...bytes)),{code:'WASM_DEBUG'});
    }
});
test('Invalid WASM policies fail before compilation',async()=>{
    for(const policy of [{maxBytes:0},{maxBytes:Infinity},{allowedImports:[{name:'x'}]},
        {requiredExports:'m'},{allowedExports:null},{allowExports:['m']}]) {
        assert.throws(()=>InspectWasm(empty,policy),{code:'WASM_OPTIONS'});
        await assert.rejects(CompileWasm('pub fn run(){}',policy),{code:'WASM_OPTIONS'});
    }
    await assert.rejects(BuildWasm({}),{code:'WASM_OPTIONS'});
    await assert.rejects(CompileWasm(' ',{}),{code:'WASM_OPTIONS'});
    await assert.rejects(CompileWasm('fn x(){}',{optimization:'fast'}),{code:'WASM_OPTIONS'});
    await assert.rejects(CompileWasm('fn x(){}',{timeoutMs:-1}),{code:'WASM_OPTIONS'});
    const method={name:'Run',source:'function()/*#double*/{return 1;}'};
    await assert.rejects(BuildWasm({methods:[method,method]}),{code:'WASM_OPTIONS'});
});
test('Missing Rust compiler has a distinct diagnostic',async()=>{
    await assert.rejects(CompileWasm('pub fn run(){}',{rustc:'mu-js2xxl-missing-rustc-test'}),{code:'WASM_COMPILER'});
});
