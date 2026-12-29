import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync,copyFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {resolve,join} from 'node:path';
import {ConvertMethodSource,ConvertClass,RustRuntimeSource} from 'gulp-mu-js2xxl';
import {PrepareClassArtifact} from 'gulp-mu-js2xxl/class';
import {languageCases,classCases,counterSource,counterTypes,stoneSource,stoneTypes,models,RunLanguageCase,RunClassCase} from '../test/fixtures/rust-language-cases.mjs';

const root=resolve('build/rust-language');mkdirSync(root,{recursive:true});copyFileSync(RustRuntimeSource,join(root,'runtime.rs'));
for(const c of languageCases)assert.ok(Object.is(RunLanguageCase(c),c.expected),c.name+' JS');
for(const c of classCases)assert.ok(Object.is(RunClassCase(c),c.expected),c.name+' JS');
const all=[...languageCases,...classCases.map(c=>({...c,source:'function()/*#double*/{'+c.body+'}'}))];
const powerValues=[NaN,-Infinity,Infinity,-0,0,-1,1,-2,2,-4,4,0.5,-0.5,Number.MAX_VALUE,Number.MIN_VALUE,9007199254740991,9007199254740992];
const exponents=[NaN,-Infinity,Infinity,-0,0,-1,1,-2,2,-3,3,0.5,1.5,-0.5,9007199254740991,9007199254740992];
const powers=powerValues.flatMap(x=>exponents.map(y=>[x,y]));
const failures={
    NonCallable:'var /*#value*/f=3;return f?.(1);',
    BrokenChain:'var /*#Dictionary<string,value>*/a={b:null};return a?.b.c??9;',
    NullAssign:'var /*#Dictionary<string,double>*/a=null;Object.assign(a,{x:1});return 0;',
    WrongAssignField:'var /*#Counter*/c=new Counter();Object.assign(c,{active:3});return 0;',
    UnknownAssignField:'var /*#Counter*/c=new Counter();Object.assign(c,{unknown:3});return 0;',
    ReadonlyAssignField:'var /*#Counter*/c=new Counter();Object.assign(c,{active:true});return 0;',
    WrongOptionalKey:'var /*#Dictionary<string,double>*/a={};return a?.[1]??9;'
};
const input=Buffer.alloc(powers.length*16);powers.forEach(([x,y],i)=>{input.writeDoubleLE(x,i*16);input.writeDoubleLE(y,i*16+8);});writeFileSync(join(root,'power.bin'),input);
const lifetime=`
fn lifetime(){
 let counter=mu_Counter_new(2.0,3.0);let weak=if let mu_js::Value::Object(o)=&counter{std::rc::Rc::downgrade(o)}else{unreachable!()};
 assert_eq!(mu_Counter_Predicate(counter.clone()),1.0);let selected=mu_Counter_Select(counter.clone());drop(counter);
 assert!(weak.upgrade().is_some());drop(selected);assert!(weak.upgrade().is_none());
 let item=mu_js::Value::object();let weak=if let mu_js::Value::Object(o)=&item{std::rc::Rc::downgrade(o)}else{unreachable!()};
 let array=mu_js::sequence("value[]",vec![item.clone()]);
 let selected=array.select(false,|v,_,_|mu_js::Value::Bool(v.same(&item)));
 drop(array);drop(item);assert!(weak.upgrade().is_some());drop(selected);assert!(weak.upgrade().is_none());
 let captured=mu_js::Value::object();let weak=if let mu_js::Value::Object(o)=&captured{std::rc::Rc::downgrade(o)}else{unreachable!()};
 mu_js::sequence("int[]",vec![mu_js::number(1.0)]).select(true,|_,_,_|mu_js::Value::Bool(captured.boolean()));
 drop(captured);assert!(weak.upgrade().is_none());
}
`;
for(const target of ['rust','wasm']){
    const options={target,rustCompatibility:true,rustGlobals:{MODELS:'mu_models()'}};
    const classes=ConvertClass(PrepareClassArtifact(counterSource,{types:counterTypes,fields:['active']}),options)+'\n'+
        ConvertClass(PrepareClassArtifact(stoneSource,{types:stoneTypes}),options)+'\n'+
        ConvertMethodSource('Models','function()/*#Dictionary<string,Dictionary<string,value>>*/{return '+JSON.stringify(models)+';}',{...options,rustInternal:true})+'\n'+
        'thread_local!{static MODELS:mu_js::Value=mu_Models_value(mu_js::Value::Undefined,vec![]);} fn mu_models()->mu_js::Value{MODELS.with(Clone::clone)}';
    const modules=all.map((c,i)=>{
        return 'pub mod case_'+i+' {#[allow(unused_imports)] use crate::*;\n'+ConvertMethodSource('Run',c.source,{...options,...c.options,rustExportName:'case_'+i})+'\n}';
    }).join('\n');
    const power=ConvertMethodSource('Power','function(/*#double*/x,/*#double*/y)/*#double*/{return x**y;}',{target,rustCompatibility:true})+'\n'+ConvertMethodSource('MathPower','function(/*#double*/x,/*#double*/y)/*#double*/{return Math.pow(x,y);}',{target,rustCompatibility:true});
    const negative=Object.entries(failures).map(([name,body])=>ConvertMethodSource(name,'function()/*#double*/{'+body+'}',{...options,rustClassFields:{Counter:name==='ReadonlyAssignField'?{active:'const bool'}:counterTypes}})).join('\n');
    const driver=target==='rust'?lifetime+'\nfn main(){use std::io::Write;lifetime();std::panic::set_hook(Box::new(|_|{}));'+Object.keys(failures).map(n=>'assert!(std::panic::catch_unwind(mu_'+n+').is_err());').join('\n')+'let mut f=std::fs::File::create("native.bin").unwrap();'+all.map((_,i)=>`f.write_all(&case_${i}::mu_case_${i}().to_le_bytes()).unwrap();`).join('\n')+'for v in include_bytes!("power.bin").chunks_exact(16){let x=f64::from_le_bytes(v[..8].try_into().unwrap());let y=f64::from_le_bytes(v[8..].try_into().unwrap());f.write_all(&mu_Power(x,y).to_le_bytes()).unwrap();f.write_all(&mu_MathPower(x,y).to_le_bytes()).unwrap();}}':'';
    writeFileSync(join(root,target+'.rs'),'include!("runtime.rs");\n'+classes+'\n'+modules+'\n'+power+'\n'+negative+'\n'+driver);
    try{execFileSync('rustc',['--edition=2024','-Dwarnings','-C','opt-level=2',target+'.rs','-o',target==='rust'?'native.exe':'module.wasm',...(target==='wasm'?['--target','wasm32-unknown-unknown','--crate-type','cdylib']:[])],{cwd:root,windowsHide:true,timeout:180000,stdio:'pipe'});}catch(e){writeFileSync(join(root,target+'-build.log'),String(e.stderr));throw e;}
}
execFileSync(join(root,'native.exe'),[],{cwd:root});
const bytes=readFileSync(join(root,'native.bin')),binary=readFileSync(join(root,'module.wasm')),{instance}=await WebAssembly.instantiate(binary,{});
all.forEach((c,i)=>{assert.ok(Object.is(bytes.readDoubleLE(i*8),c.expected),c.name+' native');assert.ok(Object.is(instance.exports['mu_case_'+i](),c.expected),c.name+' wasm');});
let approximate=0;
function CheckPower(actual,expected,label){
    if(Object.is(actual,expected))return;
    // ECMA-262 permits implementation-approximated finite nonzero results.
    assert.ok(Number.isFinite(expected)&&expected!==0&&Number.isFinite(actual)&&actual!==0&&Math.sign(actual)===Math.sign(expected),label+' exceptional value');
    assert.ok(Math.abs((actual-expected)/expected)<=4*Number.EPSILON,label+' finite approximation');approximate++;
}
powers.forEach(([x,y],i)=>{const expected=x**y;for(const [j,name] of ['Power','MathPower'].entries()){
    CheckPower(bytes.readDoubleLE(all.length*8+i*16+j*8),expected,name+' native '+x+' '+y);
    CheckPower(instance.exports['mu_'+name](x,y),expected,name+' wasm '+x+' '+y);
}});
// Repeated class/predicate creation exercises release of all transient objects.
for(let i=0;i<1000;i++)assert.equal(instance.exports['mu_case_'+(all.length-1)](),110);
for(const name of Object.keys(failures)){const {instance:fresh}=await WebAssembly.instantiate(binary,{});assert.throws(()=>fresh.exports['mu_'+name](),WebAssembly.RuntimeError);}
const report={status:'passed',cases:all.length,powerPairs:powers.length,powerOperationsPerTarget:powers.length*2,finiteApproximationComparisons:approximate,rejectedBoundaries:Object.keys(failures).length,targets:['native Rust','WebAssembly'],lifetime:'native weak ownership and 1000 Wasm repetitions',node:process.version,rust:execFileSync('rustc',['--version'],{encoding:'utf8',windowsHide:true}).trim()};
writeFileSync(join(root,'acceptance.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report));
