import {test} from 'node:test';
import assert from 'node:assert/strict';
import {CompileSource,CompileBatch} from '../src/compiler/index.mjs';
import {ConvertMethodSource,ConvertClass} from '../src/index.mjs';
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,existsSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';

test('typed frontend retains inferred declarations and creates direct source for three new targets',()=>{
    const result=CompileSource('export function Add(a: number,b: number) {const c=a+b; return c;}',{language:'typescript',targets:['python','kotlin','go']});
    assert.deepEqual(result.analysis.declarations.map(d=>d.lowered),['double','double','double']);
    assert.equal(result.analysis.methods[0].result.lowered,'double');
    for(const output of result.outputs)assert.match(output.methods[0].source,/muLocal0 \+ muLocal1/);
});
test('TypeScript type errors and unsupported forms produce explicit diagnostics',()=>{
    assert.throws(()=>CompileSource('export function Bad(x: number) {return x.missing;}',{language:'typescript'}),{code:'TYPESCRIPT_DIAGNOSTICS'});
    assert.throws(()=>CompileSource('export function Text(x: string) {return x;}',{language:'typescript'}),{code:'TYPESCRIPT_PROFILE_TYPE'});
    assert.throws(()=>CompileSource('export function Generic<T>(x:T){return x;}',{language:'typescript'}),{code:'TYPESCRIPT_PROFILE_DECLARATION'});
    assert.throws(()=>CompileSource('export function Add(/*#bool*/x:number){return x;}',{language:'typescript'}),{code:'TYPESCRIPT_PROFILE_TYPE_DIRECTIVE'});
});
test('batch validates IDs and never evaluates input',()=>{
    assert.throws(()=>CompileSource('globalThis.bad=1;'),{code:'COMPILER_PROFILE_DECLARATION'});
    assert.throws(()=>CompileBatch([{sourceId:'a',source:'function X()/*#double*/{return 1;}'},{sourceId:'a',source:''}]),{code:'INVALID_SOURCE_ID'});
    assert.equal(CompileBatch([{sourceId:'a',source:'function X()/*#double*/{return 1;}'}],{targets:['python']})[0].sourceId,'a');
});
test('typed scalar declarations reach existing emitters without discarding inferred types',()=>{
    const result=CompileSource('type Scalar = number; export function Half(x: Scalar) {const y=x/2; return y;}',{language:'typescript',targets:['cs','cpp','rust','wasm','java','swift']});
    assert.equal(result.outputs.length,6);
    assert.equal(result.analysis.declarations[0].kind,'TypeAliasDeclaration');
    for(const output of result.outputs)assert.ok(output.methods[0].source.length>0);
});
test('file-level directives are never silently discarded in the new profile',()=>{
    assert.throws(()=>CompileSource('//@CS:{returnType:"double"}\nfunction Value(){return 1;}'),{code:'COMPILER_PROFILE_FILE_DIRECTIVE'});
});
test('CLI creates a new result and refuses overwrite or partial output after diagnostics',()=>{
    const root=resolve('build/compiler100');mkdirSync(root,{recursive:true});
    const dir=mkdtempSync(join(root,'cli-'));
    const input=join(dir,'input.ts'),output=join(dir,'result.json');
    writeFileSync(input,'export function Add(a:number,b:number){return a+b;}');
    const args=[fileURLToPath(new URL('../src/compiler/cli.mjs',import.meta.url)),'--input',input,'--targets','python,go','--output',output];
    const run=()=>spawnSync(process.execPath,args,{encoding:'utf8',windowsHide:true});
    assert.equal(run().status,0);
    const text=readFileSync(output,'utf8');assert.equal(JSON.parse(text).outputs.length,2);
    assert.equal(run().status,1);assert.equal(readFileSync(output,'utf8'),text);
    writeFileSync(input,'export function Bad(x:number){return x.missing;}');
    args[args.length-1]=join(dir,'invalid.json');assert.equal(run().status,1);assert.ok(!existsSync(args.at(-1)));
});
for(const target of ['python','kotlin','go'])test(target+' rejects unsupported arrays and mutation instead of fallback',()=>{
    assert.throws(()=>ConvertClass({annotatedSource:'export default function Empty() {}',metadata:{className:'Empty'}},{target}),{code:'PORTABLE_SCALAR_PROFILE'});
    assert.throws(()=>ConvertMethodSource('Array','function()/*#double*/{return [1].length;}',{target}),{code:'PORTABLE_SCALAR_PROFILE'});
    assert.throws(()=>ConvertMethodSource('Mutation','function(/*#double*/x)/*#double*/{x++;return x;}',{target}),{code:'PORTABLE_SCALAR_PROFILE'});
});
