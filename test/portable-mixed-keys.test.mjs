import {test} from 'node:test';
import assert from 'node:assert/strict';
import {CompileSource,CompileTypeScriptProject} from '../src/compiler/index.mjs';
import {sources} from './fixtures/portable-mixed-keys.mjs';
test('mixed keys, string units, object identity and standard consumers lower',()=>{
    for(const language of ['javascript','typescript'])assert.equal(CompileSource(sources[language],{language,targets:['python','kotlin','go']}).outputs.length,3);
});
test('bounded mixed-key module signatures link without evaluating sources',()=>{
    const files={'source.ts':"import {Factory as Cursor, StringParam as Text} from './other'; export function Run():number{const m=new Map<unknown,number>();m.set({},5);return Cursor(m)()+Text('😀');}",'other.ts':sources.typescript};
    assert.equal(CompileTypeScriptProject('source.ts',files,{targets:['python','kotlin','go']}).outputs.length,3);
});
test('unsupported key objects and dynamic protocols fail explicitly',()=>{
    const cases=[
        'export function P():number{const m=new Map<unknown,number>();m.set(new Date(),1);return m.size;}',
        'export function P():number{const m=new Map<unknown,number>();m.set({...{x:1}},1);return m.size;}',
        'export function P(m:Map<symbol,number>):number{return m.size;}',
        'export function P(m:Map<string,symbol>):number{return m.size;}',
        'export function P(x:string):string{return x+"a";}',
        'export function P(s:Set<number>):number{for await(const x of s){return x;}return 0;}'
    ];
    for(const source of cases)assert.throws(()=>CompileSource(source,{language:'typescript',targets:['python','kotlin','go']}));
});
test('for-of honors const bindings and loop-binding temporal dead zone',()=>{
    assert.throws(()=>CompileSource('function P(/*#numset*/s)/*#double*/{for(const /*#double*/x of s){x++;}return 1;}',{targets:['python']}),{code:'IR_CONST_ASSIGNMENT'});
    assert.throws(()=>CompileSource('function P(/*#numset*/x)/*#double*/{for(const /*#double*/x of x){return x;}return 0;}',{targets:['python']}),{code:'IR_UNINITIALIZED_BINDING'});
});
test('Symbol.iterator requires the unshadowed builtin',()=>{
    assert.throws(()=>CompileSource('function P(/*#numset*/s)/*#numiter*/{const /*#double*/Symbol=1;return s[Symbol.iterator]();}',{targets:['python']}),{code:'PORTABLE_COLLECTION_SHADOWED'});
});
test('key mutation effects cannot be removed by literal indexing',()=>{
    assert.ok(CompileSource('function P(/*#keymap*/m)/*#double*/{return [m.set("x",1).size,7][1];}',{targets:['python']}).outputs.length);
});
