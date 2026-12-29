import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync,copyFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {resolve,join} from 'node:path';
import {ConvertMethodSource,RustRuntimeSource} from 'gulp-mu-js2xxl';
import {compatibilityCases} from '../test/fixtures/rust-compat-cases.mjs';
import {RunCollectionCase} from '../test/fixtures/collection-reference-cases.mjs';
const root=resolve('build/rust-compat');mkdirSync(root,{recursive:true});copyFileSync(RustRuntimeSource,join(root,'runtime.rs'));
for(const c of compatibilityCases)assert.ok(Object.is(RunCollectionCase(c),c.expected),c.name+' JavaScript oracle');
for(const target of ['rust','wasm']){
 const modules=compatibilityCases.map((c,i)=>`pub mod case_${i} {use crate::mu_js;\n`+Object.entries(c.methods).map(([name,source])=>ConvertMethodSource(name,source,{target,rustCompatibility:true,rustExportName:'case_'+i+'_'+name})).join('\n')+'\n}').join('\n');
 const driver=target==='rust'?'fn main(){use std::io::Write;let mut f=std::fs::File::create("native.bin").unwrap();'+compatibilityCases.map((_,i)=>`f.write_all(&case_${i}::mu_case_${i}_Run().to_le_bytes()).unwrap();`).join('\n')+'}':'';
 writeFileSync(join(root,target+'.rs'),'include!("runtime.rs");\n'+modules+'\n'+driver);
 try{execFileSync('rustc',['--edition=2024','-Dwarnings','-C','opt-level=2',target+'.rs','-o',target==='rust'?'native.exe':'module.wasm',...(target==='wasm'?['--target','wasm32-unknown-unknown','--crate-type','cdylib']:[])],{cwd:root,windowsHide:true,timeout:120000,stdio:'pipe'});}catch(e){writeFileSync(join(root,target+'-build.log'),String(e.stderr));throw e;}
}
execFileSync(join(root,'native.exe'),[],{cwd:root});
const bytes=readFileSync(join(root,'native.bin')),{instance}=await WebAssembly.instantiate(readFileSync(join(root,'module.wasm')),{});
for(const [i,c] of compatibilityCases.entries()){assert.ok(Object.is(bytes.readDoubleLE(i*8),c.expected),c.name+' native');assert.ok(Object.is(instance.exports['mu_case_'+i+'_Run'](),c.expected),c.name+' wasm');}
writeFileSync(join(root,'acceptance.json'),JSON.stringify({status:'passed',cases:compatibilityCases.length,targets:['rust','wasm']},null,2));
console.log('Rust/Wasm compatibility cases:',compatibilityCases.length,'passed');
