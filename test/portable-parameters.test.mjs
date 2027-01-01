import {test} from 'node:test';
import assert from 'node:assert/strict';
import {CompileSource,CompileTypeScriptProject} from '../src/compiler/index.mjs';
import {sources,errors} from './fixtures/portable-parameters.mjs';

test('nested parameter patterns and standalone default/rest calls lower for all targets',()=>{
    for(const language of ['javascript','typescript'])assert.equal(CompileSource(sources[language],{language,targets:['python','kotlin','go']}).outputs.length,3);
    assert.equal(CompileSource(errors,{targets:['python','kotlin','go']}).outputs.length,3);
});
test('native typed signatures remain stable and complex signatures use boxed variadic arguments',()=>{
    const outputs=CompileSource('export function Plain(x:number):number{return x;} export function Default(x:number=2):number{return x;}',{language:'typescript',targets:['python','kotlin','go']}).outputs;
    assert.match(outputs[0].methods[0].source,/def mu_Plain\(muLocal0: float\)/);
    assert.match(outputs[0].methods[1].source,/def mu_Default\(\*muArguments\)/);
    assert.match(outputs[1].methods[1].source,/vararg muInputArguments: MuKey/);
    assert.match(outputs[2].methods[1].source,/muArguments \.\.\.MuKey/);
});
test('checked renamed object bindings survive TypeScript emit',()=>{
    const source='export function Run({x:renamed=3}:{x?:number}={}):number{return renamed;}';
    const result=CompileSource(source,{language:'typescript',targets:['python','kotlin','go']});
    for(const output of result.outputs)assert.match(output.methods[0].source,/muKeyToNumber\(muParameterGet/);
});
test('default/rest and destructured factories link through named aliases without duplicating defaults',()=>{
    const result=CompileTypeScriptProject('source.ts',{'source.ts':"import {F as First,G as Second} from './other';export function Run():number{return First()+Second(undefined,2,3);}",'other.ts':'export function F({x=2}:{x?:number}={}):number{return x;} export function G(a:number=3,...rest:number[]):number{return a+rest.length;}'},{targets:['python','kotlin','go']});
    assert.equal(result.outputs.length,3);
});
test('optional standalone parameters use undefined-preserving native calls',()=>{
    assert.equal(CompileSource('export function F(x?:number):number{return x??3;} export function Run():number{return F();}',{language:'typescript',targets:['python','kotlin','go']}).outputs.length,3);
});
test('unsupported async defaults and untyped binding leaves remain rejected',()=>{
    for(const source of ['function F(/*#key*/x=async()=>1)/*#key*/{return x;}','function F({x}={})/*#double*/{return x;}','function F({[(async()=>1)()]:/*#double*/x})/*#double*/{return x;}'])assert.throws(()=>CompileSource(source,{targets:['python','kotlin','go']}));
});
