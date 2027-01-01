import {test} from 'node:test';
import assert from 'node:assert/strict';
import {CompileSource,CompileBatch,CompileTypeScriptProject} from '../src/compiler/index.mjs';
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
test('checked scalar literal unions and assertions retain their numeric representation',()=>{
    const result=CompileSource('type Digit = 1 | 2; export function DigitValue(x: Digit): number { return (x as number) + 1; }',{language:'typescript',targets:['python','kotlin','go']});
    assert.equal(result.analysis.declarations.find(d=>d.name==='x').lowered,'double');
    assert.equal(result.outputs.length,3);
    assert.throws(()=>CompileSource('export function Mixed(x: number | boolean) { return x; }',{language:'typescript',targets:['python']}),{code:'TYPESCRIPT_PROFILE_TYPE'});
    assert.throws(()=>CompileSource('export function Nullable(x: number | null) { return x; }',{language:'typescript',targets:['python']}),{code:'TYPESCRIPT_PROFILE_TYPE'});
});
test('scalar constrained generics are checked and unconstrained or mixed constraints are rejected',()=>{
    const result=CompileSource('export function Echo<T extends number>(x:T):T{return x;}',{language:'typescript',targets:['python','kotlin','go']});
    assert.equal(result.analysis.declarations.find(d=>d.name==='x').text,'T');
    assert.equal(result.analysis.methods[0].result.lowered,'double');
    assert.throws(()=>CompileSource('export function Echo<T extends number | string>(x:T):T{return x;}',{language:'typescript',targets:['python']}),{code:'TYPESCRIPT_PROFILE_TYPE'});
});
test('unsupported array identity, closure shapes and assignment forms are rejected',()=>{
    assert.equal(CompileSource('export function Same(a:number[]):boolean{return a===a;}',{language:'typescript',targets:['python']}).outputs.length,1);
    assert.ok(CompileSource('export function Escape(x:number){return ()=>x;}',{language:'typescript',targets:['python']}).outputs[0].methods[0].source.includes('lambda'));
    assert.throws(()=>CompileSource('export function Later(x:number):number{return (async ()=>x)() as unknown as number;}',{language:'typescript',targets:['python']}),{code:'TYPESCRIPT_PROFILE_NESTED_DECLARATION'});
    assert.throws(()=>CompileSource('export function Make(seed:number):(y:number)=>number{let n=seed;return (y:number)=>(n%=1)+y;}',{language:'typescript',targets:['python']}),{code:'PORTABLE_SCALAR_PROFILE'});
});
test('portable targets support two-number closures and dense array copies',()=>{
    const source='export function Make(n:number):(x:number,y:number)=>number{return (x:number,y:number)=>n+=x-y;} export function Copy(a:number[]):number[]{return a.slice();}';
    const result=CompileSource(source,{language:'typescript',targets:['python','kotlin','go']});
    assert.ok(result.outputs.every(output=>output.methods.length===2));
    assert.throws(()=>CompileSource('export function Copy(a:number[]):number[]{return a.slice(1);}',{language:'typescript',targets:['python']}),{code:'PORTABLE_SCALAR_PROFILE'});
    assert.throws(()=>CompileSource('export function Make():(w:number,x:number,y:number,z:number)=>number{return (w:number,x:number,y:number,z:number)=>w+x+y+z;}',{language:'typescript',targets:['go']}),{code:'TYPESCRIPT_PROFILE_TYPE'});
});
test('aliased module imports support checked arrays and numeric callbacks',()=>{
    const files={'source.ts':"import {copy as clone, apply as execute} from './other'; export function Run(a:number[]):number[]{return clone(a);} export function Call(f:(x:number,y:number)=>number):number{return execute(f,1,2);}",'other.ts':'export function copy(a:number[]):number[]{return a.slice();} export function apply(f:(x:number,y:number)=>number,x:number,y:number):number{return f(x,y);}'};
    const result=CompileTypeScriptProject('source.ts',files,{targets:['python','kotlin','go']});
    assert.ok(result.outputs.every(output=>output.methods.some(method=>method.name==='clone') && output.methods.some(method=>method.name==='execute')));
});
test('type-only aliases coexist with value imports in linked modules',()=>{
    const files={'source.ts':"import {twice, type Scalar as Value} from './other'; export function Run(x:Value):number{return twice(x);}",'other.ts':'export type Scalar=number; export function twice(x:number):number{return x*2;}'};
    assert.equal(CompileTypeScriptProject('source.ts',files,{targets:['python','kotlin','go']}).outputs.length,3);
});
test('type-only project imports resolve in memory and invalid dependencies fail',()=>{
    const files={'source.ts':"import type {Digit} from './types'; export function Add(x:Digit):number{return x+1;}",'types.ts':'export type Digit=1|2;'};
    const result=CompileTypeScriptProject('source.ts',files,{targets:['python','kotlin','go']});
    assert.equal(result.outputs.length,3);
    assert.equal(result.analysis.declarations.find(d=>d.name==='x').lowered,'double');
    assert.throws(()=>CompileTypeScriptProject('source.ts',{'source.ts':files['source.ts']},{targets:['python']}),{code:'TYPESCRIPT_DIAGNOSTICS'});
    assert.throws(()=>CompileTypeScriptProject('source.ts',{...files,'../escape.ts':''}),{code:'INVALID_PROJECT_FILE'});
    assert.throws(()=>CompileTypeScriptProject('source.ts',{'source.ts':"import {x} from './other'; export function Add():number{return x;}",'other.ts':'export const x=1;'}),{code:'MODULE_INITIALIZATION_UNSUPPORTED'});
});
test('scalar value imports link declarations and reject unsafe module forms',()=>{
    const files={'source.ts':"import {twice} from './math'; export function Run(x:number):number{return twice(x)+1;}",'math.ts':'export function twice(x:number):number{return x*2;}'};
    const result=CompileTypeScriptProject('source.ts',files,{targets:['python','kotlin','go']});
    for(const output of result.outputs) {assert.equal(output.methods.length,2);assert.match(output.methods[1].source,/[mM]u_(?:impl_)?twice\(/);}
    assert.equal(result.analysis.locationBasis,'linked-source');
    assert.throws(()=>CompileTypeScriptProject('source.ts',files,{targets:['cs']}),{code:'MODULE_TARGET_UNSUPPORTED'});
    const alias=CompileTypeScriptProject('source.ts',{'source.ts':"import {twice as f} from './math'; export function Run(x:number):number{return f(x);}",'math.ts':files['math.ts']},{targets:['python']});
    assert.deepEqual(alias.outputs[0].methods.map(m=>m.name),['twice','f','Run']);
    assert.throws(()=>CompileTypeScriptProject('source.ts',{'source.ts':"import {twice as f} from './math'; export function Run(x:number):number{return f(x);}",'math.ts':'export function twice(x:number) {return x*2;}'},{targets:['python']}),{code:'MODULE_IMPORT_ALIAS_UNSUPPORTED'});
    assert.doesNotThrow(()=>CompileTypeScriptProject('source.ts',{'source.ts':"import {f} from './a'; export function g(x:number):number{return f(x);}",'a.ts':"import {g} from './source'; export function f(x:number):number{return g(x);}"},{targets:['python']}));
    assert.throws(()=>CompileTypeScriptProject('source.ts',{'source.ts':"import {twice} from './math'; export function Run(x:number):number{return twice(x);}",'math.ts':'console.log(1); export function twice(x:number):number{return x*2;}'},{targets:['python']}),{code:'MODULE_INITIALIZATION_UNSUPPORTED'});
    const transitive=CompileTypeScriptProject('source.ts',{'source.ts':"import {a} from './a'; export function run(x:number):number{return a(x);}",'a.ts':"import {b} from './b'; export function a(x:number):number{return b(x);}",'b.ts':'export function b(x:number):number{return x+1;}'},{targets:['go']});
    assert.deepEqual(transitive.outputs[0].methods.map(m=>m.name),['b','a','run']);
});
test('checked scalar calls bind function signatures and reject unsupported shadowing',()=>{
    const ts='function Twice(x:number):number{return x*2;} export function Run(x:number):number{return Twice(x+1);}';
    const result=CompileSource(ts,{language:'typescript',targets:['python','kotlin','go']});
    assert.deepEqual(result.analysis.methods[0].parameters,['double']);
    for (const output of result.outputs) assert.match(output.methods[1].source, /[mM]u_(?:impl_)?Twice\(/);
    const shadowed=CompileSource('function F(x:number):number{return x;} export function G(F:(x:number)=>number):number{return F(1);}',{language:'typescript',targets:['python']});
    assert.match(shadowed.outputs[0].methods[1].source,/muLocal\d+(?:\.Invoke)?\(1\.0\)/);
    assert.ok(CompileSource('function Loop(x:number):number{return Loop(x);} export function G(x:number):number{return [Loop(x),x][1];}',{language:'typescript',targets:['python']}).outputs.length);
    assert.ok(CompileSource('export function Skip(fn:()=>number):number{return [fn(),1][1];}',{language:'typescript',targets:['python']}).outputs.length);
});
test('TypeScript type errors and unsupported forms produce explicit diagnostics',()=>{
    assert.throws(()=>CompileSource('export function Bad(x: number) {return x.missing;}',{language:'typescript'}),{code:'TYPESCRIPT_DIAGNOSTICS'});
    assert.throws(()=>CompileSource('export function SymbolValue(x: symbol) {return x;}',{language:'typescript'}),{code:'TYPESCRIPT_PROFILE_TYPE'});
    assert.throws(()=>CompileSource('export function Generic<T>(x:T){return x;}',{language:'typescript'}),{code:'TYPESCRIPT_PROFILE_TYPE'});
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
for(const target of ['python','kotlin','go'])test(target+' rejects unsupported array operations and assignments instead of fallback',()=>{
    assert.throws(()=>ConvertClass({annotatedSource:'export default function Empty() {}',metadata:{className:'Empty'}},{target}),{code:'PORTABLE_SCALAR_PROFILE'});
    assert.throws(()=>ConvertMethodSource('Array','function()/*#double*/{return [1].push(2);}',{target}),{code:'PORTABLE_SCALAR_PROFILE'});
    assert.throws(()=>ConvertMethodSource('Mutation','function(/*#double*/x)/*#double*/{x%=1;return x;}',{target}),{code:'PORTABLE_SCALAR_PROFILE'});
    assert.throws(()=>ConvertMethodSource('Constant','function()/*#double*/{const /*#double*/x=1;return ++x;}',{target}),{code:'IR_CONST_ASSIGNMENT'});
    assert.throws(()=>ConvertMethodSource('BooleanCompound','function(/*#bool*/x)/*#bool*/{return x+=false;}',{target}),{code:'PORTABLE_SCALAR_PROFILE'});
    assert.ok(ConvertMethodSource('SideEffect','function(/*#double*/x)/*#double*/{return [x++, 1][1];}',{target}));
    assert.throws(()=>ConvertMethodSource('OutOfBounds','function()/*#double*/{return [1][2];}',{target}),{code:'PORTABLE_SCALAR_PROFILE'});
    assert.ok(ConvertMethodSource('DynamicIndex','function(/*#double*/x)/*#double*/{return [1,2][x];}',{target}));
});
test('Go sequences reads and mutations before combining values',()=>{
    const source=ConvertMethodSource('Order','function(/*#double*/x)/*#double*/{return x+x++;}',{target:'go'});
    assert.match(source,/muEval0 := muLocal0; muEval1 :=/);
});
