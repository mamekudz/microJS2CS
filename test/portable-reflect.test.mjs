import {test} from 'node:test';
import assert from 'node:assert/strict';
import {CompileSource,CompileTypeScriptProject} from '../src/compiler/index.mjs';
import {sources,errors} from './fixtures/portable-reflect.mjs';
test('descriptors, reflection, super and default/rest methods lower',()=>{
    for(const language of ['javascript','typescript'])assert.equal(CompileSource(sources[language],{language,targets:['python','kotlin','go']}).outputs.length,3);
    assert.equal(CompileSource(errors,{targets:['python','kotlin','go']}).outputs.length,3);
});
test('default/rest object factories link across module aliases',()=>{
    const files={'source.ts':"import {Make as Build} from './other';export function Run():number{return Build().m(undefined,2,3);}",'other.ts':'export function Make():{m(a?:number,...rest:number[]):number}{return {m(a:number=1,...rest:number[]){return a+rest.length;}};}'};
    assert.equal(CompileTypeScriptProject('source.ts',files,{targets:['python','kotlin','go']}).outputs.length,3);
});
test('Reflect requires the unshadowed builtin and checked arity',()=>{
    assert.throws(()=>CompileSource('function P()/*#key*/{const /*#key*/Reflect={};return Reflect.get({},"x");}',{targets:['python']}),{code:'PORTABLE_COLLECTION_SHADOWED'});
    assert.throws(()=>CompileSource('function P()/*#bool*/{return Reflect.set({},"x");}',{targets:['python']}),{code:'PORTABLE_OBJECT_BUILTIN'});
});
test('remaining constructor, destructuring and async initializer closures reject explicitly',()=>{
    for(const s of ['function P()/*#key*/{return Reflect.construct({},[]);}','function P()/*#key*/{return {m({x}){return x;}};}','function P()/*#key*/{return {m(/*#key*/x=async()=>1){return x;}};}'])assert.throws(()=>CompileSource(s,{targets:['python','kotlin','go']}));
});
test('defaults retain dynamic reads of later parameter bindings',()=>{
    const s='function P()/*#double*/{const /*#key*/o={m(/*#double*/a=b,/*#double*/b=2){return a+b;}};return o.m(4,5);}';
    assert.equal(CompileSource(s,{targets:['python','kotlin','go']}).outputs.length,3);
});
