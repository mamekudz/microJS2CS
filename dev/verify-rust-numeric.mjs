import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync,copyFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {resolve,join} from 'node:path';
import {ConvertMethodSource,RustRuntimeSource} from 'gulp-mu-js2xxl';
import {methods,calls} from '../test/fixtures/numeric-cases.mjs';
const root=resolve('build/rust-numeric');mkdirSync(root,{recursive:true});copyFileSync(RustRuntimeSource,join(root,'runtime.rs'));
const names=Object.keys(methods),input=Buffer.alloc(calls.length*24),expected=[];
for(const [i,[name,args]] of calls.entries()){
 input.writeUInt32LE(names.indexOf(name),i*24);input.writeUInt32LE(args.length,i*24+4);
 args.forEach((v,j)=>input.writeDoubleLE(v,i*24+8+j*8));expected.push(Function('return ('+methods[name]+')')()(...args));
}
writeFileSync(join(root,'inputs.bin'),input);
const extra={Overflow:'function(/*#int*/a)/*#int*/{return a+1;}',ShiftOverflow:'function(/*#int*/a)/*#int*/{return a>>>=0;}'};
for(const target of ['rust','wasm']){
 const driver=target==='rust'?`fn main(){
 use std::io::Write;let mut output=std::fs::File::create("native.bin").unwrap();
 for data in include_bytes!("inputs.bin").chunks_exact(24){
 let id=u32::from_le_bytes(data[0..4].try_into().unwrap());let count=u32::from_le_bytes(data[4..8].try_into().unwrap());
 let args=(0..count as usize).map(|i|mu_js::number(f64::from_le_bytes(data[8+i*8..16+i*8].try_into().unwrap()))).collect();
 let value=match id {${names.map((n,i)=>i+'=>mu_'+n+'_value(mu_js::Value::Undefined,args),').join('\n')}_=>panic!("Case")};
 output.write_all(&value.number().to_le_bytes()).unwrap();
 }
 std::panic::set_hook(Box::new(|_|{}));
 assert!(std::panic::catch_unwind(||mu_Overflow(2147483647)).is_err());
 assert!(std::panic::catch_unwind(||mu_ShiftOverflow(-1)).is_err());
 for bad in [0.5,-0.5,f64::NAN,f64::INFINITY,f64::NEG_INFINITY,2147483648.0,4294967296.0]{assert!(std::panic::catch_unwind(||mu_ArrayDoubleIndex(bad)).is_err());}
}`:'';
 writeFileSync(join(root,target+'.rs'),'include!("runtime.rs");\n'+Object.entries({...methods,...extra}).map(([name,source])=>ConvertMethodSource(name,source,{target,rustCompatibility:true})).join('\n')+'\n'+driver);
 try{execFileSync('rustc',['--edition=2024','-Dwarnings','-C','opt-level=2',target+'.rs','-o',target==='rust'?'native.exe':'module.wasm',...(target==='wasm'?['--target','wasm32-unknown-unknown','--crate-type','cdylib']:[])],{cwd:root,windowsHide:true,timeout:120000,stdio:'pipe'});}catch(e){writeFileSync(join(root,target+'-build.log'),String(e.stderr));throw e;}
}
execFileSync(join(root,'native.exe'),[],{cwd:root});
const bytes=readFileSync(join(root,'native.bin')),binary=readFileSync(join(root,'module.wasm')),{instance}=await WebAssembly.instantiate(binary,{});
for(const [i,[name,args]] of calls.entries()){assert.ok(Object.is(bytes.readDoubleLE(i*8),expected[i]),name+' native '+i);assert.ok(Object.is(instance.exports['mu_'+name](...args),expected[i]),name+' wasm '+i);}
for(const [name,args] of [['Overflow',[2147483647]],['ShiftOverflow',[-1]],...[0.5,-0.5,NaN,Infinity,-Infinity,2147483648,4294967296].map(v=>['ArrayDoubleIndex',[v]])]){
 const {instance:fresh}=await WebAssembly.instantiate(binary,{});assert.throws(()=>fresh.exports['mu_'+name](...args),WebAssembly.RuntimeError);
}
writeFileSync(join(root,'acceptance.json'),JSON.stringify({status:'passed',cases:calls.length,rejectedBoundaries:9,targets:['rust','wasm']},null,2));
console.log('Rust/Wasm full numeric compatibility corpus:',calls.length,'plus 9 rejected boundaries per target');
