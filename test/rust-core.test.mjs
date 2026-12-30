import test from 'node:test';
import assert from 'node:assert/strict';
import {ConvertMethodSource} from 'gulp-mu-js2xxl';
import {coreCases,rejectedCoreCases,RunCoreCase} from './fixtures/rust-core-cases.mjs';
for(const target of ['rust','wasm']){
 for(const c of coreCases)test(target+': core '+c.name,()=>{
  assert.ok(Object.is(RunCoreCase(c),c.expected));
  for(const [name,source] of Object.entries(c.methods))assert.match(ConvertMethodSource(name,source,{target,rustCompatibility:true}),/pub fn/);
 });
 test(target+': bounded core syntax diagnostics',()=>{
  for(const [source,code] of rejectedCoreCases)assert.throws(()=>ConvertMethodSource('Bad',source,{target,rustCompatibility:true}),{code});
 });
}
