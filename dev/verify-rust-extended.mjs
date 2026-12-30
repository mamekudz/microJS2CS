import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync,copyFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {resolve,join} from 'node:path';
import {ConvertMethodSource,ConvertClass,RustRuntimeSource} from 'gulp-mu-js2xxl';
import {PrepareClassArtifact} from 'gulp-mu-js2xxl/class';
import {collectionCases as cases,collectionFailures as failures,extendedClassSource,extendedBaseSource} from '../test/fixtures/rust-extended-cases.mjs';
const root=resolve('build/rust-extended');mkdirSync(root,{recursive:true});copyFileSync(RustRuntimeSource,join(root,'runtime.rs'));
for(const target of ['rust','wasm']){
 const options={target,rustCompatibility:true,rustClosures:true};
 const classes=ConvertClass(PrepareClassArtifact(extendedClassSource,{types:{n:'double',x:'double'},bases:{Parent:extendedBaseSource}}),options)+'\n'+ConvertMethodSource('InheritanceGetter','function()/*#double*/{const /*#Child*/c=new Child(3);return c.Read()+c.code;}',options)+'\n'+ConvertMethodSource('InstanceIdentity','function()/*#double*/{const /*#Child*/c=new Child(3);return (c instanceof Child?1:0)+(c instanceof Parent?10:0)+(null instanceof Child?100:0);}',{...options,rustInstanceTypes:['Child','Parent']});
 const lifetime='#[unsafe(no_mangle)] pub extern "C" fn check_lifetime()->f64{let owner=mu_Child_new_value(vec![mu_js::number(3.0)]);let weak=if let mu_js::Value::Object(o)=&owner{std::rc::Rc::downgrade(o)}else{unreachable!()};let handler=mu_Child_Handler_value(owner.clone(),vec![]);drop(owner);assert!(weak.upgrade().is_some());assert_eq!(handler.call(vec![]).number(),5.0);drop(handler);assert!(weak.upgrade().is_none());1.0}';
 const code=classes+'\n'+lifetime+'\n'+cases.map(c=>ConvertMethodSource(c.name,c.source,options)).join('\n')+'\n'+Object.entries(failures).map(([name,body])=>ConvertMethodSource(name,'function()/*#double*/{'+body+'}',options)).join('\n');
 const driver=target==='rust'?'fn main(){assert_eq!(check_lifetime(),1.0);assert_eq!(mu_InheritanceGetter(),56.0);assert_eq!(mu_InstanceIdentity(),11.0);std::panic::set_hook(Box::new(|_|{}));'+Object.keys(failures).map(n=>'assert!(std::panic::catch_unwind(mu_'+n+').is_err());').join('')+'use std::io::Write;let mut f=std::fs::File::create("native.bin").unwrap();'+cases.map(c=>'f.write_all(&mu_'+c.name+'().to_le_bytes()).unwrap();').join('')+'}':'';
 writeFileSync(join(root,target+'.rs'),'include!("runtime.rs");\n'+code+'\n'+driver);
 try{execFileSync('rustc',['--edition=2024','-Dwarnings','-C','opt-level=2',target+'.rs','-o',target==='rust'?'native.exe':'module.wasm',...(target==='wasm'?['--target','wasm32-unknown-unknown','--crate-type','cdylib']:[])],{cwd:root,windowsHide:true,stdio:'pipe',timeout:180000});}catch(e){writeFileSync(join(root,target+'-build.log'),String(e.stderr));throw e;}
}
execFileSync(join(root,'native.exe'),[],{cwd:root,windowsHide:true});
const bytes=readFileSync(join(root,'native.bin')),binary=readFileSync(join(root,'module.wasm')),{instance}=await WebAssembly.instantiate(binary,{});
assert.equal(instance.exports.mu_InheritanceGetter(),56);assert.equal(instance.exports.mu_InstanceIdentity(),11);for(let i=0;i<1000;i++)assert.equal(instance.exports.check_lifetime(),1);
for(const [i,c] of cases.entries()){assert.ok(Object.is(bytes.readDoubleLE(i*8),c.expected),c.name+' Rust');assert.ok(Object.is(instance.exports['mu_'+c.name](),c.expected),c.name+' WASM');}
for(const name of Object.keys(failures)){const {instance:fresh}=await WebAssembly.instantiate(binary,{});assert.throws(()=>fresh.exports['mu_'+name](),WebAssembly.RuntimeError);}
const report={status:'passed',cases:cases.length,rejectedRuntime:Object.keys(failures).length,classCases:1,closureLifetimeRepetitions:1000};writeFileSync(join(root,'acceptance.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report));
