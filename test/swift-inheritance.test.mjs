import test from 'node:test';
import assert from 'node:assert/strict';
import {ConvertClass,ConvertMethodSource} from 'gulp-mu-js2xxl';
import {PrepareClassArtifact} from 'gulp-mu-js2xxl/class';
import {classes,methods,runtimeRejected} from './fixtures/swift-inheritance-cases.mjs';
const options={target:'swift',swiftInstanceTypes:Object.keys(classes)};
test('Swift prepares inherited instance/static methods and getters without flattening receivers',()=>{
 for(const source of Object.values(classes))assert.match(ConvertClass(PrepareClassArtifact(source,{target:'swift',bases:classes}),options),/get|Prototype/);
 for(const [name,source] of Object.entries({...methods,...runtimeRejected}))assert.ok(ConvertMethodSource(name,source,options));
 const output=ConvertClass(PrepareClassArtifact(classes.Child,{target:'swift',bases:classes}),options);
 assert.match(output,/Mu_Child\.Prototype\.superBase\(\)\)\.getWithReceiver/);assert.match(output,/Mu_Child\.Statics\.superBase\(\)\)\.getWithReceiver/);
});
test('Swift rejects unsupported class shapes and invalid base graphs explicitly',()=>{
 for(const source of ['class A{[this.x]=2;}','class A{static [A.x](){}}'])assert.throws(()=>ConvertClass(PrepareClassArtifact(source,{target:'swift'}),options),SyntaxError);
 assert.throws(()=>ConvertClass(PrepareClassArtifact('class A extends B{}',{target:'swift'}),options),SyntaxError);
 assert.throws(()=>ConvertClass(PrepareClassArtifact('class A extends B{}',{target:'swift',bases:{B:'class B extends A{}',A:'class A extends B{}'}}),options),SyntaxError);
 assert.throws(()=>ConvertClass(PrepareClassArtifact('class A extends B{constructor(){this.x=1;super();}}',{target:'swift',bases:{B:'class B{}'}}),options),SyntaxError);
});

test('Native Swift prepared definitions cannot silently become empty classes on other targets',()=>{
 const artifact=PrepareClassArtifact('class A{static n=1;}',{target:'swift'});
 for(const target of ['cs','cpp','rust','wasm','java'])assert.throws(()=>ConvertClass(artifact,{target}),{code:'PREPARED_TARGET_MISMATCH'});
 assert.throws(()=>ConvertClass(artifact),{code:'PREPARED_TARGET_MISMATCH'});
});

test('Swift pairs accessors and preserves separate static block scopes',()=>{
 const source='class A{get x(){return 1;}set x(/*#value*/v){this.n=v;}static {let n=1;this.n=n;}static {let n=2;this.n+=n;}}';
 const output=ConvertClass(PrepareClassArtifact(source,{target:'swift'}),options);
 assert.match(output,/defineClassMember/);assert.match(output,/static_block_2/);assert.match(output,/static_block_3/);
 for(const source of ['class A{get x(){return 1;}get x(){return 2;}}','class A{set x(v){}set x(v){}}','class A{static {return;}}'])assert.throws(()=>ConvertClass(PrepareClassArtifact(source,{target:'swift'}),options),SyntaxError);
});

test('Swift preserves private syntax scope and rejects unsupported computed-key contexts',()=>{
 for(const source of ['class A{x=this.#missing;}','class A{#x;Read(){delete this.#x;}}','class A{__mu_private_x=1;}','class A{[this.key]=1;}','class A{[A.name]=1;}'])assert.throws(()=>ConvertClass(PrepareClassArtifact(source,{target:'swift'}),options),SyntaxError);
 const source='class A{#x=1;field;["method"]()/*#value*/{return this.#x;}}';
 const output=ConvertClass(PrepareClassArtifact(source,{target:'swift'}),options);
 assert.match(output,/privateDefine/);assert.match(output,/privateGet/);assert.match(output,/Fields/);assert.match(output,/Keys/);
});

test('Swift emits symbol identity and canonical property-key conversions',()=>{
 const source='function()/*#value*/{const /*#value*/s=Symbol.for("x");const /*#value*/o={};o[s]=1;return [o[s],Symbol.keyFor(s),Object.getOwnPropertySymbols(o).length];}';
 const output=ConvertMethodSource('Symbols',source,options);
 assert.match(output,/registeredSymbol/);assert.match(output,/\.put\(/);assert.match(output,/ownSymbols/);
 assert.throws(()=>ConvertMethodSource('Invalid','function()/*#value*/{return new Symbol();}',options),SyntaxError);
});

test('Swift emits synchronous symbol protocols and closes for-of iterators',()=>{
 const source='function()/*#value*/{for(const /*#value*/v of new CustomIterable()){return v;}return 0;}';
 const output=ConvertMethodSource('Iterator',source,options);
 assert.match(output,/defer.*close/);
 for(const name of ['iterator','hasInstance','toStringTag','isConcatSpreadable','split'])assert.ok(ConvertMethodSource('SymbolProtocol','function()/*#value*/{return Symbol.'+name+';}',options));
 assert.throws(()=>ConvertMethodSource('Unsupported','function()/*#value*/{return Symbol.asyncIterator;}',options),SyntaxError);
});

test('Swift emits all four RegExp protocol symbols and calls',()=>{
 for(const name of ['match','matchAll','replace','search']) {
  const output=ConvertMethodSource('Protocol','function()/*#value*/{return "x".'+name+'({[Symbol.'+name+']:function(){return 7;}});}',options);
  assert.match(output,new RegExp('MuScalar\\.'+name+'Symbol'));
 }
 for(const source of ['function()/*#value*/{return /x/u;}','function()/*#value*/{return new RegExp("x","g",1);}'])assert.throws(()=>ConvertMethodSource('Unsupported',source,options),SyntaxError);
});
