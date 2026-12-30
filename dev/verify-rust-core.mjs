import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync,copyFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {resolve,join} from 'node:path';
import {ConvertMethodSource,ConvertClass,RustRuntimeSource} from 'gulp-mu-js2xxl';
import {PrepareClassArtifact} from 'gulp-mu-js2xxl/class';
import {coreCases,rejectedCoreCases,RunCoreCase} from '../test/fixtures/rust-core-cases.mjs';
const root=resolve('build/rust-core');mkdirSync(root,{recursive:true});copyFileSync(RustRuntimeSource,join(root,'runtime.rs'));
for(const c of coreCases)assert.ok(Object.is(RunCoreCase(c),c.expected),c.name+' JS fixture');
const classSource='class Item {constructor(/*#double*/x){this.x=x;} Read()/*#double*/{return this.x;}}';
const classCase='function()/*#double*/{var /*#Item*/a=new Item(3);var /*#Item[]*/items=[a];var /*#Item[]*/mapped=items.map(x=>x);mapped[0].x=7;return mapped.includes(a)?a.Read():0;}';
const failures={NullPattern:'const [x]=null;return x;',WrongMap:'var /*#double[]*/a=[1];var /*#double[]*/b=a.map(x=>true);return 0;',ShrinkMap:'var /*#double[]*/a=[1,2];var /*#double[]*/b=a.map(x=>{a.pop();return x;});return 0;'};
const lifetime=`fn lifetime(){
 let item=mu_js::Value::object();let weak=if let mu_js::Value::Object(o)=&item{std::rc::Rc::downgrade(o)}else{unreachable!()};
 let items=mu_js::sequence("value[]",vec![item.clone()]);let mapped=items.map("value[]",|x,_,_|x);let copied=mu_js::sequence("value[]",vec![]);copied.push_all(mapped.spread());
 drop(item);drop(items);drop(mapped);assert!(weak.upgrade().is_some());drop(copied);assert!(weak.upgrade().is_none());
}`;
for(const target of ['rust','wasm']){
 const opts={target,rustCompatibility:true};
 for(const [source,code] of rejectedCoreCases)assert.throws(()=>ConvertMethodSource('Bad',source,opts),{code});
 const modules=coreCases.map((c,i)=>'pub mod case_'+i+' {use crate::*;\n'+Object.entries(c.methods).map(([name,source])=>ConvertMethodSource(name,source,{...opts,rustExportName:'case_'+i+'_'+name})).join('\n')+'\n}').join('\n');
 const classes=ConvertClass(PrepareClassArtifact(classSource,{types:{x:'double'}}),opts)+'\n'+ConvertMethodSource('ClassCase',classCase,{...opts,types:{x:'double'}});
 const negative=Object.entries(failures).map(([name,body])=>ConvertMethodSource(name,'function()/*#double*/{'+body+'}',opts)).join('\n');
 const driver=target==='rust'?lifetime+'\nfn main(){lifetime();assert_eq!(mu_ClassCase(),7.0);std::panic::set_hook(Box::new(|_|{}));'+Object.keys(failures).map(n=>'assert!(std::panic::catch_unwind(mu_'+n+').is_err());').join('\n')+'use std::io::Write;let mut f=std::fs::File::create("native.bin").unwrap();'+coreCases.map((_,i)=>'f.write_all(&case_'+i+'::mu_case_'+i+'_Run().to_le_bytes()).unwrap();').join('\n')+'}':'';
 writeFileSync(join(root,target+'.rs'),'include!("runtime.rs");\n'+modules+'\n'+classes+'\n'+negative+'\n'+driver);
 try{execFileSync('rustc',['--edition=2024','-Dwarnings','-C','opt-level=2',target+'.rs','-o',target==='rust'?'native.exe':'module.wasm',...(target==='wasm'?['--target','wasm32-unknown-unknown','--crate-type','cdylib']:[])],{cwd:root,windowsHide:true,stdio:'pipe',timeout:180000});}catch(e){writeFileSync(join(root,target+'-build.log'),String(e.stderr));throw e;}
}
execFileSync(join(root,'native.exe'),[],{cwd:root,windowsHide:true});
const bytes=readFileSync(join(root,'native.bin')),binary=readFileSync(join(root,'module.wasm')),{instance}=await WebAssembly.instantiate(binary,{});
for(const [i,c] of coreCases.entries()){
 assert.ok(Object.is(bytes.readDoubleLE(i*8),c.expected),c.name+' native');assert.ok(Object.is(instance.exports['mu_case_'+i+'_Run'](),c.expected),c.name+' wasm');
}
assert.equal(instance.exports.mu_ClassCase(),7);
for(let i=0;i<1000;i++)assert.equal(instance.exports.mu_ClassCase(),7);
for(const name of Object.keys(failures)){const {instance:fresh}=await WebAssembly.instantiate(binary,{});assert.throws(()=>fresh.exports['mu_'+name](),WebAssembly.RuntimeError);}
const report={status:'passed',cases:coreCases.length,classCases:1,rejectedSyntax:rejectedCoreCases.length,rejectedRuntime:Object.keys(failures).length,lifetime:'native weak ownership and 1000 Wasm class/map repetitions',targets:['native Rust','WebAssembly'],rust:execFileSync('rustc',['--version'],{windowsHide:true,encoding:'utf8'}).trim()};writeFileSync(join(root,'acceptance.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report));
