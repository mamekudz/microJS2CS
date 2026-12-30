import assert from 'node:assert/strict';
import test from 'node:test';
import {ConvertMethodSource} from 'gulp-mu-js2xxl';
import {coreCases,rejectedCoreCases,RunCoreCase} from './fixtures/core-cases.mjs';
for(const c of coreCases)test('Java core: '+c.name,()=>{
    assert.ok(Object.is(RunCoreCase(c),c.expected));
    for(const [name,source] of Object.entries(c.methods))assert.ok(ConvertMethodSource(name,source,{target:'java'}));
});
for(const [source,code] of rejectedCoreCases)test('Java core rejects '+code+' '+source,()=>{
    assert.throws(()=>ConvertMethodSource('Bad',source,{target:'java'}),{code:code.replace(/^RUST_/, 'JAVA_')});
});
