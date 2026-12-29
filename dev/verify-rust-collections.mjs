import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync,copyFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {resolve,join} from 'node:path';
import {ConvertMethodSource,RustRuntimeSource} from 'gulp-mu-js2xxl';
import {collectionCases,RunCollectionCase} from '../test/fixtures/collection-reference-cases.mjs';
const root=resolve('build/rust-collections');mkdirSync(root,{recursive:true});
copyFileSync(RustRuntimeSource,join(root,'runtime.rs'));
const expected=collectionCases.map(c=>RunCollectionCase(c));
for(const target of ['rust','wasm']){
 const modules=collectionCases.map((c,i)=>`pub mod case_${i} { use crate::mu_js;\n`+Object.entries(c.methods).map(([name,source])=>ConvertMethodSource(name,source,{target,rustCompatibility:true})).join('\n')+'\n}').join('\n');
 const driver=target==='rust'?'fn main(){'+collectionCases.map((_,i)=>`println!("{}",case_${i}::mu_Run());`).join('\n')+'}':'';
 // Each test lives in a separate module but needs a unique Wasm export name.
 const source='include!("runtime.rs");\n'+modules.replace(/export_name = "mu_(\w+)"/g,(m,n,at,s)=>{const index=s.slice(0,at).match(/mod case_(\d+)/g).at(-1).match(/\d+/)[0];return `export_name = "case_${index}_${n}"`;})+'\n'+driver;
 writeFileSync(join(root,target+'.rs'),source);
 const args=['--edition=2024','-Dwarnings','-C','opt-level=2',target+'.rs','-o',target==='rust'?'native.exe':'module.wasm',...(target==='wasm'?['--target','wasm32-unknown-unknown','--crate-type','cdylib']:[])];
 try{writeFileSync(join(root,target+'-build.log'),execFileSync('rustc',args,{cwd:root,windowsHide:true,encoding:'utf8',timeout:120000}));}catch(e){writeFileSync(join(root,target+'-build.log'),String(e.stderr));throw e;}
}
const actual=execFileSync(join(root,'native.exe'),[],{cwd:root,encoding:'utf8'}).trim().split(/\r?\n/).map(Number);assert.deepEqual(actual,expected);
const {instance}=await WebAssembly.instantiate(readFileSync(join(root,'module.wasm')),{});
collectionCases.forEach((c,i)=>assert.equal(instance.exports['case_'+i+'_Run'](),expected[i],c.name));
writeFileSync(join(root,'acceptance.json'),JSON.stringify({cases:collectionCases.length,status:'passed',targets:['rust','wasm']},null,2));
console.log('Rust/Wasm collection cases:',collectionCases.length,'passed');
