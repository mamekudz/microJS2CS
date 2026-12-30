import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync,copyFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {resolve,join} from 'node:path';
import {ConvertMethodSource,ConvertClass,RustRuntimeSource} from 'gulp-mu-js2xxl';
import {PrepareClassArtifact} from 'gulp-mu-js2xxl/class';
const root=resolve('build/rust-cycles');mkdirSync(root,{recursive:true});copyFileSync(RustRuntimeSource,join(root,'runtime.rs'));
const cases=[
 ['Self','const /*#Dictionary<string,value>*/o={};o.self=o;return o;'],
 ['Mutual','const /*#Dictionary<string,value>*/o={};const /*#Dictionary<string,value>*/p={};o.peer=p;p.peer=o;return o;'],
 ['Closure','const /*#Dictionary<string,value>*/o={};o.f=()=>o;return o;'],
 ['Cell','let /*#value*/f=null;f=()=>f;return f;'],
 ['Dynamic','const /*#Dictionary<string,value>*/o={};o.f=function(){return o;};return o;'],
 ['Array','const /*#value[]*/a=[];a.push(a);return a;'],
 ['Map','const /*#value*/m=new Map();m.set(m,m);return m;'],
 ['Set','const /*#value*/m=new Set();m.add(m);return m;'],
 ['Descriptor','const /*#Dictionary<string,value>*/o={};Object.defineProperty(o,"self",{value:o});return o;'],
 ['Iterator','const /*#value*/m=new Map();m.set(1,m.values());return m;'],
 ['NativeWrapper','const /*#value*/m=new Map();m.set(1,m.get);return m;'],
 ['CallWrapper','const /*#Dictionary<string,value>*/o={};const f=()=>o;o.f=f.call;return o;'],
 ['NextWrapper','const /*#value*/m=new Map();m.set(1,m.values().next);return m;'],
 ['ReachableTail','const /*#Dictionary<string,value>*/o={};const /*#Dictionary<string,value>*/p={};o.self=o;o.tail=p;return o;']
];
const checks=cases.map(([name])=>`{let root=mu_${name}_value(mu_js::Value::Undefined,vec![]);let before=mu_js::gc_live_nodes();assert!(before>base);assert_eq!(mu_js::collect_cycles(),0);let id=mu_js::retain(root.clone());drop(root);assert_eq!(mu_js::collect_cycles(),0);let alias=mu_js::handle(id);mu_js::release(id);assert_eq!(mu_js::collect_cycles(),0);drop(alias);assert!(mu_js::collect_cycles()>0);assert_eq!(mu_js::gc_live_nodes(),base);}`).join('');
const runtimeChecks=`
struct Reenter;impl Drop for Reenter{fn drop(&mut self){assert_eq!(mu_js::collect_cycles(),0);}}
fn key()->mu_js::Value{mu_js::text(&[120])}
#[unsafe(no_mangle)] pub extern "C" fn check_cycles()->u32{
 mu_js::collect_cycles();let base=mu_js::gc_live_nodes();${checks}
 {let state=mu_CycleState_new_value(vec![]);assert_eq!(state.get(&mu_js::text(&[102])).call(vec![]).same(&state),true);assert_eq!(mu_js::collect_cycles(),0);drop(state);assert!(mu_js::collect_cycles()>0);assert_eq!(mu_js::gc_live_nodes(),base);}
 {let o=mu_js::Value::object();o.set(key(),o.clone());let probe=Reenter;o.set(mu_js::text(&[102]),mu_js::Value::function(move |_|{let _keep=&probe;mu_js::Value::Undefined}));drop(o);assert!(mu_js::collect_cycles()>0);assert_eq!(mu_js::gc_live_nodes(),base);}
 // A host borrow defers the complete collection, even for an unrelated cycle.
 {let o=mu_js::Value::object();o.set(key(),o.clone());let other=mu_js::Value::object();other.set(key(),other.clone());drop(other);
 if let mu_js::Value::Object(node)=&o{let borrow=node.borrow();assert_eq!(mu_js::collect_cycles(),0);drop(borrow);assert!(mu_js::collect_cycles()>0);}
 drop(o);assert!(mu_js::collect_cycles()>0);assert_eq!(mu_js::gc_live_nodes(),base);}
 // Bound methods keep their receiver reachable; weak own methods do not.
 {let o=mu_js::Value::object();o.set(key(),o.clone());let f=mu_js::Value::bound(&o,|owner,_|owner);drop(o);assert_eq!(mu_js::collect_cycles(),0);assert!(f.call(vec![]).same(&f.call(vec![])));drop(f);assert!(mu_js::collect_cycles()>0);}
 // Collection during a call preserves the cloned environment and live receiver.
 {let o=mu_js::Value::object();o.set(key(),o.clone());let f=mu_js::managed_function(vec![],o,false,vec![],|_,receiver,_|{assert_eq!(mu_js::collect_cycles(),0);receiver});let value=f.call(vec![]);drop(f);assert_eq!(mu_js::collect_cycles(),0);drop(value);assert!(mu_js::collect_cycles()>0);}
 // Opaque host callbacks are conservative: release their external owner first.
 {let o=mu_js::Value::object();o.set(key(),o.clone());let f=mu_js::Value::function(move |_|o.clone());assert_eq!(mu_js::collect_cycles(),0);drop(f);assert!(mu_js::collect_cycles()>0);}
 // WeakMap values are conditional on live keys (ephemerons), including back-references.
 {let map=mu_js::weak_map();let k=mu_js::Value::object();let v=mu_js::Value::object();v.set(key(),k.clone());map.weak_operation("set",k.clone(),v.clone());drop(v);assert_eq!(mu_js::collect_cycles(),0);assert!(map.weak_operation("get",k.clone(),mu_js::Value::Undefined).get(&key()).same(&k));drop(k);assert!(mu_js::collect_cycles()>0);assert_eq!(mu_js::gc_live_nodes(),base+1);drop(map);}
 // A live value keeps its key reachable; releasing it permits collection.
 {let map=mu_js::weak_map();let k=mu_js::Value::object();let v=mu_js::Value::object();v.set(key(),k.clone());map.weak_operation("set",k,v.clone());assert_eq!(mu_js::collect_cycles(),0);assert!(map.weak_operation("has",v.get(&key()),mu_js::Value::Undefined).boolean());drop(v);assert!(mu_js::collect_cycles()>0);drop(map);}
 // Reverse insertion order forces more than one ephemeron propagation pass.
 {let map=mu_js::weak_map();let a=mu_js::Value::object();let b=mu_js::Value::object();let c=mu_js::Value::object();c.set(key(),c.clone());map.weak_operation("set",b.clone(),c);map.weak_operation("set",a.clone(),b);assert_eq!(mu_js::collect_cycles(),0);let b=map.weak_operation("get",a.clone(),mu_js::Value::Undefined);assert!(map.weak_operation("get",b.clone(),mu_js::Value::Undefined).get(&key()).same(&map.weak_operation("get",b,mu_js::Value::Undefined)));drop(a);assert!(mu_js::collect_cycles()>0);drop(map);}
 // A borrowed WeakMap defers the complete pass.
 {let map=mu_js::weak_map();let k=mu_js::Value::object();k.set(key(),k.clone());map.weak_operation("set",k.clone(),k.clone());drop(k);if let mu_js::Value::WeakMap(node)=&map{let borrow=node.borrow();assert_eq!(mu_js::collect_cycles(),0);drop(borrow);assert!(mu_js::collect_cycles()>0);}drop(map);}
 assert_eq!(mu_js::gc_live_nodes(),base);${cases.length}
}
`;
for(const target of ['rust','wasm']){
 const classCode=ConvertClass(PrepareClassArtifact('class CycleState {constructor(){this.peer=this;this.f=()=>this;} get self(){return this;}}',{types:{peer:'value',f:'value'}}),{target,rustCompatibility:true,rustClosures:true});
 const code=classCode+cases.map(([name,body])=>ConvertMethodSource(name,'function()/*#value*/{'+body+'}',{target,rustCompatibility:true,rustClosures:true})).join('\n');
 writeFileSync(join(root,target+'.rs'),'include!("runtime.rs");\n'+code+'\n'+runtimeChecks+(target==='rust'?'fn main(){for _ in 0..1000{assert_eq!(check_cycles(),'+cases.length+');}}':''));
 execFileSync('rustc',['--edition=2024','-Dwarnings','-C','opt-level=2',target+'.rs','-o',target==='rust'?'native.exe':'module.wasm',...(target==='wasm'?['--target','wasm32-unknown-unknown','--crate-type','cdylib']:[])],{cwd:root,windowsHide:true,stdio:'pipe'});
}
execFileSync(join(root,'native.exe'),[],{cwd:root,windowsHide:true});
const {instance}=await WebAssembly.instantiate(readFileSync(join(root,'module.wasm')),{});
for(let i=0;i<1000;i++)assert.equal(instance.exports.check_cycles(),cases.length);
assert.equal(instance.exports.mu_gc_live_nodes(),0);assert.equal(instance.exports.mu_collect_cycles(),0);
const report={status:'passed',scenarios:cases.length,weakMapScenarios:4,repetitionsPerTarget:1000,liveNodesAfterTeardown:0};
writeFileSync(join(root,'acceptance.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report));

