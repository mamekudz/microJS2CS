import {test} from 'node:test';
import assert from 'node:assert/strict';
import {CompileSource,CompileTypeScriptProject} from '../src/compiler/index.mjs';
import {sources,errors} from './fixtures/portable-object-iterators.mjs';
test('data objects, iterator methods, entries and per-iteration captures lower',()=>{
    for(const language of ['javascript','typescript'])assert.equal(CompileSource(sources[language],{language,targets:['python','kotlin','go']}).outputs.length,3);
    assert.equal(CompileSource(errors,{targets:['python','kotlin','go']}).outputs.length,3);
});
test('object and iterator consumers remain available through module aliases',()=>{
    assert.equal(CompileTypeScriptProject('source.ts',{'source.ts':"import {Entries as Scan,MutableCaptures as Captures} from './other';export function Run():number{return Scan()+Captures();}",'other.ts':sources.typescript},{targets:['python','kotlin','go']}).outputs.length,3);
});
test('named data-object key types keep their checked field contract',()=>{
    assert.equal(CompileSource('interface Key {n:number} export function Run():number{const key:Key={n:1};const m=new Map<Key,number>();m.set(key,2);key.n=3;return (m.get(key)??0)+key.n;}',{language:'typescript',targets:['python','kotlin','go']}).outputs.length,3);
});
test('custom iterable and entry factories link across module boundaries',()=>{
    const files={'source.ts':"import {Make as Build,Read as Drain,Pairs as Entries} from './other';export function Run():number{const m=new Map<string,number>();m.set('x',7);let total=0;for(const [k,v] of Entries(m)){total+=v;}return Drain(Build())+total;}",'other.ts':'export function Make():IterableIterator<number>{let n=0;return {next:()=>({value:++n,done:n>2}),[Symbol.iterator](){return this;}};} export function Read(source:Iterable<number>):number{let n=0;for(const x of source){n+=x;}return n;} export function Pairs(m:Map<string,number>):MapIterator<[string,number]>{return m.entries();}'};
    assert.equal(CompileTypeScriptProject('source.ts',files,{targets:['python','kotlin','go']}).outputs.length,3);
});
test('unsupported object semantics reject instead of dropping behavior',()=>{
    for(const source of [
        'function P()/*#key*/{return {f(x){return x;}};}',
        'function P()/*#key*/{return {async f(){return 1;}};}',
        'function P()/*#key*/{return {*f(){yield 1;}};}',
        'function P()/*#key*/{return {f(...args){return args;}};}',
        'function P()/*#key*/{return this;}',
        'function P(/*#key*/o)/*#double*/{o.n%=1;return 0;}'
    ])assert.throws(()=>CompileSource(source,{targets:['python','kotlin','go']}));
});
test('object iterator symbol cannot be replaced by a shadowed name',()=>{
    assert.throws(()=>CompileSource('function P()/*#key*/{const /*#double*/Symbol=1;return {[Symbol.iterator](){return this;}};}',{targets:['python']}),{code:'PORTABLE_COLLECTION_SHADOWED'});
});
test('assertions cannot reinterpret entries as numeric scalar arrays',()=>{
    assert.throws(()=>CompileSource('export function P(m:Map<number,number>):number[]{return Array.from(m.entries()) as unknown as number[];}',{language:'typescript',targets:['python']}),{code:'TYPESCRIPT_PROFILE_ASSERTION'});
});
test('literal indexing cannot discard a failing object-property read',()=>{
    assert.ok(CompileSource('function P(/*#key*/o)/*#double*/{return [o.missing.x,7][1];}',{targets:['python','kotlin','go']}).outputs.length);
});
