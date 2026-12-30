import {coreCases,RunCoreCase,coreClassSource,coreClassCase,coreRuntimeFailures} from '../test/fixtures/core-cases.mjs';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync,copyFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {resolve,join} from 'node:path';
import {ConvertMethodSource,ConvertClass,JavaRuntimeSource,SelectSource} from 'gulp-mu-js2xxl';
import {PrepareClassArtifact} from 'gulp-mu-js2xxl/class';
import {collectionCases,collectionClass,RunCollectionCase} from '../test/fixtures/collection-reference-cases.mjs';
import {compatibilityCases} from '../test/fixtures/rust-compat-cases.mjs';
import {composition,classOptions} from '../test/fixtures/rust-class-cases.mjs';
import {languageCases,classCases,counterSource,counterTypes,stoneSource,stoneTypes,models,RunLanguageCase,RunClassCase} from '../test/fixtures/rust-language-cases.mjs';
import {methods,calls,seeds,sfc as scalarSfc} from '../test/fixtures/numeric-cases.mjs';
import {methods as arrayMethods} from '../test/fixtures/array-parameter-cases.mjs';
import {sfc} from '../test/fixtures/rust-state-cases.mjs';

const root=resolve('build/java');mkdirSync(root,{recursive:true});copyFileSync(JavaRuntimeSource,join(root,'MuJs.java'));
const home=process.env.MU_JAVA_HOME??process.env.JAVA_HOME;
const executable=name=>home?join(home,'bin',name+(process.platform==='win32'?'.exe':'')):name;
const Run=(name,args)=>{try{return execFileSync(executable(name),args,{cwd:root,windowsHide:true,encoding:'utf8',timeout:180000,stdio:'pipe'});}catch(e){writeFileSync(join(root,name+'-error.log'),String(e.stderr));throw e;}};
const options={target:'java',javaGlobals:{MODELS:'mu_models()'}};
const convert=(name,source,extra={})=>ConvertMethodSource(name,source,{...options,...extra});
const nativeSource=s=>s.replace('/*@ONLY_ANY_OF:RUST\nx = mu_js::number(x.number()+4.0);','/*@ONLY_ANY_OF:JAVA\nx = MuJs.number(x.number()+4.0);');
const cases=[...collectionCases,...compatibilityCases].map(c=>({...c,expected:RunCollectionCase(c),methods:Object.fromEntries(Object.entries(c.methods).map(([n,s])=>[n,nativeSource(s)]))}));
for(const c of coreCases){assert.ok(Object.is(RunCoreCase(c),c.expected),c.name+' JS');cases.push(c);}
for(const c of languageCases){assert.ok(Object.is(RunLanguageCase(c),c.expected),c.name+' JS');cases.push({...c,methods:{Run:c.source}});}
for(const c of classCases){assert.ok(Object.is(RunClassCase(c),c.expected),c.name+' JS');cases.push({...c,methods:{Run:'function()/*#double*/{'+c.body+'}'}});}
const javaCases=[
 {name:'SwitchLexicalDiscriminant',source:'function()/*#double*/{let /*#double*/x=2;switch(x){case 2:let /*#double*/x=9;return x;}return 0;}',expected:9},
 {name:'NativeReturn',source:'function()/*#double*/{\n/*@ONLY_ANY_OF:JAVA\nreturn MuJs.number(7);\n//@END*/\n//@ONLY_ANY_OF:JS\nreturn 7;\n//@END\n}',expected:7},
 {name:'JavaKeywords',source:'function(/*#double*/record=4)/*#double*/{let /*#double*/yield=3;return record+yield;}',expected:7}
];
for(const c of javaCases){assert.equal(Function('return ('+SelectSource(c.source,['JS']).source+')')()(),c.expected);cases.push({...c,methods:{Run:c.source}});}
const modules=cases.map((c,i)=>'static class Case_'+i+' {\n'+Object.entries(c.methods).map(([n,s])=>convert(n,s,c.name==='GlobalBound'?{javaGlobals:{TABLE:'MuJs.sequence("double[]",MuJs.number(7))'}}:{})).join('\n')+'\n}').join('\n');
const coreClass=ConvertClass(PrepareClassArtifact(coreClassSource,{types:{x:'double'}}),options)+'\n'+convert('CoreClassCase',coreClassCase,{types:{x:'double'}});
const classes=coreClass+'\n'+ConvertClass(PrepareClassArtifact(counterSource,{types:counterTypes,fields:['active']}),options)+'\n'+ConvertClass(PrepareClassArtifact(stoneSource,{types:stoneTypes}),options)+'\n'+ConvertClass(collectionClass,options)+'\n'+ConvertClass(composition,{...classOptions,...options});
const modelsSource=convert('Models','function()/*#Dictionary<string,Dictionary<string,value>>*/{return '+JSON.stringify(models)+';}')+'\nstatic class Models {static final MuJs.Value VALUE=mu_Models();} static MuJs.Value mu_models(){return Models.VALUE;}';
const abi=convert('Bool','function(/*#bool*/x)/*#bool*/{return !x;}')+'\n'+convert('UInt','function(/*#uint*/x)/*#uint*/{return x;}')+'\n'+convert('ULong','function(/*#ulong*/x)/*#ulong*/{return x;}')+'\n'+convert('Text','function(/*#string*/x)/*#string*/{return x;}')+'\n'+ConvertClass(PrepareClassArtifact('class AliasClass {constructor(/*#Real*/x){this.amount=x;} }',{types:{amount:'Real',x:'Real'}}),{target:'java',javaTypes:{Real:'double'}});
const numeric=Object.entries({...methods,Overflow:'function(/*#int*/a)/*#int*/{return a+1;}',ShiftOverflow:'function(/*#int*/a)/*#int*/{return a>>>=0;}'}).map(([n,s])=>convert(n,s)).join('\n');
const numericJs=Object.fromEntries(Object.entries(methods).map(([n,s])=>[n,Function('return ('+s+')')()]));
const failures={...coreRuntimeFailures,NonCallable:'var /*#value*/f=3;return f?.(1);',BrokenChain:'var /*#Dictionary<string,value>*/a={b:null};return a?.b.c??9;',NullAssign:'var /*#Dictionary<string,double>*/a=null;Object.assign(a,{x:1});return 0;',WrongAssignField:'var /*#Counter*/c=new Counter();Object.assign(c,{active:3});return 0;',UnknownAssignField:'var /*#Counter*/c=new Counter();Object.assign(c,{unknown:3});return 0;',ReadonlyAssignField:'var /*#Counter*/c=new Counter();Object.assign(c,{active:true});return 0;',WrongOptionalKey:'var /*#Dictionary<string,double>*/a={};return a?.[1]??9;'};
const negative=Object.entries(failures).map(([n,b])=>convert(n,'function()/*#double*/{'+b+'}',{javaClassFields:{Counter:n==='ReadonlyAssignField'?{active:'const bool'}:counterTypes}})).join('\n');
const powerValues=[NaN,-Infinity,Infinity,-0,0,-1,1,-2,2,-4,4,0.5,-0.5,Number.MAX_VALUE,Number.MIN_VALUE,9007199254740991,9007199254740992];
const exponents=[NaN,-Infinity,Infinity,-0,0,-1,1,-2,2,-3,3,0.5,1.5,-0.5,9007199254740991,9007199254740992];
const powers=powerValues.flatMap(x=>exponents.map(y=>[x,y]));
const names=Object.keys(methods),input=Buffer.alloc(calls.length*20+powers.length*16);let offset=0;
for(const [n,args] of calls){input.writeInt32BE(names.indexOf(n),offset);input.writeDoubleBE(args[0]??0,offset+4);input.writeDoubleBE(args[1]??0,offset+12);offset+=20;}
for(const [x,y] of powers){input.writeDoubleBE(x,offset);input.writeDoubleBE(y,offset+8);offset+=16;}writeFileSync(join(root,'input.bin'),input);
const classChecks=`
static void check(boolean value){if(!value)throw new AssertionError("Class/reference contract");}
static void classes(){
 for(int i=0;i<1000;i++)check(mu_CoreClassCase()==7);
 check(mu_AliasClass_new(4).get(MuJs.text("amount")).number()==4);
 check(mu_Bool(true)==false);check(mu_UInt(4294967295L)==4294967295L);
 check(mu_ULong(new java.math.BigInteger("9223372036854775808")).equals(new java.math.BigInteger("9223372036854775808")));
 try{mu_UInt(-1);throw new AssertionError("uint boundary");}catch(IllegalArgumentException expected){}
 check(mu_Text(MuJs.text(new char[]{(char)0xd800})).string().charAt(0)==(char)0xd800);
 MuJs.Value a=MuJs.sequence("int[]",MuJs.number(0)); MuJs.Value holder=mu_Holder_new_value(a); MuJs.Value detached=holder.get(MuJs.text("Change")); holder=null; detached.call();check(a.get(MuJs.number(0)).number()==7);
 MuJs.Value x=mu_OxydObject_new_value(MuJs.number(0)),statics=mu_OxydObject_statics();
 check(statics.get(MuJs.text("Concrete_StaticOnIntoLifeMeth")).call(x).truth());check(x.get(MuJs.text("value")).number()==6);check(x.get(MuJs.text("OnCommand")).call().number()==13);
 check(statics.get(MuJs.text("Concrete_StaticOnIntoMorphMeth")).call(x,MuJs.number(4)).truth());check(x.get(MuJs.text("modelId")).number()==4);
 MuJs.Value y=mu_OxydObject_new_value(MuJs.number(0));y.get(MuJs.text("Base_Change")).call(MuJs.number(9));check(x.get(MuJs.text("value")).number()==6);
 MuJs.Value callback=x.get(MuJs.text("Base_OnCommand"));x=null;check(callback.call().number()==13);
}
`;
const rngCode=convert('ArraySfc',arrayMethods.Sfc)+'\n'+convert('ScalarSfc',scalarSfc,{javaFunctions:{Emit:'mu_Emit_value'}})+`
static java.io.DataOutputStream rngOutput;
static MuJs.Value mu_Emit_value(MuJs.Value self,MuJs.Value...args){try{rngOutput.writeDouble(args[0].number());return MuJs.UNDEFINED;}catch(java.io.IOException e){throw new java.io.UncheckedIOException(e);}}
`;
const driver=`public static void main(String[] args) throws Exception {classes();
try{mu_Overflow(2147483647);throw new AssertionError("overflow");}catch(IllegalArgumentException expected){}
try{mu_ShiftOverflow(-1);throw new AssertionError("shift overflow");}catch(IllegalArgumentException expected){}
for(double bad:new double[]{0.5,-0.5,Double.NaN,Double.POSITIVE_INFINITY,Double.NEGATIVE_INFINITY,2147483648d,4294967296d}){try{mu_ArrayDoubleIndex(bad);throw new AssertionError("index");}catch(IllegalArgumentException expected){}}
${Object.keys(failures).map(n=>'try{mu_'+n+'();throw new AssertionError("'+n+'");}catch(IllegalArgumentException expected){}').join('\n')}
try(java.io.DataInputStream input=new java.io.DataInputStream(new java.io.BufferedInputStream(new java.io.FileInputStream("input.bin")));java.io.DataOutputStream out=new java.io.DataOutputStream(new java.io.BufferedOutputStream(new java.io.FileOutputStream("output.bin")))) {
${cases.map((_,i)=>'out.writeDouble(Case_'+i+'.mu_Run_value(MuJs.UNDEFINED).number());').join('\n')}
for(int i=0;i<${calls.length};i++){int method=input.readInt();double a=input.readDouble(),b=input.readDouble();MuJs.Value[] values={MuJs.number(a),MuJs.number(b)};out.writeDouble(switch(method){${names.map((n,i)=>'case '+i+' -> mu_'+n+'_value(MuJs.UNDEFINED,values).number();').join('\n')}default->throw new AssertionError();});}
for(int i=0;i<${powers.length};i++){double x=input.readDouble(),y=input.readDouble();out.writeDouble(mu_Power(x,y));out.writeDouble(mu_MathPower(x,y));}
${seeds.map(seed=>`for(int slot=0;slot<5;slot++)out.writeDouble(mu_Sfc(${seed.join(',')},1000000,slot));`).join('\n')}
} try(java.io.DataOutputStream out=new java.io.DataOutputStream(new java.io.BufferedOutputStream(new java.io.FileOutputStream("rng.bin")))) {rngOutput=out;
${seeds.map(seed=>`mu_ScalarSfc(${seed.join(',')},1000000); {MuJs.Value state=MuJs.sequence("int[]",${seed.map(n=>'MuJs.number('+n+')').join(',')});for(int i=0;i<1000000;i++)out.writeDouble(mu_ArraySfc(state));}`).join('\n')}
} finally {rngOutput=null;} }`;
writeFileSync(join(root,'Generated.java'),'public final class Generated {\n'+classes+'\n'+modelsSource+'\n'+modules+'\n'+numeric+'\n'+negative+'\n'+convert('Power','function(/*#double*/x,/*#double*/y)/*#double*/{return x**y;}')+'\n'+convert('MathPower','function(/*#double*/x,/*#double*/y)/*#double*/{return Math.pow(x,y);}')+'\n'+convert('Sfc',sfc)+'\n'+abi+'\n'+rngCode+'\n'+classChecks+'\n'+driver+'\n}');
Run('javac',['--release','17','-Xlint:all','-Werror','-d','classes','MuJs.java','Generated.java']);Run('java',['-Xmx512m','-cp','classes','Generated']);
const bytes=readFileSync(join(root,'output.bin'));offset=0;
const next=()=>{const n=bytes.readDoubleBE(offset);offset+=8;return n;};
for(const c of cases){const actual=next();assert.ok(Object.is(actual,c.expected),c.name+': '+actual+' expected '+c.expected);}
for(const [n,args] of calls){const actual=next(),expected=numericJs[n](...args);assert.ok(Object.is(actual,expected),n+' '+args+': '+actual+' expected '+expected);}
let approximate=0;for(const [x,y] of powers)for(let i=0;i<2;i++){const actual=next(),expected=x**y;if(Object.is(actual,expected))continue;assert.ok(Number.isFinite(expected)&&expected!==0&&Number.isFinite(actual)&&actual!==0&&Math.sign(actual)===Math.sign(expected));assert.ok(Math.abs((actual-expected)/expected)<=4*Number.EPSILON,'Power '+x+' '+y);approximate++;}
const sfcJs=Function('return ('+sfc+')')();for(const seed of seeds)for(let slot=0;slot<5;slot++)assert.equal(next(),sfcJs(...seed,1000000,slot),'sfc state/output');assert.equal(offset,bytes.length);
const rng=readFileSync(join(root,'rng.bin')),arrayJs=Function('return ('+arrayMethods.Sfc+')')();let rngOffset=0;
for(const seed of seeds){const expected=Buffer.alloc(8000000),state=[...seed];for(let i=0;i<1000000;i++)expected.writeDoubleBE(arrayJs(state),i*8);for(let mode=0;mode<2;mode++){assert.deepEqual(rng.subarray(rngOffset,rngOffset+expected.length),expected,'Full RNG sequence '+seed+' mode '+mode);rngOffset+=expected.length;}}
assert.equal(rngOffset,rng.length);
const report={rngOutputs:6000000,status:'passed',target:'Java/JVM',cases:cases.length,sharedCoreCases:coreCases.length,coreClassRepeats:1000,sharedCoreRuntimeFailures:Object.keys(coreRuntimeFailures).length,numericCases:calls.length,powerPairs:powers.length,finiteApproximationComparisons:approximate,rejectedBoundaries:Object.keys(failures).length,numericRejectedBoundaries:9,sfcIterations:15000000,sfcObservations:15,javac:Run('javac',['-version']).trim()};writeFileSync(join(root,'acceptance.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report));
