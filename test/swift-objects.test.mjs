import test from 'node:test';
import assert from 'node:assert/strict';
import { ConvertClass, ConvertMethodSource } from 'gulp-mu-js2xxl';
import { PrepareClassArtifact } from 'gulp-mu-js2xxl/class';
import { classes, methods, rejected, runtimeRejected } from './fixtures/swift-object-cases.mjs';
const options={target:'swift',swiftInstanceTypes:Object.keys(classes)};
test('Swift classes and explicit closure environments lower through public APIs',()=>{
    for(const source of Object.values(classes)) assert.match(ConvertClass(PrepareClassArtifact(source),options),/public enum Mu_Counter/);
    for(const [name,source] of Object.entries({...methods,...runtimeRejected})) assert.match(ConvertMethodSource(name,source,options),/public func mu_/);
    assert.match(ConvertMethodSource('Escape',methods.Escape,options),/MuScalar.function/);
});
test('Swift rejects unsupported function and class shapes before compilation',()=>{
    for(const source of rejected)assert.throws(()=>ConvertMethodSource('Probe',source,options),SyntaxError);
    for(const source of ['class A{static X(){} }','class A{set x(v){}}','class A{x=2;}'])assert.throws(()=>ConvertClass(PrepareClassArtifact(source),options),SyntaxError);
    assert.throws(()=>ConvertClass(PrepareClassArtifact('class B extends A{constructor(){if(true)super();}}',{bases:{A:'class A{}'},target:'swift'}),options),SyntaxError);
});
