import {test} from 'node:test';
import assert from 'node:assert/strict';
import {CompileSource,CompileTypeScriptProject} from '../src/compiler/index.mjs';
import {modules,early,annotated} from './fixtures/portable-state.mjs';

const targets=['python','kotlin','go'];
const compile=files=>CompileTypeScriptProject('source.ts',files,{targets}).outputs;

test('portable modules initialize once, skipping type-only imports and keeping factories private',()=>{
    for(const {methods} of compile(modules)){
        const source=methods.map(m=>m.source).join('\n');
        assert.equal(source.match(/muParameterSet\(muModuleSlots,\d+,mu_impl_MuModuleFactory/g)?.length,6);
        assert.equal(methods.some(m=>m.name.startsWith('MuModuleFactory')),false);
        assert.match(methods.at(-1).source,/muModuleSlots = /);
    }
});
test('cyclic reads use checked module slots',()=>{
    for(const {methods} of compile(early))assert.match(methods.map(m=>m.source).join('\n'),/muParameterGet\(muModuleSlots,/);
});
test('portable annotations accept unary callbacks and boxed Maps',()=>{
    assert.equal(CompileSource(annotated,{targets}).outputs.length,3);
});
test('module initialization rejects unsupported declarations and statements',()=>{
    for(const statement of ['var n=1;', 'let n:number;', 'Run();']){
        assert.throws(()=>compile({'source.ts':"import './side';export function Run():number{return 1;}",'side.ts':'function Run():void{} '+statement}),{code:'MODULE_INITIALIZATION_UNSUPPORTED'});
    }
});
