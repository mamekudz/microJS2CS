import {test} from 'node:test';
import assert from 'node:assert/strict';
import {CompileSource,CompileTypeScriptProject} from '../src/compiler/index.mjs';
import {sources} from './fixtures/portable-mapset.mjs';
test('numeric Map/Set operations lower for JavaScript and checked TypeScript',()=>{
    for(const language of ['javascript','typescript']) {
        const result=CompileSource(sources[language],{language,targets:['python','kotlin','go']});
        assert.ok(result.outputs.every(o=>o.methods.length===15));
    }
});
test('unsupported collection shapes fail explicitly',()=>{
    const cases=[
        'export function P(m:Map<number,number>):number{return m.get(1) as number;}',
        'export function P():Map<string,symbol>{return new Map<string,symbol>();}',
        'export function P():Map<number,number>{return new Map<number,number>([[1,2]]);}',
        'export function P(m:Map<number,number>):number[]{return [0,...m.keys()];}',
        'export function P(s:Set<number>):number{return s.forEach(()=>1) as unknown as number;}',
        'export function P():number{const Set=1;return new Set().size;}'
    ];
    for(const source of cases)assert.throws(()=>CompileSource(source,{language:'typescript',targets:['python','kotlin','go']}));
});
test('numeric collection and closure aliases link across modules',()=>{
    const files={'source.ts':"import {Make as Build, Counter as Factory} from './other'; export function Run():number{const m=Build();const f=Factory(m);return f();}",'other.ts':sources.typescript};
    assert.ok(CompileTypeScriptProject('source.ts',files,{targets:['python','kotlin','go']}).outputs.every(o=>o.methods.some(m=>m.name==='Factory')));
});
test('map and set APIs do not accept each others operations or numeric members',()=>{
    for(const text of ['function P(/*#nummap*/m)/*#nummap*/{return m.add(1);}','function P(/*#numset*/s)/*#numset*/{return s.set(1,2);}','function P(/*#double*/n)/*#double*/{return n.size;}'])assert.throws(()=>CompileSource(text,{targets:['python']}));
});
test('shadowed builtin names never silently create builtin collections',()=>{
    assert.throws(()=>CompileSource('function Set()/*#double*/{return 1;} function Probe()/*#numset*/{return new Set();}',{targets:['python']}),{code:'PORTABLE_COLLECTION_SHADOWED'});
});
test('undefined clear results cannot masquerade as portable scalar values',()=>{
    for(const text of ['function P(/*#nummap*/m)/*#bool*/{return m.clear()===m.clear();}','function P(/*#nummap*/m)/*#double*/{(()=>m.clear())();return 1;}'])assert.throws(()=>CompileSource(text,{targets:['python','kotlin','go']}),{code:'PORTABLE_SCALAR_PROFILE'});
});
test('literal indexing cannot discard collection mutations in unused elements',()=>{
    assert.ok(CompileSource('function P(/*#nummap*/m)/*#double*/{return [m.set(1,2).size,7][1];}',{targets:['python','kotlin','go']}).outputs.length);
});
