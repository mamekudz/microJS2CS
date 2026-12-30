import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync,copyFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {resolve,join} from 'node:path';
import {ConvertMethodSource,RustRuntimeSource} from 'gulp-mu-js2xxl';
import {dataCases as cases,dataFailures as failures} from '../test/fixtures/rust-data-cases.mjs';
const root=resolve('build/rust-data');mkdirSync(root,{recursive:true});copyFileSync(RustRuntimeSource,join(root,'runtime.rs'));
for(const target of ['rust','wasm']){
 const options={target,rustCompatibility:true,rustClosures:true,rustDynamicValues:true};
 let code='';for(const c of cases){try{code+=ConvertMethodSource(c.name,c.source,options)+'\n';}catch(e){console.error(c.name);throw e;}}
 code+=Object.entries(failures).map(([name,body])=>ConvertMethodSource(name,'function(){'+body+'}',options)).join('\n');
 const native=target==='rust'?'fn main(){use std::io::Write;let mut f=std::fs::File::create("native.bin").unwrap();'+cases.map(c=>'{let value=mu_js::json_stringify(mu_'+c.name+'()).unwrap();let mu_js::Value::Text(s)=value else{panic!("text")};f.write_all(&(s.len() as u32).to_le_bytes()).unwrap();for unit in s.iter(){f.write_all(&unit.to_le_bytes()).unwrap();}}').join('')+'std::panic::set_hook(Box::new(|_|{}));'+Object.keys(failures).map(n=>'assert!(std::panic::catch_unwind(mu_'+n+').is_err());').join('')+'}':'#[unsafe(no_mangle)] pub extern "C" fn encode(id:u32)->u32{mu_js::retain(mu_js::json_stringify(mu_js::handle(id)).unwrap())}';
 writeFileSync(join(root,target+'.rs'),'include!("runtime.rs");\n'+code+native);
 try{execFileSync('rustc',['--edition=2024','-Dwarnings','-C','opt-level=2',target+'.rs','-o',target==='rust'?'native.exe':'module.wasm',...(target==='wasm'?['--target','wasm32-unknown-unknown','--crate-type','cdylib']:[])],{cwd:root,windowsHide:true,stdio:'pipe'});}catch(e){writeFileSync(join(root,'build.log'),String(e.stderr));throw e;}
}
execFileSync(join(root,'native.exe'),[],{cwd:root,windowsHide:true});
const bytes=readFileSync(join(root,'native.bin')),binary=readFileSync(join(root,'module.wasm')),{instance}=await WebAssembly.instantiate(binary,{});let offset=0;
for(const c of cases){const len=bytes.readUInt32LE(offset);offset+=4;assert.equal(bytes.subarray(offset,offset+len*2).toString('utf16le'),c.expected,c.name+' native');offset+=len*2;const id=instance.exports['mu_'+c.name](),encoded=instance.exports.encode(id);let actual='';for(let i=0;i<instance.exports.mu_value_length(encoded);i++)actual+=String.fromCharCode(instance.exports.mu_text_unit(encoded,i));assert.equal(actual,c.expected,c.name+' WASM');instance.exports.mu_handle_release(encoded);instance.exports.mu_handle_release(id);instance.exports.mu_collect_cycles();}
for(const name of Object.keys(failures)){const {instance:fresh}=await WebAssembly.instantiate(binary,{});assert.throws(()=>fresh.exports['mu_'+name](),WebAssembly.RuntimeError);}
// Host JSON errors return zero and leave the instance usable.
const api=instance.exports;
const input=api.mu_text_new();for(const unit of [91,49,44,93])api.mu_text_append(input,unit);
assert.equal(api.mu_json_parse(input),0);const error=api.mu_json_error();assert.ok(api.mu_value_length(error)>0);api.mu_handle_release(error);api.mu_handle_release(input);
const good=api.mu_text_new();for(const c of '{"x":1}')api.mu_text_append(good,c.charCodeAt(0));const parsed=api.mu_json_parse(good);assert.notEqual(parsed,0);const encoded=api.mu_json_stringify(parsed);assert.notEqual(encoded,0);const cleared=api.mu_json_error();assert.equal(api.mu_value_length(cleared),0);for(const h of [good,parsed,encoded,cleared])api.mu_handle_release(h);api.mu_collect_cycles();
assert.equal(instance.exports.mu_gc_live_nodes(),0);
const report={status:'passed',cases:cases.length,rejectedRuntime:Object.keys(failures).length};writeFileSync(join(root,'acceptance.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report));
