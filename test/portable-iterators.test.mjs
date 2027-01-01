import {test} from 'node:test';
import assert from 'node:assert/strict';
import {CompileSource,CompileTypeScriptProject} from '../src/compiler/index.mjs';
import {sources} from './fixtures/portable-iterator-cases.mjs';
test('boolean collections and live iterator operations lower for portable targets',()=>{
    for(const language of ['javascript','typescript'])assert.equal(CompileSource(sources[language],{language,targets:['python','kotlin','go']}).outputs.length,3);
});
test('unsupported iterator protocols and key forms are rejected',()=>{
    const cases=[
        'export function P(m:Map<symbol,number>):number{return m.size;}',
        'export function P():number{const m=new Map<object,number>();m.set({...{x:1}},2);return m.size;}',
        'export function P(m:Map<boolean,number>):number{m.set(1,2);return m.size;}',
        'export function P(m:Map<number,number>):number{return m.keys().next().value as number;}',
        'export function P(m:Map<number,number>):number{return m.keys().return().value as number;}',
        'export function P(m:Map<number,number>):number{return m.keys().next(1).value as number;}',
        'export function P(m:Map<number,number>):number[]{return Array.from(m.entries()) as unknown as number[];}'
    ];
    for(const source of cases)assert.throws(()=>CompileSource(source,{language:'typescript',targets:['python','kotlin','go']}));
});
test('collection constructors retain boolean context through returns and arguments',()=>{
    const source='export function Make(b:boolean):Map<boolean,number>{return b?new Map<boolean,number>():new Map<boolean,number>().set(true,2);} export function Count(s:Set<boolean>):number{return s.size;} export function Run():number{return Count(new Set<boolean>());}';
    assert.equal(CompileSource(source,{language:'typescript',targets:['python','kotlin','go']}).outputs.length,3);
});
test('iterator factories and consumers link across module aliases',()=>{
    const files={'source.ts':"import {Iterator as Start, Drain as Finish, Make as Build} from './other'; export function Run():number{return Finish(Start(Build())).length;}",'other.ts':sources.typescript};
    assert.equal(CompileTypeScriptProject('source.ts',files,{targets:['python','kotlin','go']}).outputs.length,3);
});
test('parameterless boolean closures keep their boolean result type',()=>{
    const result=CompileSource('export function Make():()=>boolean{return ()=>true;} export function Apply(f:()=>boolean):boolean{return f();}',{language:'typescript',targets:['python','kotlin','go']});
    assert.ok(result.outputs.every(o=>o.methods.length===2));
    assert.match(result.outputs.find(o=>o.target==='go').methods[0].source,/func\(\) bool/);
});
