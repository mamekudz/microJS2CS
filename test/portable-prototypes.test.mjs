import {test} from 'node:test';
import assert from 'node:assert/strict';
import {CompileSource,CompileTypeScriptProject} from '../src/compiler/index.mjs';
import {sources,errors} from './fixtures/portable-prototypes.mjs';
test('prototype chains, accessors and typed method parameters lower',()=>{
    for(const language of ['javascript','typescript'])assert.equal(CompileSource(sources[language],{language,targets:['python','kotlin','go']}).outputs.length,3);
    assert.equal(CompileSource(errors,{targets:['python','kotlin','go']}).outputs.length,3);
});
test('inherited parameterized methods work through module factories',()=>{
    const files={'source.ts':"import {Make as Build} from './other';export function Run():number{return Build().add(3);}",'other.ts':'export function Make():{n:number;add(x:number):number}{const p={n:5,add(x:number){return this.n+x;}};return Object.create(p);}'};
    assert.equal(CompileTypeScriptProject('source.ts',files,{targets:['python','kotlin','go']}).outputs.length,3);
});
test('Object APIs require the unshadowed builtin and supported signatures',()=>{
    assert.throws(()=>CompileSource('function P()/*#key*/{const /*#key*/Object={};return Object.create(null);}',{targets:['python']}),{code:'PORTABLE_COLLECTION_SHADOWED'});
    assert.throws(()=>CompileSource('function P()/*#key*/{return Object.defineProperty({},"x");}',{targets:['python']}),{code:'PORTABLE_OBJECT_BUILTIN'});
});
test('untyped, destructured parameters and super constructors remain explicit boundaries',()=>{
    for(const source of ['function P()/*#key*/{return {f(...args){return 1;}};}','function P()/*#key*/{return {f(x=1){return x;}};}','function P()/*#key*/{return {f({x}){return x;}};}','function P()/*#key*/{return {f(){return super();}};}'])assert.throws(()=>CompileSource(source,{targets:['python','kotlin','go']}));
});
test('implicit returns and empty setter returns preserve undefined',()=>{
    assert.equal(CompileSource('export function Run():unknown{const o={n:0,set value(x:number){this.n=x;return;},empty(){}};o.value=1;return o.empty();}',{language:'typescript',targets:['python','kotlin','go']}).outputs.length,3);
});
