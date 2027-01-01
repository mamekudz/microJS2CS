import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {CompileSource,PortableRuntimeSources} from '../src/compiler/index.mjs';

const root=resolve('build/compiler100/mutable');mkdirSync(root,{recursive:true});
const run=(exe,args)=>execFileSync(exe,args,{cwd:root,windowsHide:true,encoding:'utf8'}).trim();
const javaHome=process.env.MU_JAVA_HOME??process.env.JAVA_HOME, kotlinHome=process.env.MU_KOTLIN_HOME;
assert.ok(javaHome && kotlinHome,'Set MU_JAVA_HOME and MU_KOTLIN_HOME');
const java=join(javaHome,'bin',process.platform==='win32'?'java.exe':'java');
const sources={
    javascript:`function Pre(/*#double*/seed)/*#numfn0*/{let /*#double*/n=seed;return ()=>++n;}
function Post(/*#double*/seed)/*#numfn0*/{let /*#double*/n=seed;return ()=>n++;}
function Dec(/*#double*/seed)/*#numfn0*/{let /*#double*/n=seed;return ()=>n--;}
function Param(/*#double*/seed)/*#numfn0*/{return ()=>++seed;}
function CapturedArg(/*#double*/seed)/*#numfn0*/{return ((/*#double*/x)=>()=>++x)(seed);}
function ParamArrow(/*#double*/seed)/*#numfn*/{return (/*#double*/x)=>x++ + seed;}
function InlineParam(/*#double*/seed)/*#double*/{return ((/*#double*/x)=>x++)(seed);}
function Step(/*#double*/seed)/*#numfn*/{let /*#double*/n=seed;return (/*#double*/x)=>++n+x;}
function Shared(/*#double*/seed)/*#numfn*/{let /*#double*/n=seed;const /*#numfn0*/up=()=>++n;const /*#numfn0*/down=()=>--n;return (/*#double*/direction)=>direction>0?up():down();}
function Add(/*#double*/seed)/*#numfn*/{let /*#double*/n=seed;return (/*#double*/x)=>n+=x;}
function Set(/*#double*/seed)/*#numfn*/{let /*#double*/n=seed;return (/*#double*/x)=>n = n++ + x;}
function Sub(/*#double*/seed)/*#numfn*/{let /*#double*/n=seed;return (/*#double*/x)=>n-=x;}
function Mul(/*#double*/seed)/*#numfn*/{let /*#double*/n=seed;return (/*#double*/x)=>n*=x;}
function Div(/*#double*/seed)/*#numfn*/{let /*#double*/n=seed;return (/*#double*/x)=>n/=x;}
function Reenter(/*#double*/seed,/*#numfn*/cb)/*#numfn*/{let /*#double*/n=seed;return (/*#double*/x)=>n+=cb(x);}
function Nested(/*#double*/seed)/*#double*/{let /*#double*/n=seed;return n+=(n*=2);}
function ParamAssign(/*#double*/seed)/*#double*/{seed*=2;return seed;}
function NoFuse(/*#double*/a,/*#double*/b,/*#double*/c)/*#double*/{let /*#double*/n=a;n*=b;return n+c;}
function Combine(/*#double*/a,/*#double*/b)/*#double*/{return a-b;}
function CallOrder(/*#double*/seed)/*#double*/{let /*#double*/n=seed;return ((/*#double*/a,/*#double*/b)=>a-b)(n,n++);}
function IntrinsicOrder(/*#double*/seed)/*#double*/{let /*#double*/n=seed;return Math.max(n,n++)+n;}
function Short(/*#bool*/flag)/*#double*/{let /*#double*/n=0;const /*#bool*/seen=flag && (++n>0);return n;}
function Conditional(/*#bool*/flag)/*#double*/{let /*#double*/n=0;return (flag?++n:n++)+n;}
function Mix(/*#double*/seed)/*#double*/{let /*#double*/n=seed;return n++ + ++n;}
function Left(/*#double*/seed)/*#double*/{let /*#double*/n=seed;return n + n++;}
function Right(/*#double*/seed)/*#double*/{let /*#double*/n=seed;return n++ + n;}
function IifeOrder(/*#double*/seed)/*#double*/{let /*#double*/n=seed;return ((/*#double*/a,/*#double*/b)=>a-b)(n,n++);}
function Statement(/*#double*/seed)/*#double*/{seed++;return seed;}
function Immediate(/*#double*/seed)/*#double*/{let /*#double*/n=seed;return (()=>n++)()+n;}`,
    typescript:`export function Pre(seed:number):()=>number{let n=seed;return ()=>++n;}
export function Post(seed:number):()=>number{let n=seed;return ()=>n++;}
export function Dec(seed:number):()=>number{let n=seed;return ()=>n--;}
export function Param(seed:number):()=>number{return ()=>++seed;}
export function CapturedArg(seed:number):()=>number{return ((x:number)=>()=>++x)(seed);}
export function ParamArrow(seed:number):(x:number)=>number{return (x:number)=>x++ + seed;}
export function InlineParam(seed:number):number{return ((x:number)=>x++)(seed);}
export function Step(seed:number):(x:number)=>number{let n=seed;return (x:number)=>++n+x;}
export function Shared(seed:number):(direction:number)=>number{let n=seed;const up=()=>++n;const down=()=>--n;return (direction:number)=>direction>0?up():down();}
export function Add(seed:number):(x:number)=>number{let n=seed;return (x:number)=>n+=x;}
export function Set(seed:number):(x:number)=>number{let n=seed;return (x:number)=>n = n++ + x;}
export function Sub(seed:number):(x:number)=>number{let n=seed;return (x:number)=>n-=x;}
export function Mul(seed:number):(x:number)=>number{let n=seed;return (x:number)=>n*=x;}
export function Div(seed:number):(x:number)=>number{let n=seed;return (x:number)=>n/=x;}
export function Reenter(seed:number,cb:(x:number)=>number):(x:number)=>number{let n=seed;return (x:number)=>n+=cb(x);}
export function Nested(seed:number):number{let n=seed;return n+=(n*=2);}
export function ParamAssign(seed:number):number{seed*=2;return seed;}
export function NoFuse(a:number,b:number,c:number):number{let n=a;n*=b;return n+c;}
export function Combine(a:number,b:number):number{return a-b;}
export function CallOrder(seed:number):number{let n=seed;return Combine(n,n++);}
export function IntrinsicOrder(seed:number):number{let n=seed;return Math.max(n,n++)+n;}
export function Short(flag:boolean):number{let n=0;const seen=flag && (++n>0);return n;}
export function Conditional(flag:boolean):number{let n=0;return (flag?++n:n++)+n;}
export function Mix(seed:number):number{let n=seed;return n++ + ++n;}
export function Left(seed:number):number{let n=seed;return n + n++;}
export function Right(seed:number):number{let n=seed;return n++ + n;}
export function IifeOrder(seed:number):number{let n=seed;return ((a:number,b:number)=>a-b)(n,n++);}
export function Statement(seed:number):number{seed++;return seed;}
export function Immediate(seed:number):number{let n=seed;return (()=>n++)()+n;}`
};
const js=Function(sources.javascript+';return {Pre,Post,Dec,Param,CapturedArg,ParamArrow,InlineParam,Step,Shared,Add,Set,Sub,Mul,Div,Reenter,Nested,ParamAssign,NoFuse,Combine,CallOrder,IntrinsicOrder,Short,Conditional,Mix,Left,Right,IifeOrder,Statement,Immediate};')();
const events=api=>{
    const first=api.Pre(5),alias=first,second=api.Pre(20),post=api.Post(-0),dec=api.Dec(0),param=api.Param(3),captured=api.CapturedArg(3),captured2=api.CapturedArg(10),arrow=api.ParamArrow(5),step=api.Step(10),shared=api.Shared(10),add=api.Add(5),set=api.Set(2),sub=api.Sub(8),mul=api.Mul(3),div=api.Div(6),zeroDiv=api.Div(0),zeroMul=api.Mul(-0),nan=api.Pre(NaN),inf=api.Post(Infinity),edge=api.Pre(9007199254740991),large=api.Post(9007199254740993),stress=api.Pre(0);
    let busy=false,reentrant;const callback=x=>{if(!busy){busy=true;reentrant(2);busy=false;}return x;};reentrant=api.Reenter(1,callback);
    const result=[first(),alias(),second(),first(),second(),post(),post(),dec(),dec(),param(),param(),captured(),captured(),captured2(),arrow(2),arrow(2),api.InlineParam(4),step(0.5),step(-2),shared(1),shared(1),shared(-1),shared(-1),add(2),add(-3),set(10),set(1),sub(3),mul(2),div(0),div(-1),zeroDiv(0),zeroMul(1),api.Nested(3),api.ParamAssign(4),api.NoFuse(1+2**-27,1-2**-27,-1),api.CallOrder(3),api.IntrinsicOrder(3),api.Short(false),api.Short(true),api.Conditional(false),api.Conditional(true),api.Mix(3),api.Left(3),api.Right(3),api.IifeOrder(3),api.Statement(4),api.Immediate(2),nan(),inf(),inf(),edge(),edge(),large(),large(),reentrant(3)];
    busy=true;result.push(reentrant(0));busy=false;
    for(let i=0;i<1000;i++)stress();result.push(stress());return result;
};
const encode=value=>{if(Number.isNaN(value))return 'nan';const bytes=Buffer.alloc(8);bytes.writeDoubleBE(value);return bytes.toString('hex');};
const expected=events(js).map(encode);
const reports=[];
for(const language of ['javascript','typescript']) {
    const result=CompileSource(sources[language],{language,targets:['python','kotlin','go']});
    for(const output of result.outputs) {
        const target=output.target, runtime=readFileSync(PortableRuntimeSources[target],'utf8'), methods=output.methods.map(m=>m.source).join('\n\n');
        let response;
        if(target==='python') {
            writeFileSync(join(root,'main.py'),runtime+'\nimport struct\n'+methods+`\ndef enc(x): return 'nan' if math.isnan(x) else struct.pack('>d',x).hex()\na=mu_Pre(5); alias=a; b=mu_Pre(20); p=mu_Post(-0.0); d=mu_Dec(0); q=mu_Param(3); captured=mu_CapturedArg(3); captured2=mu_CapturedArg(10); arrow=mu_ParamArrow(5); s=mu_Step(10); shared=mu_Shared(10); add=mu_Add(5); put=mu_Set(2); sub=mu_Sub(8); mul=mu_Mul(3); div=mu_Div(6); zeroDiv=mu_Div(0); zeroMul=mu_Mul(-0.0); n=mu_Pre(float('nan')); i=mu_Post(float('inf')); edge=mu_Pre(9007199254740991); large=mu_Post(9007199254740993); stress=mu_Pre(0)\nbusy=[False]\ndef callback(x):\n    if not busy[0]:\n        busy[0]=True\n        reentrant(2)\n        busy[0]=False\n    return x\nreentrant=mu_Reenter(1,callback)\nvalues=[a(),alias(),b(),a(),b(),p(),p(),d(),d(),q(),q(),captured(),captured(),captured2(),arrow(2),arrow(2),mu_InlineParam(4),s(.5),s(-2),shared(1),shared(1),shared(-1),shared(-1),add(2),add(-3),put(10),put(1),sub(3),mul(2),div(0),div(-1),zeroDiv(0),zeroMul(1),mu_Nested(3),mu_ParamAssign(4),mu_NoFuse(1+2**-27,1-2**-27,-1),mu_CallOrder(3),mu_IntrinsicOrder(3),mu_Short(False),mu_Short(True),mu_Conditional(False),mu_Conditional(True),mu_Mix(3),mu_Left(3),mu_Right(3),mu_IifeOrder(3),mu_Statement(4),mu_Immediate(2),n(),i(),i(),edge(),edge(),large(),large(),reentrant(3)]\nbusy[0]=True\nvalues.append(reentrant(0))\nbusy[0]=False\nfor _ in range(1000): stress()\nvalues.append(stress())\nfor v in values: print(enc(v))\n`);
            response=run(process.env.MU_PYTHON??'python',['main.py']);
        }else if(target==='kotlin') {
            writeFileSync(join(root,'Main.kt'),runtime+'\n'+methods+`\nfun enc(x:Double):String = if(x.isNaN()) "nan" else java.lang.Long.toUnsignedString(x.toRawBits(),16).padStart(16,'0')\nfun main(){ val a=mu_Pre(5.0);val alias=a;val b=mu_Pre(20.0);val p=mu_Post(-0.0);val d=mu_Dec(0.0);val q=mu_Param(3.0);val captured=mu_CapturedArg(3.0);val captured2=mu_CapturedArg(10.0);val arrow=mu_ParamArrow(5.0);val s=mu_Step(10.0);val shared=mu_Shared(10.0);val add=mu_Add(5.0);val put=mu_Set(2.0);val sub=mu_Sub(8.0);val mul=mu_Mul(3.0);val div=mu_Div(6.0);val zeroDiv=mu_Div(0.0);val zeroMul=mu_Mul(-0.0);val n=mu_Pre(Double.NaN);val i=mu_Post(Double.POSITIVE_INFINITY);val edge=mu_Pre(9007199254740991.0);val large=mu_Post(9007199254740993.0);val stress=mu_Pre(0.0);var busy=false;lateinit var reentrant:(Double)->Double;val callback:(Double)->Double={x -> if(!busy){busy=true;check(reentrant(2.0).isFinite());busy=false};x};reentrant=mu_Reenter(1.0,callback);val values=doubleArrayOf(a(),alias(),b(),a(),b(),p(),p(),d(),d(),q(),q(),captured(),captured(),captured2(),arrow(2.0),arrow(2.0),mu_InlineParam(4.0),s(.5),s(-2.0),shared(1.0),shared(1.0),shared(-1.0),shared(-1.0),add(2.0),add(-3.0),put(10.0),put(1.0),sub(3.0),mul(2.0),div(0.0),div(-1.0),zeroDiv(0.0),zeroMul(1.0),mu_Nested(3.0),mu_ParamAssign(4.0),mu_NoFuse(1.0000000074505806,0.9999999925494194,-1.0),mu_CallOrder(3.0),mu_IntrinsicOrder(3.0),mu_Short(false),mu_Short(true),mu_Conditional(false),mu_Conditional(true),mu_Mix(3.0),mu_Left(3.0),mu_Right(3.0),mu_IifeOrder(3.0),mu_Statement(4.0),mu_Immediate(2.0),n(),i(),i(),edge(),edge(),large(),large(),reentrant(3.0));for(v in values)println(enc(v));busy=true;println(enc(reentrant(0.0)));busy=false;repeat(1000){check(stress().isFinite())};println(enc(stress())) }\n`);
            run(java,['-cp',join(kotlinHome,'lib','*'),'org.jetbrains.kotlin.cli.jvm.K2JVMCompiler','-kotlin-home',kotlinHome,'-jvm-target','17','-d','classes','Main.kt']);
            response=run(java,['-cp',['classes',join(kotlinHome,'lib','kotlin-stdlib.jar')].join(process.platform==='win32'?';':':'),'MainKt']);
        }else {
            writeFileSync(join(root,'main.go'),runtime.replace('package generated','package main').replace('import "math"','import ("math";"fmt")')+'\n'+methods+`\nfunc enc(x float64)string{if math.IsNaN(x){return "nan"};return fmt.Sprintf("%016x",math.Float64bits(x))}\nfunc main(){a:=Mu_Pre(5);alias:=a;b:=Mu_Pre(20);p:=Mu_Post(math.Copysign(0,-1));d:=Mu_Dec(0);q:=Mu_Param(3);captured:=Mu_CapturedArg(3);captured2:=Mu_CapturedArg(10);arrow:=Mu_ParamArrow(5);s:=Mu_Step(10);shared:=Mu_Shared(10);add:=Mu_Add(5);put:=Mu_Set(2);sub:=Mu_Sub(8);mul:=Mu_Mul(3);div:=Mu_Div(6);zeroDiv:=Mu_Div(0);zeroMul:=Mu_Mul(math.Copysign(0,-1));n:=Mu_Pre(math.NaN());i:=Mu_Post(math.Inf(1));edge:=Mu_Pre(9007199254740991);large:=Mu_Post(9007199254740993);stress:=Mu_Pre(0);busy:=false;var reentrant func(float64)float64;callback:=func(x float64)float64{if !busy{busy=true;_=reentrant(2);busy=false};return x};reentrant=Mu_Reenter(1,callback);values:=[]float64{a(),alias(),b(),a(),b(),p(),p(),d(),d(),q(),q(),captured(),captured(),captured2(),arrow(2),arrow(2),Mu_InlineParam(4),s(.5),s(-2),shared(1),shared(1),shared(-1),shared(-1),add(2),add(-3),put(10),put(1),sub(3),mul(2),div(0),div(-1),zeroDiv(0),zeroMul(1),Mu_Nested(3),Mu_ParamAssign(4),Mu_NoFuse(1.0000000074505806,0.9999999925494194,-1),Mu_CallOrder(3),Mu_IntrinsicOrder(3),Mu_Short(false),Mu_Short(true),Mu_Conditional(false),Mu_Conditional(true),Mu_Mix(3),Mu_Left(3),Mu_Right(3),Mu_IifeOrder(3),Mu_Statement(4),Mu_Immediate(2),n(),i(),i(),edge(),edge(),large(),large(),reentrant(3)};for _,v:=range values{fmt.Println(enc(v))};busy=true;fmt.Println(enc(reentrant(0)));busy=false;for j:=0;j<1000;j++{stress()};fmt.Println(enc(stress()))}\n`);
            const wsl=process.env.MU_NATIVE_WSL, exe=process.env.MU_GO??'go';
            const path=root.replace(/^([A-Za-z]):/,(_,d)=>'/mnt/'+d.toLowerCase()).replaceAll('\\','/');
            response=wsl?run('wsl',['-d',wsl,'--cd',path,'--',exe,'run','main.go']):run(exe,['run','main.go']);
        }
        assert.deepEqual(response.split(/\r?\n/),expected,`${language} -> ${target}`);
        reports.push({language,target,status:'passed',comparisons:expected.length});console.log(JSON.stringify(reports.at(-1)));
        writeFileSync(join(root,'results.json'),JSON.stringify(reports,null,2));
    }
}
