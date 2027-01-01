const javascript=String.raw`
function DescriptorDefaults()/*#double*/{const /*#key*/o={};Object.defineProperty(o,'x',{value:3});const /*#key*/d=Object.getOwnPropertyDescriptor(o,'x');return d!==undefined&&!d.writable&&!d.enumerable&&!d.configurable?d.value:0;}
function Reconfigure()/*#double*/{const /*#key*/o={};Object.defineProperty(o,'x',{value:1,writable:true,configurable:true,enumerable:true});Reflect.set(o,'x',2);Object.defineProperty(o,'x',{writable:false});return !Reflect.set(o,'x',3)&&Reflect.defineProperty(o,'x',{get(){return 7;}})?Reflect.get(o,'x'):0;}
function SameValue()/*#double*/{const /*#key*/o={};Object.defineProperty(o,'z',{value:-0});Object.defineProperty(o,'n',{value:0/0});return !Reflect.defineProperty(o,'z',{value:0})&&Reflect.defineProperty(o,'z',{value:-0})&&Reflect.defineProperty(o,'n',{value:0/0})?1:0;}
function Receiver()/*#double*/{const /*#key*/p={n:1,get x(){return this.n;},set x(/*#double*/v){this.n=v;}};const /*#key*/r={n:2};const /*#double*/before=Reflect.get(p,'x',r);Reflect.set(p,'x',5,r);return before+r.n+p.n;}
function ReceiverOwnAccessor()/*#double*/{let /*#double*/count=0;const /*#key*/p={x:1},/*#key*/r={set x(/*#double*/v){count++;}};return !Reflect.set(p,'x',2,r)?count+1:-99;}
function Nonextensible()/*#double*/{const /*#key*/p={v:2},/*#key*/o={x:1};Object.preventExtensions(o);return !Reflect.isExtensible(o)&&Reflect.set(o,'x',3)&&!Reflect.defineProperty(o,'new',{value:4})&&!Reflect.setPrototypeOf(o,p)&&Reflect.setPrototypeOf(o,Object.prototype)?Reflect.get(o,'x'):0;}
function FreezeAccessor()/*#double*/{let /*#double*/n=0;const /*#key*/o={get x(){return n;},set x(/*#double*/v){n=v;}};Object.freeze(o);return Object.isFrozen(o)&&Reflect.set(o,'x',5)?o.x:0;}
function SealDelete()/*#double*/{const /*#key*/o={x:1,y:2};Reflect.deleteProperty(o,'y');Object.seal(o);Reflect.set(o,'x',4);return Object.isSealed(o)&&!Object.isFrozen(o)&&!Reflect.deleteProperty(o,'x')&&!Reflect.has(o,'y')?o.x:0;}
function KeysOrder()/*#double*/{let /*#string*/repeat='b';const /*#key*/o={b:1,'10':2,'2':3,a:4,[repeat]:8,[Symbol.iterator]:9};Object.defineProperty(o,'hidden',{value:5});const /*#key[]*/keys=Reflect.ownKeys(o);let /*#double*/n=0;for(const /*#key*/key of keys){if(key==='2')n=n*10+1;if(key==='10')n=n*10+2;if(key==='b')n=n*10+3;if(key==='a')n=n*10+4;if(key==='hidden')n=n*10+5;if(key===Symbol.iterator)n=n*10+6;}return n+Object.keys(o).length+Object.getOwnPropertySymbols(o).length;}
function InheritedDescriptor()/*#double*/{const /*#key*/base={enumerable:true};const /*#key*/d=Object.create(base);d.value=3;const /*#key*/o={};Object.defineProperty(o,'x',d);return Object.keys(o).length+(Reflect.set(o,'x',4)?100:Reflect.get(o,'x'));}
function MultipleDescriptors()/*#double*/{const /*#key*/o=Object.create(null,{x:{value:3,enumerable:true}});Object.defineProperties(o,{y:{value:4},z:{get(){return 5;},enumerable:true}});const /*#key*/all=Object.getOwnPropertyDescriptors(o);return o.x+o.y+o.z+(all.x.enumerable?1:0)+Object.keys(o).length;}
function SuperMethod()/*#double*/{const /*#key*/p={n:1,add(/*#double*/v){return this.n+v;}};const /*#key*/o={__proto__:p,n:5,add(/*#double*/v){return super.add(v)+1;}};return o.add(2);}
function BorrowHome()/*#double*/{const /*#key*/p={x:2},/*#key*/home={__proto__:p,n:5,m(/*#double*/v){return super.x+this.n+v;}},/*#key*/other={n:7,m:home.m};return other.m(3)+Reflect.apply(home.m,other,[4]);}
function DynamicHome()/*#double*/{const /*#key*/p={x:2},/*#key*/q={x:8},/*#key*/home={__proto__:p,m(){return super.x;}};const /*#key*/o={m:home.m};Object.setPrototypeOf(home,q);return o.m();}
function SuperAccessors()/*#double*/{const /*#key*/p={n:0,get x(){return this.n;},set x(/*#double*/v){this.n=v;}},/*#key*/o={__proto__:p,n:1,run(){super.x+=3;return super.x;}};return o.run()+o.n;}
function LexicalSuper()/*#double*/{const /*#key*/p={x:2},/*#key*/o={__proto__:p,n:5,run(){const /*#key*/inner={get:(/*#double*/v)=>super.x+this.n+v};return inner.get(3);}};return o.run();}
function Defaults()/*#double*/{let /*#double*/count=0;const /*#key*/o={m(/*#double*/a=++count,/*#double*/b=a+1){return a+b;}};return o.m()+o.m(undefined,4)+o.m(0,0)+count;}
function DefaultAssignment()/*#double*/{const /*#key*/o={m(/*#double*/a=1,/*#double*/b=(a=3)){return a+b;}};return o.m()+o.m(4);}
function DefaultNull()/*#double*/{let /*#double*/count=0;const /*#key*/o={m(/*#key*/v=++count){return v===null?3:v===0?0:7;}};return o.m()+o.m(0)+o.m(null)+o.m(undefined)+count;}
function BodyShadow()/*#double*/{const /*#double*/n=5;const /*#key*/o={m(/*#double*/a=n){const /*#double*/n=99;return a;}};return o.m();}
function Rest()/*#double*/{const /*#key*/o={m(/*#double*/first=1,.../*#double[]*/rest){let /*#double*/n=first;for(const /*#double*/v of rest){n+=v;}return n;}};return o.m()+o.m(2,3,4);}
function RestFresh()/*#double*/{const /*#key*/o={collect(.../*#key*/values){return {values};}};const /*#key*/a=o.collect(1,2),/*#key*/b=o.collect(3);return a.values!==b.values?a.values.length+b.values.length:0;}
function ApplyDefaults()/*#double*/{const /*#key*/o={n:5,m(/*#double*/a=2,.../*#double[]*/rest){return this.n+a+rest.length;}};return Reflect.apply(o.m,o,[undefined,3,4]);}
function DefaultSuper()/*#double*/{const /*#key*/p={x:4},/*#key*/o={__proto__:p,m(/*#double*/a=super.x){return a;}};return o.m()+o.m(2);}
function AssignFlag(/*#bool*/flag)/*#bool*/{return flag=false;}
`;
const typescript=javascript.replace(/function (\w+)\(\)\/\*#double\*\//g,'export function $1():number')
 .replace('function AssignFlag(/*#bool*/flag)/*#bool*/','export function AssignFlag(flag:boolean):boolean')
 .replace(/\.\.\.\/\*#double\[\]\*\/(\w+)/g,'...$1:number[]').replace(/\.\.\.\/\*#key\*\/(\w+)/g,'...$1:unknown[]')
 .replace(/\/\*#(double|bool|string|key)\*\/(\w+)(?=[,)])/g,(_,type,name)=>name+':'+({double:'number',bool:'boolean',string:'string',key:'unknown'})[type])
 .replace(/\/\*#double\*\/(a|b|first)=/g,'$1:number=').replaceAll('/*#key*/v=','v:unknown=')
 .replace(/\/\*#[^*]+\*\//g,'');
export const sources={javascript,typescript};
export const names=['DescriptorDefaults','Reconfigure','SameValue','Receiver','ReceiverOwnAccessor','Nonextensible','FreezeAccessor','SealDelete','KeysOrder','InheritedDescriptor','MultipleDescriptors','SuperMethod','BorrowHome','DynamicHome','SuperAccessors','LexicalSuper','Defaults','DefaultAssignment','DefaultNull','BodyShadow','Rest','RestFresh','ApplyDefaults','DefaultSuper'];
export const errors=String.raw`
function NonConfigurable(/*#key*/trace)/*#double*/{const /*#key*/o={};Object.defineProperty(o,'x',{value:1});Object.defineProperty(o,'x',{value:2});return 0;}
function MixedDescriptor(/*#key*/trace)/*#double*/{const /*#key*/f={read(){return 1;}};const /*#key*/d={value:1,get get(){trace.closed++;return f.read;},get set(){trace.closed++;return undefined;}};Object.defineProperty({},'x',d);return 0;}
function BodyFailure(/*#key*/trace)/*#double*/{const /*#key*/d={get value(){trace.closed++;const /*#key*/bad=null;return bad.x;},get writable(){trace.closed+=100;return true;}};Object.defineProperty({},'x',d);return 0;}
function FrozenWrite(/*#key*/trace)/*#double*/{const /*#key*/o={x:1};Object.freeze(o);o.x=++trace.closed;return 0;}
function AtomicConversion(/*#key*/trace)/*#double*/{const /*#key*/o={};trace.obj=o;Object.defineProperties(o,{get a(){trace.closed++;return {value:1};},b:{value:1,get(){return 2;}}});return 0;}
function PartialApply(/*#key*/trace)/*#double*/{const /*#key*/o={};trace.obj=o;Object.defineProperty(o,'b',{value:0});Object.defineProperties(o,{a:{value:1},b:{value:2}});return 0;}
function ParameterTDZ(/*#key*/trace)/*#double*/{const /*#key*/o={m(/*#double*/a=b,/*#double*/b=2){return a+b;}};return o.m(undefined,5);}
function ReadonlySuper(/*#key*/trace)/*#double*/{const /*#key*/p={};Object.defineProperty(p,'x',{value:1});const /*#key*/o={__proto__:p,m(){super.x=++trace.closed;}};o.m();return 0;}
function InvalidGetter(/*#key*/trace)/*#double*/{Object.defineProperty({},'x',{get:null});return 0;}
function InvalidTarget(/*#key*/trace)/*#double*/{Reflect.set(1,'x',2);return 0;}
function ErrorState(/*#key*/trace)/*#double*/{return 10+trace.closed+(Object.hasOwn(trace.obj,'a')?1000:0);}
function ReturnObject()/*#double*/{const /*#key*/o={m(/*#double*/a=b,/*#double*/b=2){return a+b;}};return o.m(4,5)===9?1:0;}
`;
export const errorNames=['NonConfigurable','MixedDescriptor','BodyFailure','FrozenWrite','AtomicConversion','PartialApply','ParameterTDZ','ReadonlySuper','InvalidGetter','InvalidTarget'];
