import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync,existsSync} from 'node:fs';
import {ConvertMethodSource} from 'gulp-mu-js2xxl';
const matrix=JSON.parse(readFileSync(new URL('../TARGETS.json',import.meta.url),'utf8'));
test('Declared targets compile the common scalar input; planned targets remain rejected',()=>{
    const source='function(/*#double*/x)/*#double*/{return x+1;}';
    for(const [target,contract] of Object.entries(matrix.targets)){
        assert.equal(contract.implemented,true);
        assert.ok(existsSync(new URL('../'+contract.runtime,import.meta.url)));
        assert.ok(ConvertMethodSource('Add',source,{target}));
    }
    for(const target of Object.keys(matrix.planned))assert.throws(()=>ConvertMethodSource('Add',source,{target}),{code:'UNSUPPORTED_TARGET'});
});
