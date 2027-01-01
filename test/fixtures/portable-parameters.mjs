const javascript=String.raw`
function Basic(/*#double*/a=2,/*#double*/b=a+1)/*#double*/{return a+b;}
function RestFn(/*#double*/a=1,.../*#key*/rest)/*#double*/{let /*#double*/sum=a;for(const /*#double*/v of rest){sum+=v;}return sum;}
function ObjFn({x:/*#double*/a=3,y:/*#double*/b=a+1}={})/*#double*/{return a+b;}
function ArrayFn([/*#double*/a=2,,/*#double*/b=3,.../*#key*/rest]=[])/*#double*/{return a+b+rest.length;}
function NestedFn({pair:[/*#double*/a=1,/*#double*/b=4]=[]}={})/*#double*/{return a+b;}
function EmptyFn({}={},[]=[])/*#double*/{return 1;}
function AssignFn(/*#double*/a=1,/*#double*/b=(a=3))/*#double*/{return a+b;}
function SkipFn(/*#double*/a=b,/*#double*/b=2)/*#double*/{return a+b;}
function ComputedFn(/*#key*/trace,{[trace.key]:/*#double*/a,.../*#key*/rest})/*#double*/{return a+rest.y+trace.closed*100;}
function RestObjectFn({a:/*#double*/a,.../*#key*/rest})/*#double*/{return a+rest.b+Object.keys(rest).length+Object.getOwnPropertySymbols(rest).length;}
function CharsFn([/*#string*/a,/*#string*/b,.../*#key*/rest])/*#double*/{return a.length*100+b.length*10+rest.length;}
function StringObjectFn({length:/*#double*/n,'0':/*#string*/first,.../*#key*/rest})/*#double*/{return n+first.length+Object.keys(rest).length;}
function HeadFn([/*#double*/a=3,/*#double*/b=4])/*#double*/{return a+b;}
function HoleFn([,/*#double*/a])/*#double*/{return a;}
function CollectFn(.../*#key*/values)/*#key*/{return {values};}
function RecurFn(/*#double*/n=3)/*#double*/{if(n===0)return 0;return 1+RecurFn(n-1);}
function FlagFn(/*#bool*/flag=false)/*#bool*/{return flag;}
function TextFn(/*#string*/text='x')/*#string*/{return text;}
function ScalarProbe()/*#double*/{return !FlagFn()&&FlagFn(true)&&TextFn().length===1&&TextFn('💩').length===2?1:0;}
function BasicProbe()/*#double*/{return Basic()+Basic(undefined,4)+Basic(0,0);}
function RestProbe()/*#double*/{return RestFn()+RestFn(2,3,4);}
function ObjProbe()/*#double*/{return ObjFn()+ObjFn({x:4});}
function ArrayProbe()/*#double*/{return ArrayFn()+ArrayFn([1,100,4,8,9]);}
function NestedProbe()/*#double*/{return NestedFn()+NestedFn({pair:[2,8]});}
function EmptyProbe()/*#double*/{return EmptyFn()+EmptyFn(1,[]);}
function AssignProbe()/*#double*/{return AssignFn()+AssignFn(4);}
function SkipProbe()/*#double*/{return SkipFn(4,5);}
function ComputedProbe()/*#double*/{let /*#double*/reads=0;const /*#key*/trace={closed:0,get key(){reads++;return 'x';}};return ComputedFn(trace,{x:2,y:3})+reads*10;}
function RestObjectProbe()/*#double*/{const /*#key*/o={a:1,b:2,[Symbol.iterator]:9};Object.defineProperty(o,'hidden',{value:100});return RestObjectFn(o);}
function CharsProbe()/*#double*/{return CharsFn('A💩B')+StringObjectFn('A💩B');}
function MethodProbe()/*#double*/{const /*#key*/o={n:5,m({x:/*#double*/a=this.n}={},[/*#double*/b=3]=[]){return a+b;}};return o.m()+o.m({x:4},[5]);}
function FreshProbe()/*#double*/{const /*#key*/a=CollectFn(1,2),/*#key*/b=CollectFn(3);a.values[0]=9;return a.values!==b.values?a.values[0]+b.values[0]+a.values.length:0;}
function RecurProbe()/*#double*/{return RecurFn();}
function ElisionProbe()/*#double*/{let /*#double*/n=0,/*#double*/reads=0,/*#double*/closed=0;const /*#key*/o={[Symbol.iterator](){return {next(){n++;return {done:false,get value(){reads++;return n;}};},return(){closed++;return {done:true,value:0};}};}};return HoleFn(o)+reads*10+closed*100;}
function ExhaustProbe()/*#double*/{let /*#double*/n=0,/*#double*/closed=0;const /*#key*/o={[Symbol.iterator](){return {next(){n++;return {done:n>1,value:2};},return(){closed++;return {done:true,value:0};}};}};return HeadFn(o)+closed*100+n*10;}
function SpreadProbe()/*#double*/{let /*#double*/n=0;const /*#key*/o={[Symbol.iterator](){return {next(){n++;return {done:n>2,value:n};}};}};return RestFn(...o,++n)+n*10;}
function NullProbe()/*#double*/{const /*#key*/o={m(/*#key*/x=3){return x===null?5:x===0?0:3;}};return o.m(null)+o.m(0)+o.m();}
`;
// Only signatures differ; the executed bodies are shared with the JS oracle.
const signatures={
 FlagFn:'(flag:boolean=false):boolean',TextFn:"(text:string='x'):string",
 Basic:'(a:number=2,b:number=a+1):number',RestFn:'(a:number=1,...rest:number[]):number',
 ObjFn:'({x:a=3,y:b=a+1}:{x?:number,y?:number}={}):number',ArrayFn:'([a=2,,b=3,...rest]:number[]=[]):number',
 NestedFn:'({pair:[a=1,b=4]=[]}:{pair?:number[]}={}):number',EmptyFn:'({}:{}={},[]:number[]=[]):number',
 AssignFn:'(a:number=1,b:number=(a=3)):number',SkipFn:'(a:number=b,b:number=2):number',
 ComputedFn:'(trace:{key:string,closed:number},{[trace.key]:a,...rest}:{[name:string]:number}):number',
 RestObjectFn:'({a,...rest}:{a:number,b:number,[Symbol.iterator]?:number}):number',
 CharsFn:'([a,b,...rest]:string):number',StringObjectFn:"({length:n,'0':first,...rest}:String):number",
 HeadFn:'([a=3,b=4]:Iterable<number>):number',HoleFn:'([,a]:Iterable<number>):number',CollectFn:'(...values:number[]):{values:number[]}',RecurFn:'(n:number=3):number'
};
let typescript=javascript;
for(const [name,signature] of Object.entries(signatures)){const start=typescript.indexOf('function '+name+'(');let body=typescript.indexOf('/*#double*/{',start);if(name==='CollectFn')body=typescript.indexOf('/*#key*/{',start);if(name==='FlagFn')body=typescript.indexOf('/*#bool*/{',start);if(name==='TextFn')body=typescript.indexOf('/*#string*/{',start);if(body<0)throw Error(name);typescript=typescript.slice(0,start)+'export function '+name+signature+typescript.slice(body+(['CollectFn','FlagFn'].includes(name)?(name==='FlagFn'?9:8):11));}
typescript=typescript.replace(/function (\w+)\(\)\/\*#double\*\//g,'export function $1():number')
 .replace('m({x:/*#double*/a=this.n}={},[/*#double*/b=3]=[])','m({x:a=5}:{x?:number}={},[b=3]:number[]=[])')
 .replace('export function SkipFn','// @ts-expect-error JavaScript permits later parameter references when the initializer is skipped.\nexport function SkipFn')
 .replace('m(/*#key*/x=3)','m(x:unknown=3)')
 .replace(/\/\*#[^*]+\*\//g,'');
export const sources={javascript,typescript};
export const names=['BasicProbe','RestProbe','ObjProbe','ArrayProbe','NestedProbe','EmptyProbe','AssignProbe','SkipProbe','ComputedProbe','RestObjectProbe','CharsProbe','MethodProbe','FreshProbe','RecurProbe','ElisionProbe','ExhaustProbe','SpreadProbe','NullProbe','ScalarProbe'];
export const errors=String.raw`
function ParameterTDZ(/*#key*/trace)/*#double*/{const /*#key*/o={m({a:/*#double*/a=b,b:/*#double*/b=2}={}){return a+b;}};return o.m();}
function NullObject(/*#key*/trace)/*#double*/{const /*#key*/o={m({x:/*#double*/x}){return x;}};return o.m(null);}
function NullArray(/*#key*/trace)/*#double*/{const /*#key*/o={m([/*#double*/x]){return x;}};return o.m(null);}
function BodyFailure(/*#key*/trace)/*#double*/{const /*#key*/o={m([{x:/*#double*/x}]){return x;}};const /*#key*/it={[Symbol.iterator](){return {next(){return {done:false,value:null};},return(){trace.closed++;const /*#key*/bad=null;return bad.x;}};}};return o.m(it);}
function NextFailure(/*#key*/trace)/*#double*/{const /*#key*/o={m([/*#double*/x]){return x;}};const /*#key*/it={[Symbol.iterator](){return {next(){const /*#key*/bad=null;return bad.x;},return(){trace.closed++;return {};}};}};return o.m(it);}
function CloseFailure(/*#key*/trace)/*#double*/{const /*#key*/o={m([]){return 1;}};const /*#key*/it={[Symbol.iterator](){return {next(){trace.closed+=100;return {done:false,value:1};},return(){trace.closed++;return 1;}};}};return o.m(it);}
function BadIteratorObject(/*#key*/trace)/*#double*/{const /*#key*/o={m([/*#double*/x]){return x;}};const /*#key*/it={[Symbol.iterator](){return [1,2];}};return o.m(it);}
function RootTDZ(/*#key*/trace,/*#double*/a=b,/*#double*/b=2)/*#double*/{return a+b;}
function ErrorState(/*#key*/trace)/*#double*/{return 10+trace.closed;}
function ReturnObject()/*#double*/{return 1;}
function AssignFlag(/*#bool*/flag)/*#bool*/{return flag=false;}
`;
export const errorNames=['ParameterTDZ','NullObject','NullArray','BodyFailure','NextFailure','CloseFailure','BadIteratorObject','RootTDZ'];
