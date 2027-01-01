import {files as classFiles} from './fixtures/php-inheritance.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { ConvertClass, ConvertMethodSource } from 'gulp-mu-js2xxl';
import { CompileSource, CompileTypeScriptProject } from 'gulp-mu-js2xxl/compiler';
import { ResolveLanguage } from '../src/languages.mjs';

const targets = ['php'];
test('PHP scalar fragments compose with existing targets and public annotations', () => {
    const source = 'function Add(/*#double*/x)/*#double*/ {return x+1;}';
    const result = CompileSource(source, {targets:['php','go']});
    const php = ConvertMethodSource('Add', source, {target:'php'});
    assert.equal(result.outputs[0].methods[0].source, php);
    assert.match(php,/function mu_Add\(float \$v0\): float/);
    assert.match(result.outputs[1].methods[0].source,/func Mu_Add/);
    assert.equal(ResolveLanguage('PHP').extensions[0],'.php');
});
test('PHP rejects collisions, unsupported types and unrepresentable strings', () => {
    const ts = source => CompileSource(source, {language:'typescript', targets});
    assert.throws(()=>ts('function A(){return 1;} function a(){return 2;}'), {code:'PHP_NAME_COLLISION'});
    for (const source of [
        'function X(a:number=1):number{return a;}',
        'function X(x:number):number{return x<<1;}',
        'function X():string{return "\\ud800";}'
    ]) assert.throws(()=>ts(source), {code:'PHP_UNSUPPORTED_PROFILE'});
    assert.throws(()=>ConvertClass({}, {target:'php'}), {code:'PORTABLE_SCALAR_PROFILE'});
});
test('PHP module initialization emits a guarded startup', () => {
    const result=CompileTypeScriptProject('source.ts',{
        'source.ts': "import {value} from './other'; export function Run():number{return value;}",
        'other.ts': 'export const value=3;'
    },{targets});
    assert.match(result.outputs[0].methods.at(-1).source,/MuGraph_Run::start/);
});

test('PHP lowers typed arrays, ordered collections and live iteration', () => {
    const source = `export function Sum(a:number[]):number {
        const m=new Map<number,number>();
        m.set(1,a[0]);
        let sum=0;
        for (const [k,v] of m) sum+=k+v;
        return sum+a.slice(0,1).length;
    }`;
    const text=CompileSource(source,{language:'typescript',targets}).outputs[0].methods[0].source;
    assert.match(text,/MuArray \$v0/);
    assert.match(text,/new MuOrdered/);
    assert.match(text,/->entries\(\)/);
    assert.match(text,/->slice\(/);
});
test('PHP checks single-class fields and rejects ambiguous or unsupported members', () => {
    const compile=source=>CompileSource(source,{language:'typescript',targets});
    const result=compile('export class Cart {items:number[]; constructor(data:number[]){this.items=data;} Size():number{return this.items.length;} }');
    assert.match(result.outputs[0].methods[0].source,/class MuClass_Cart/);
    assert.match(compile('class Cart {items:number[]=[];}').outputs[0].methods[0].source,/initFields/);
    assert.throws(()=>compile('class X { Read():number{return 1;} read():number{return 2;} }'), {code:'PHP_NAME_COLLISION'});
    assert.match(compile('class X {get name():string{return "x";}}').outputs[0].methods[0].source,/mu_get_name/);
});

test('PHP class binding checks reject missing writers and unsupported defaults',()=>{
    const compile=source=>CompileSource(source,{targets}).outputs[0].methods[0].source;
    assert.throws(()=>compile('class A { get x()/*#double*/{return 1;} Change()/*#double*/{return this.x=2;} }'), {code:'IR_CONST_ASSIGNMENT'});
    assert.throws(()=>compile('class A { constructor(/*#double*/x=Math.random()){this.x=x;} }'), {code:'PHP_UNSUPPORTED_PROFILE'});
    assert.throws(()=>compile('class A { get x()/*#double*/{return 1;} set x(/*#bool*/v){} }'), {code:'PHP_UNSUPPORTED_PROFILE'});
    assert.throws(()=>compile('class A { static n=1; Read()/*#double*/{return this.n;} }'), {code:'PHP_UNSUPPORTED_PROFILE'});
});
test('PHP emits static and instance members independently',()=>{
    const source='export class A { static x=1; x=2; static get value(){return this.x;} get value(){return this.x;} }';
    const out=CompileSource(source,{language:'typescript',targets}).outputs[0].methods[0].source;
    assert.match(out,/static function mu_static_get_value/);
    assert.match(out,/public function mu_get_value/);
});

test('PHP top-level bindings require initialized declarations and JS type information',()=>{
    for (const language of ['javascript','typescript']) {
        assert.throws(()=>CompileSource('let seed;', {language,targets}), {code:'MODULE_INITIALIZATION_UNSUPPORTED'});
    }
    assert.throws(()=>CompileSource('const x=1+2;', {targets}), {code:'MODULE_BINDING_TYPE'});
    assert.throws(()=>CompileSource('const x=1;function Change()/*#double*/{return ++x;}',{targets}),{code:'IR_CONST_ASSIGNMENT'});
});

test('PHP links class aliases once and preserves private storage in both scopes',()=>{
    const fragments=CompileTypeScriptProject('source.ts',classFiles,{targets}).outputs[0].methods;
    const source=fragments.map(m=>m.source).join('\n');
    assert.equal(source.match(/class MuClass_Account extends/g).length,1);
    assert.equal(source.match(/private float \$muPrivate_amount;/g).length,2);
    assert.match(source,/class MuClass_Premium extends MuClass_Account/);
    assert.match(source,/new MuClass_Premium/);
    assert.match(source,/parent::mu_get_value/);
    assert.equal(source.match(/MuClass_Account::initStatic\(\);/g).length,1);
});
test('PHP rejects invalid inheritance before emitting a broken PHP file',()=>{
    for (const source of [
        'class B extends Missing {}',
        'class A {} class B extends A {constructor(){this.x=1;super();}}',
        'class A {Read()/*#double*/{return 1;}} class B extends A {Read()/*#bool*/{return true;}}',
        'class A {} class B extends A {Read()/*#double*/{return super.Unknown();}}'
    ]) assert.throws(()=>CompileSource(source,{targets}),{code:'PHP_UNSUPPORTED_PROFILE'});
    assert.throws(()=>CompileSource('class A {Read()/*#double*/{return 1;}} class B extends A {read()/*#double*/{return 2;}}',
        {targets}),{code:'PHP_NAME_COLLISION'});
});
test('PHP preserves TypeScript diagnostics on private access across module boundaries',()=>{
    const files={'source.ts':"import {Safe} from './safe'; export function Leak():number{return new Safe().n;}",
        'safe.ts':'export class Safe {private n=4;}'};
    assert.throws(()=>CompileTypeScriptProject('source.ts',files,{targets}),{code:'TYPESCRIPT_DIAGNOSTICS'});
});

test('PHP resolves anonymous defaults, namespace re-exports and shadowed parameters',()=>{
    const files={'source.ts':"import * as ns from './group'; export function Run(Value:number){const o=new ns.Box();return o.Get()+ns.Value()+Value;}",
        'group.ts':"export {default as Box, Value} from './impl';",
        'impl.ts':'export default class { Get(){return 2;} } export function Value(){return 4;}'};
    const output=CompileTypeScriptProject('source.ts',files,{targets}).outputs[0].methods.map(m=>m.source).join('\n');
    assert.match(output,/new MuClass_MuLocal\d+_Default/);
    assert.match(output,/mu_MuLocal\d+_Value\(/);
});
test('PHP resolves checked dynamic keys without exposing the namespace object',()=>{
    const files={'source.ts':"import * as ns from './a';export function Run(k:keyof typeof ns){return ns[k]();}",
        'a.ts':'export function Read(){return 1;} export function Next(){return 2;}'};
    const output=CompileTypeScriptProject('source.ts',files,{targets}).outputs[0].methods.map(m=>m.source).join('\n');
    assert.match(output,/Invalid namespace key/);
    files['source.ts']="import * as ns from './a';export function Run(){const obj=ns;return obj.Read();}";
    assert.throws(()=>CompileTypeScriptProject('source.ts',files,{targets}),{code:'MODULE_IMPORT_UNSUPPORTED'});
});
test('PHP private accessors do not create public hooks',()=>{
    const source='class A {private get x(){return 1;} private set x(v:number){} Run(){return this.x=2;}}';
    const out=CompileSource(source,{language:'typescript',targets}).outputs[0].methods[0].source;
    assert.match(out,/private function muPrivateMethod_get_x/);
    assert.match(out,/private function muPrivateMethod_set_x/);
    assert.doesNotMatch(out,/\$mu_x/);
    assert.throws(()=>CompileSource(source+' function Leak(){return new A().x;}',{language:'typescript',targets}),
        {code:'TYPESCRIPT_DIAGNOSTICS'});
});
test('PHP keeps TypeScript private methods inaccessible across imports',()=>{
    const files={'source.ts':"import Safe from './a';export function Run(){return new Safe().read();}",
        'a.ts':'export default class Safe {private read(){return 2;}}'};
    assert.throws(()=>CompileTypeScriptProject('source.ts',files,{targets}),{code:'TYPESCRIPT_DIAGNOSTICS'});
});

test('PHP links await import without an eager entry dependency and uses a closed runtime registry',()=>{
    const files={'source.ts':"export async function Read(){const m=await import('./dep');return m.value;}",'dep.ts':'export const value=42;'};
    const output=CompileTypeScriptProject('source.ts',files,{targets}).outputs[0].methods.map(m=>m.source).join('\n');
    assert.match(output,/public static function load1/);
    assert.doesNotMatch(output,/require_once|include_once/);
    files['source.ts']="export async function Read(path:string){const m=await import(path);return m.value;}";
    const dynamic=CompileTypeScriptProject('source.ts',files,{targets}).outputs[0].methods.map(m=>m.source).join('\n');
    assert.match(dynamic,/MuNamespace::load/);
    assert.doesNotMatch(dynamic,/require_once|include_once/);
});
test('PHP binds annotated JavaScript functions and preserves callback arity',()=>{
    const source='function Add(/*#double*/a,/*#double*/b)/*#double*/{return a+b;} function Run()/*#double*/{const /*#numfn*/f=Add.bind(null,2);return f(5);}';
    const out=CompileSource(source,{targets}).outputs[0].methods[1].source;
    assert.match(out,/MuScalar::bind/);
    assert.throws(()=>CompileSource(source.replace('f(5)','f()'),{targets}));
});

test('PHP Promise emit keeps executor and await on the task path',()=>{
    const source='export async function Job(){return await new Promise<number>(resolve=>resolve(42));}';
    const out=CompileSource(source,{language:'typescript',targets}).outputs[0].methods[0].source;
    assert.match(out,/MuPromise::task/);
    assert.match(out,/MuPromise::await/);
    assert.match(out,/new MuPromise/);
});
test('PHP bind expands a checked tuple into the partial arguments',()=>{
    const source='function Add(a:number,b:number){return a+b;} export function Run(){const t:[number]=[3];const f=Add.bind(null,...t);return f(4);}';
    const out=CompileSource(source,{language:'typescript',targets}).outputs[0].methods[1].source;
    assert.match(out,/MuScalar::bindParts/);
    assert.match(out,/MuScalar::spread/);
});

test('PHP preserves async methods and generators on typed classes',()=>{
    const source='class A {async *items(){yield 1;} static async Wait(){return new Promise<number>(resolve=>setTimeout(resolve,1,2));}}';
    const out=CompileSource(source,{language:'typescript',targets}).outputs[0].methods[0].source;
    assert.match(out,/new MuAsyncIterator/);
    assert.match(out,/public static function mu_Wait/);
    assert.match(out,/MuEventLoop::setTimeout/);
});
test('PHP emits iterator close on early exit of for await',()=>{
    const source='async function* Items(){yield 1;} async function Run(){for await(const n of Items()){break;}return 0;}';
    const out=CompileSource(source,{targets}).outputs[0].methods[1].source;
    assert.match(out,/finally.*->return\(/s);
});

test('PHP distinguishes async iterator symbols from string keys',()=>{
    const source='async function Items(){const obj={async *[Symbol.asyncIterator](){yield 2;},asyncIterator:1};for await(const x of obj){return x;}}';
    const out=CompileSource(source,{targets}).outputs[0].methods[0].source;
    assert.match(out,/MuSymbol::AsyncIterator/);
    assert.match(out,/MuAsyncIterator::from/);
});
test('PHP routes synchronous DOM dispatch through the event runtime',()=>{
    const source='export function Fire(){const node=document.createElement("button");return node.dispatchEvent(new Event("x",{cancelable:true}));}';
    const out=CompileSource(source,{language:'typescript',targets}).outputs[0].methods[0].source;
    assert.match(out,/MuEventTarget::document/);
    assert.match(out,/MuEventTarget::event/);
});

test('PHP lowers browser globals and form actions without external transport',()=>{
    const source='function Run(){history.pushState({id:1},"","?v=1");location.hash="x";return document.activeElement===document.body;}';
    const out=CompileSource(source,{targets}).outputs[0].methods[0].source;
    assert.match(out,/MuNavigation::history/);
    assert.match(out,/MuNavigation::location/);
    assert.match(out,/MuEventTarget::document/);
});
test('PHP accepts typed form data and submitter overrides',()=>{
    const source='export function Run(form:HTMLFormElement,b:HTMLButtonElement){form.requestSubmit(b);return new FormData(form,b).get("id");}';
    const out=CompileSource(source,{language:'typescript',targets}).outputs[0].methods[0].source;
    assert.match(out,/new MuFormData/);
});

test('PHP lowers multipart fetch without enabling network access',()=>{
    const source='export async function Run(){const data=new FormData();data.append("x",new File(["abc"],"a.txt"));return (await fetch("/data",{method:"POST",body:data})).status;}';
    const out=CompileSource(source,{language:'typescript',targets}).outputs[0].methods[0].source;
    assert.match(out,/MuNavigation::fetch/);
    assert.match(out,/MuUpload::file/);
    assert.doesNotMatch(out,/MuNavigation::connect/);
});

test('PHP routes typed point queries through the host document',()=>{
    const source='export function Hit(x:number,y:number){return document.elementFromPoint(x,y);}';
    const out=CompileSource(source,{language:'typescript',targets}).outputs[0].methods[0].source;
    assert.match(out,/MuEventTarget::document/);
    assert.ok(out.includes(Buffer.from('elementFromPoint').toString('hex')));
});

test('PHP lowers client rectangle queries without granting access to the browser host',()=>{
    const source='export function Width(el:HTMLElement){return el.getClientRects()[0].width;}';
    const out=CompileSource(source,{language:'typescript',targets}).outputs[0].methods[0].source;
    assert.ok(out.includes(Buffer.from('getClientRects').toString('hex')));
    assert.doesNotMatch(out,/useChromium|proc_open/);
});

test('PHP schedules and cancels animation callbacks through the shared event loop',()=>{
    const source='function Run(){const id=requestAnimationFrame(t=>t);cancelAnimationFrame(id);}';
    const out=CompileSource(source,{targets}).outputs[0].methods[0].source;
    assert.match(out,/MuEventLoop::requestAnimationFrame/);
    assert.match(out,/MuEventLoop::cancelAnimationFrame/);
});
