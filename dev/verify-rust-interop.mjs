import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync,copyFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {resolve,join} from 'node:path';
import {ConvertMethodSource,ConvertClass,RustRuntimeSource} from 'gulp-mu-js2xxl';
import {methods} from '../test/fixtures/array-parameter-cases.mjs';
import {seeds} from '../test/fixtures/numeric-cases.mjs';
import {collectionClass} from '../test/fixtures/collection-reference-cases.mjs';
const root=resolve('build/rust-interop');mkdirSync(root,{recursive:true});
copyFileSync(RustRuntimeSource,join(root,'runtime.rs'));
const count=1_000_000,expected=Buffer.alloc(seeds.length*count*8),js=Function('return ('+methods.Sfc+')')();
let at=0;for(const seed of seeds){const state=[...seed];for(let i=0;i<count;i++){expected.writeDoubleLE(js(state),at);at+=8;}}
for(const target of ['rust','wasm']){
 const driver=target==='rust'?`fn main(){
 use std::io::Write;
 let mut file=std::io::BufWriter::new(std::fs::File::create("native.bin").unwrap());
 for seed in [${seeds.map(seed=>'['+seed.map(n=>n+'_f64').join(',')+']').join(',')}] {
 let state=mu_js::sequence("int[]",seed.iter().map(|n|mu_js::number(*n)).collect());
 for _ in 0..${count}{file.write_all(&mu_Sfc(state.clone()).to_le_bytes()).unwrap();}
 } file.flush().unwrap();
}`:'';
 writeFileSync(join(root,target+'.rs'),'include!("runtime.rs");\n'+Object.entries(methods).map(([name,source])=>ConvertMethodSource(name,source,{target,rustCompatibility:true})).join('\n')+'\n'+ConvertClass(collectionClass,{target})+'\n'+driver);
 execFileSync('rustc',['--edition=2024','-Dwarnings','-C','opt-level=2',target+'.rs','-o',target==='rust'?'native.exe':'module.wasm',...(target==='wasm'?['--target','wasm32-unknown-unknown','--crate-type','cdylib']:[])],{cwd:root,windowsHide:true,timeout:120000,stdio:'pipe'});
}
execFileSync(join(root,'native.exe'),[],{cwd:root,timeout:120000});
assert.deepEqual(readFileSync(join(root,'native.bin')),expected);
const binary=readFileSync(join(root,'module.wasm'));
const {instance}=await WebAssembly.instantiate(binary,{}),e=instance.exports;
const text=s=>{const h=e.mu_text_new();for(let i=0;i<s.length;i++)e.mu_text_append(h,s.charCodeAt(i));return h;};
const array=(type,values=[])=>{const t=text(type),h=e.mu_sequence_new(t);e.mu_handle_release(t);for(const n of values){const v=e.mu_number_new(n);e.mu_value_push(h,v);e.mu_handle_release(v);}return h;};
const get=(h,i)=>{const k=e.mu_number_new(i),v=e.mu_value_get(h,k);e.mu_handle_release(k);return v;};
const read=h=>{const n=e.mu_number_get(h);e.mu_handle_release(h);return n;};
at=0;for(const seed of seeds){const state=array('int[]',seed);for(let i=0;i<count;i++){assert.equal(e.mu_Sfc(state),expected.readDoubleLE(at));at+=8;}e.mu_handle_release(state);}
const a=array('int[]',[0]),alias=e.mu_handle_clone(a);
e.mu_Forward(a);assert.equal(read(get(alias,0)),1);
assert.equal(e.mu_Alias(a,alias),17);
const matrix=array('int[][]');e.mu_value_push(matrix,a);e.mu_Matrix(matrix);assert.equal(read(get(a,0)),23);
const holder=e.mu_Holder_new(a);e.mu_handle_release(a);e.mu_Holder_Change(holder);assert.equal(read(get(alias,0)),7);
e.mu_handle_release(holder);e.mu_handle_release(matrix);assert.equal(read(get(alias,0)),7);
const floating=array('double[]',[1]);e.mu_Floating(floating);assert.ok(Object.is(read(get(floating,0)),-0));
const unicode='µ\uD800\u0000😀',s=text(unicode),s2=e.mu_handle_clone(s);e.mu_text_append(s,33);
assert.equal(e.mu_value_length(s2),unicode.length);
assert.equal(Array.from({length:unicode.length},(_,i)=>String.fromCharCode(e.mu_text_unit(s2,i))).join(''),unicode);
const kind=text('Dictionary<string,int[]>'),dict=e.mu_dictionary_new(kind),key=text(unicode);
e.mu_value_set(dict,key,alias);const saved=e.mu_value_get(dict,key);e.mu_value_remove(dict,key);
assert.equal(e.mu_value_same(saved,alias),1);e.mu_handle_release(dict);assert.equal(read(get(saved,0)),7);
for(const id of [kind,key,s,s2,saved,alias,floating])e.mu_handle_release(id);
// Panics trap the Wasm instance; each invalid input is tested in a fresh instance.
for(const test of [
 x=>x.mu_number_get(0),x=>x.mu_number_get(0xffffffff),
 x=>{const h=x.mu_number_new(1);x.mu_handle_release(h);x.mu_number_get(h);},
 x=>{const h=x.mu_number_new(1);x.mu_handle_release(h);x.mu_handle_release(h);},
 x=>x.mu_number_get(x.mu_bool_new(1)),
 x=>{const k=x.mu_text_new();for(const c of 'int[]')x.mu_text_append(k,c.charCodeAt(0));const a=x.mu_sequence_new(k);x.mu_value_push(a,x.mu_number_new(0.5));},
 x=>{const k=x.mu_text_new();for(const c of 'int[]')x.mu_text_append(k,c.charCodeAt(0));const a=x.mu_sequence_new(k);x.mu_value_get(a,x.mu_number_new(-1));}
]){const {instance:fresh}=await WebAssembly.instantiate(binary,{});assert.throws(()=>test(fresh.exports),WebAssembly.RuntimeError);}
writeFileSync(join(root,'acceptance.json'),JSON.stringify({status:'passed',sfc32PerTarget:seeds.length*count,seeds,stepsPerSeed:count,hostBoundaryChecks:19,invalidHandleAndTypeChecks:7},null,2));
console.log('Rust/Wasm array-state sfc32:',seeds.length*count,'per target; Wasm aliases, classes, UTF-16, release and invalid handles passed');
