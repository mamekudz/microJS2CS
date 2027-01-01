import {test} from 'node:test';
import assert from 'node:assert/strict';
import {CompileSource,CompileTypeScriptProject} from '../src/compiler/index.mjs';
import {cycleFiles,sources,errors} from './fixtures/portable-native-bridges.mjs';

test('native collection/function values and initializer closures lower across portable targets',()=>{
    for(const language of ['javascript','typescript'])assert.equal(CompileSource(sources[language],{language,targets:['python','kotlin','go']}).outputs.length,3);
    assert.equal(CompileSource(errors,{targets:['python','kotlin','go']}).outputs.length,3);
});
test('parameter closures retain late parameter bindings and permit early TDZ checks at runtime',()=>{
    for(const source of ['function F(/*#numfn0*/read=()=>a,/*#double*/a=2)/*#numfn0*/{a=3;return read;}','function F(/*#numfn0*/read=()=>a,/*#double*/x=read(),/*#double*/a=2)/*#double*/{return x;}'])assert.equal(CompileSource(source,{targets:['python','kotlin','go']}).outputs.length,3);
});
test('named function imports retain canonical references across aliases',()=>{
    const files={'source.ts':"import {Plus as P,Forward as F} from './other';export function Run():number{const f:(x:number)=>number=P;return f===F(P)?f(2):0;}",'other.ts':'export function Plus(x:number):number{return x+1;} export function Forward(f:(x:number)=>number):(x:number)=>number{return f;}'};
    assert.equal(CompileTypeScriptProject('source.ts',files,{targets:['python','kotlin','go']}).outputs.length,3);
});
test('boxed arrays support indexed effects and native function keys without copies',()=>{
    const source='export function Run():number{let n=0;const m=new Map<unknown,number>();const a:number[]=[];const f=()=>1;m.set(a,2);m.set(f,3);return [++n,m.get(a)??0,m.get(f)??0][2]+n;}';
    assert.equal(CompileSource(source,{language:'typescript',targets:['python','kotlin','go']}).outputs.length,3);
});
test('anonymous single-return defaults preserve their own ordinary-function context',()=>{
    assert.equal(CompileSource('export function Run(a:number=2,read:()=>number=function(){return a;}):number{a=5;return read();}',{language:'typescript',targets:['python','kotlin','go']}).outputs.length,3);
});
test('async and unsupported closure arities remain explicit failures',()=>{
    for(const source of ['function F(/*#key*/f=function(){return;})/*#key*/{return f;}','function F(/*#key*/f=async()=>1)/*#key*/{return f;}','function F(/*#key*/f=(/*#double*/a,/*#double*/b,/*#double*/c,/*#double*/d)=>a+b+c+d)/*#key*/{return f;}'])assert.throws(()=>CompileSource(source,{targets:['python','kotlin','go']}));
});

test('cyclic declarations link predicates and readonly collection parameters',()=>{
    assert.equal(CompileTypeScriptProject('source.ts',cycleFiles,{targets:['python','kotlin','go']}).outputs.length,3);
    const invalid={...cycleFiles,'rules.ts':cycleFiles['rules.ts']+'export const seed=1;'};
    assert.throws(()=>CompileTypeScriptProject('source.ts',invalid,{targets:['go']}),{code:'MODULE_INITIALIZATION_UNSUPPORTED'});
});
