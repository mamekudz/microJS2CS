import assert from 'node:assert/strict';
import test from 'node:test';
import {ConvertMethodSource,ConvertClass} from 'gulp-mu-js2xxl';
import {PrepareClassArtifact} from 'gulp-mu-js2xxl/class';
import {collectionCases,extendedClassSource,extendedBaseSource} from './fixtures/rust-extended-cases.mjs';
for(const target of ['rust','wasm']){
 const options={target,rustCompatibility:true,rustClosures:true};
 for(const c of collectionCases)test(target+' extended '+c.name,()=>assert.ok(ConvertMethodSource(c.name,c.source,options)));
 test(target+' prepared inheritance/getter',()=>{
  const artifact=PrepareClassArtifact(extendedClassSource,{types:{x:'double',n:'double'},bases:{Parent:extendedBaseSource}});
  assert.match(ConvertClass(artifact,options),/define_getter/);
 });
 test(target+' owned closures reject recursive capture',()=>assert.throws(()=>ConvertMethodSource('Bad','function(){const f=x=>f(x);}',options),{code:'RUST_RECURSIVE_LOCAL_FUNCTION'}));
}
test('Prepared inheritance requires explicit base and supported super form',()=>{
 assert.throws(()=>PrepareClassArtifact('class A extends B {}'),{code:'CLASS_BASE_SOURCE_REQUIRED'});
 assert.throws(()=>PrepareClassArtifact('class A extends B {constructor(){this.x=1;super();}}',{bases:{B:'class B {}'}}),{code:'UNSUPPORTED_DERIVED_CONSTRUCTOR'});
 assert.throws(()=>PrepareClassArtifact('class A extends B {Read(){return super.x;}}',{bases:{B:'class B {}'}}),{code:'UNSUPPORTED_SUPER_ACCESS'});
});

for(const target of ['rust','wasm']) {
 const options={target,rustCompatibility:true,rustClosures:true};
 test(target+' new boundaries remain explicit',()=>{
  for(const [source,code] of [
   ['function(){const /*#Uint16Array*/a=new Uint16Array(2);a.push(3);}','RUST_UNSUPPORTED_TYPED_ARRAY_METHOD'],
   ['function(){const /*#Uint16Array*/a=new Uint16Array(2,0);}','RUST_TYPED_ARRAY_BUFFER_UNSUPPORTED'],
   ['function(/*#value*/x)/*#bool*/{return x instanceof Unknown;}','RUST_INSTANCEOF_CLASS_REQUIRED'],
   ['function()/*#double*/{return Math.atan2(1);}','UNSUPPORTED_MATH_ARITY']
  ])assert.throws(()=>ConvertMethodSource('Bad',source,options),{code});
 });
 test(target+' generated captures expose traced environments',()=>{
  const code=ConvertMethodSource('Capture','function(){const /*#Dictionary<string,value>*/o={};o.f=()=>o;}',options);
  assert.match(code,/mu_js::managed_function/);assert.match(code,/mu_js::cell/);assert.doesNotMatch(code,/function\(move/);
 });
}
