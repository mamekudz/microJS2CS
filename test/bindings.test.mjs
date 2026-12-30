import test from 'node:test';
import assert from 'node:assert/strict';
import {GenerateJvmBindings,GeneratePythonBindings,GenerateSwiftBindings,GenerateGoBindings} from 'gulp-mu-js2xxl/bindings';
test('binding manifests reject ambiguous names and internal ABI overrides',()=>{
    for(const generate of [GenerateJvmBindings,GeneratePythonBindings,GenerateSwiftBindings,GenerateGoBindings]){
        assert.throws(()=>generate({methods:{'bad-name':'function(){}'}}),TypeError);
        assert.throws(()=>generate({options:{target:'wasm'}}),TypeError);
        assert.throws(()=>generate({options:{rustValueName:'wrong'}}),TypeError);
        assert.throws(()=>generate({options:{rustCompatibility:false}}),TypeError);
        assert.throws(()=>generate({classes:[{metadata:{className:'A'}},{metadata:{className:'A'}}]}),TypeError);
    }
    assert.throws(()=>GenerateJvmBindings({className:'MuJs'}),TypeError);
    assert.throws(()=>GenerateJvmBindings({packageName:'bad.class'}),TypeError);
});
test('binding generation leaves inputs unchanged and is deterministic',()=>{
    const manifest={methods:{Sum:'function(/*#double*/x)/*#double*/{return x+1;}'}};
    const before=JSON.stringify(manifest);
    for(const generate of [GenerateJvmBindings,GeneratePythonBindings,GenerateSwiftBindings,GenerateGoBindings])assert.deepEqual(generate(manifest),generate(manifest));
    assert.equal(JSON.stringify(manifest),before);
});

test('native host generators reject invalid Go package names',()=>{
    for (const packageName of ['go', 'package', '_', '', '../bad', 'bad-name']) assert.throws(()=>GenerateGoBindings({packageName}),TypeError);
    assert.equal(GenerateGoBindings({packageName:'customcore'}).packageName,'customcore');
});
