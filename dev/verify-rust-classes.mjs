import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync,copyFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {resolve,join} from 'node:path';
import {ConvertClass,RustRuntimeSource} from 'gulp-mu-js2xxl';
import {collectionClass} from '../test/fixtures/collection-reference-cases.mjs';
import {composition,classOptions} from '../test/fixtures/rust-class-cases.mjs';
const root=resolve('build/rust-classes');mkdirSync(root,{recursive:true});
copyFileSync(RustRuntimeSource,join(root,'runtime.rs'));
const checks=`
let temporary=mu_Holder_new_value(vec![mu_js::sequence("int[]",vec![mu_js::number(0.0)])]);
let weak=if let mu_js::Value::Object(o)=&temporary {std::rc::Rc::downgrade(o)}else{panic!("Object")};
let detached=temporary.get(&key("Change"));drop(temporary);
assert!(weak.upgrade().is_some());detached.call(vec![]);drop(detached);
assert!(weak.upgrade().is_none(),"Own bound methods must not leak the receiver");
let input=mu_js::sequence("int[]",vec![mu_js::number(0.0)]);
let holder=mu_Holder_new_value(vec![input.clone()]);
holder.get(&key("Change")).call(vec![]);
assert_eq!(input.get(&mu_js::number(0.0)).number(),7.0);
let x=mu_OxydObject_new_value(vec![mu_js::number(0.0)]);
let statics=mu_OxydObject_statics();
assert!(statics.get(&key("Concrete_StaticOnIntoLifeMeth")).call(vec![x.clone()]).boolean());
assert_eq!(x.get(&key("value")).number(),6.0);
assert_eq!(x.get(&key("OnCommand")).call(vec![]).number(),13.0);
assert!(statics.get(&key("Concrete_StaticOnIntoMorphMeth")).call(vec![x.clone(),mu_js::number(4.0)]).boolean());
assert_eq!(x.get(&key("modelId")).number(),4.0);
let y=mu_OxydObject_new_value(vec![mu_js::number(0.0)]);
y.get(&key("Base_Change")).call(vec![mu_js::number(9.0)]);
assert_eq!(x.get(&key("value")).number(),6.0);
let callback=x.get(&key("Base_OnCommand")); drop(x);
assert_eq!(callback.call(vec![]).number(),13.0);
`;
// Run the actual µVary artifact in JavaScript as the behavioral oracle.
const factory=(await import('data:text/javascript,'+encodeURIComponent(composition.annotatedSource))).default;
const Class=factory(),x=new Class(0),y=new Class(0);
assert.equal(Class.Concrete_StaticOnIntoLifeMeth(x),true);assert.equal(x.value,6);assert.equal(x.OnCommand(),13);
assert.equal(Class.Concrete_StaticOnIntoMorphMeth(x,4),true);assert.equal(x.modelId,4);
y.Base_Change(9);assert.equal(x.value,6);
for(const target of ['rust','wasm']){
 const driver=`fn key(s:&str)->mu_js::Value {mu_js::text(&s.encode_utf16().collect::<Vec<_>>())}
 #[unsafe(no_mangle)] pub extern "C" fn check_classes()->i32 {${checks} 1}
 ${target==='rust'?'fn main(){assert_eq!(check_classes(),1);}':''}`;
 const keywordClasses=['match','Self'].map(className=>ConvertClass({annotatedSource:'export default function(){function '+className+'(){}return '+className+';}',metadata:{className,types:{}}},{target})).join('\n');
 writeFileSync(join(root,target+'.rs'),'include!("runtime.rs");\n'+ConvertClass(collectionClass,{target})+'\n'+ConvertClass(composition,{...classOptions,target})+'\n'+keywordClasses+'\n'+driver);
 try{execFileSync('rustc',['--edition=2024','-Dwarnings','-C','opt-level=2',target+'.rs','-o',target==='rust'?'native.exe':'module.wasm',...(target==='wasm'?['--target','wasm32-unknown-unknown','--crate-type','cdylib']:[])],{cwd:root,windowsHide:true,timeout:120000,stdio:'pipe'});}catch(e){writeFileSync(join(root,target+'-build.log'),String(e.stderr));throw e;}
}
execFileSync(join(root,'native.exe'),[],{cwd:root});
const {instance}=await WebAssembly.instantiate(readFileSync(join(root,'module.wasm')),{});
assert.equal(instance.exports.check_classes(),1);
writeFileSync(join(root,'acceptance.json'),JSON.stringify({status:'passed',targets:['rust','wasm'],checks:8},null,2));
console.log('Rust/Wasm classes, diamond composition, defaults, dispatch and callbacks passed');
