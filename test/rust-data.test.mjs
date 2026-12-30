import test from 'node:test';
import assert from 'node:assert/strict';
import {ConvertMethodSource} from 'gulp-mu-js2xxl';
import {dataCases,dataFailures} from './fixtures/rust-data-cases.mjs';
for(const target of ['rust','wasm']){
 const options={target,rustCompatibility:true,rustClosures:true,rustDynamicValues:true};
 for(const c of dataCases)test(target+' data '+c.name,()=>assert.ok(ConvertMethodSource(c.name,c.source,options)));
 for(const [name,body] of Object.entries(dataFailures))test(target+' rejects '+name+' in JS oracle',()=>assert.throws(()=>Function(body)()));
 test(target+' data diagnostics',()=>{
  for(const [source,code] of [
   ['function(){return JSON.parse("{}",x=>x);}','RUST_JSON_OPTIONS_UNSUPPORTED'],
   ['function(){return /x/u.test("x");}','RUST_REGEXP_FLAGS'],
   ['function(){return /(?=a)/.test("a");}','RUST_REGEXP_LOOKAROUND'],
   ['function(){return /(a)+/.test("a");}','RUST_REGEXP_REPEATED_GROUP']
  ])assert.throws(()=>ConvertMethodSource('Bad',source,options),{code});
 });
}
