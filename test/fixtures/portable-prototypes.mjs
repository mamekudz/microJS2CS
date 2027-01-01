const javascript=String.raw`
function Methods()/*#double*/{const /*#key*/o={n:1,get value(){return this.n;},set value(/*#double*/v){this.n=v;},add(/*#double*/x,/*#double*/y){return this.n+x+y;}};o.value=3;return o.add(2,4)+o.value;}
function PrototypeReceiver()/*#double*/{const /*#key*/p={n:2,get value(){return this.n*2;}};const /*#key*/o={__proto__:p,n:5};return o.value+p.value;}
function InheritedSetter()/*#double*/{const /*#key*/p={n:2,set value(/*#double*/v){this.n=v;}};const /*#key*/o=Object.create(p);o.value=7;return Object.hasOwn(o,'n')?o.n+p.n:-99;}
function OwnDefinition()/*#double*/{let /*#double*/count=0;const /*#key*/p={set value(/*#double*/v){count++;}};const /*#key*/o={__proto__:p,value:4};return o.value+count;}
function Shadow()/*#double*/{const /*#key*/p={n:2};const /*#key*/o=Object.create(p);o.n=8;return o.n*10+p.n;}
function Chain()/*#double*/{const /*#key*/base={n:1,add(/*#double*/x){return this.n+x;}};const /*#key*/middle={__proto__:base,n:2};const /*#key*/leaf={__proto__:middle,n:5};return leaf.add(3);}
function ReplacePrototype()/*#double*/{const /*#key*/a={n:1},/*#key*/b={n:7},/*#key*/o=Object.create(a);const /*#key*/same=Object.setPrototypeOf(o,b);return same===o&&Object.getPrototypeOf(o)===b?o.n:-99;}
function NullPrototype()/*#double*/{const /*#key*/o=Object.create(null);o.__proto__=3;return Object.getPrototypeOf(o)===null&&Object.hasOwn(o,'__proto__')?o.__proto__:-99;}
function RootPrototype()/*#double*/{const /*#key*/o={n:1};return Object.getPrototypeOf(o)===Object.prototype&&o.hasOwnProperty('n')&&!o.hasOwnProperty('missing')?1:0;}
function LiteralPrototype()/*#double*/{const /*#key*/p={n:6};const /*#key*/o={'__proto__':p};const /*#key*/ignored={__proto__:5};return Object.getPrototypeOf(ignored)===Object.prototype?o.n:-99;}
function SetterOnly()/*#double*/{const /*#key*/o={n:0,set value(/*#double*/x){this.n=x;}};o.value=4;return (o.value??7)+o.n;}
function UpdateOrder()/*#double*/{const /*#key*/o={n:1,order:0,get value(){this.order=this.order*10+1;return this.n;},set value(/*#double*/x){this.order=this.order*10+3;this.n=x;},rhs(){this.order=this.order*10+2;return 3;}};o.value+=o.rhs();return o.order*10+o.n;}
function Postfix()/*#double*/{const /*#key*/o={n:4,get value(){return this.n;},set value(/*#double*/x){this.n=x;}};const /*#double*/old=o.value++;return old*10+o.n;}
function MixedParameters()/*#double*/{const /*#key*/o={n:1,tag:'',choose(/*#double*/n,/*#bool*/flag,/*#string*/text){if(flag)this.n=n;this.tag=text;return this.n;}};const /*#double*/n=o.choose(7,true,'😀');return o.tag==='😀'?n+o.n:-99;}
function MethodLookupOrder()/*#double*/{const /*#key*/o={log:0,old(/*#double*/n){return n+10;},get method(){this.log=this.log*10+1;return this.old;},arg(){this.log=this.log*10+2;return 3;}};const /*#double*/value=o.method(o.arg());return o.log*100+value;}
function Borrowed()/*#double*/{const /*#key*/p={n:100,add(/*#double*/x){return this.n+x;}};const /*#key*/o={n:7,add(/*#double*/x){return x;}};o.add=p.add;return o.add(4);}
function ParameterCaptures()/*#double*/{const /*#key*/factory={make(/*#double*/x){return {run(){return ++x;}};}};const /*#key*/a=factory.make(1),/*#key*/b=factory.make(2);return a.run()*100+b.run()*10+a.run();}
function EightParameters()/*#double*/{const /*#key*/o={sum(/*#double*/a,/*#double*/b,/*#double*/c,/*#double*/d,/*#double*/e,/*#double*/f,/*#double*/g,/*#double*/h){return a+b+c+d+e+f+g+h;}};return o.sum(1,2,3,4,5,6,7,8);}
function ArrowParameters()/*#double*/{const /*#key*/o={n:5,run(){const /*#key*/inner={get:(/*#double*/x)=>this.n+x};return inner.get(3);}};return o.run();}
function PrototypeKey()/*#double*/{const /*#key*/p={n:2},/*#key*/o={n:1};const /*#keymap*/m=new Map();m.set(o,9);Object.setPrototypeOf(o,p);return m.get(o)??0;}
function ComputedAccessor()/*#double*/{const /*#string*/name='value';const /*#key*/o={n:1,get [name](){return this.n;},set [name](/*#double*/v){this.n=v;}};o[name]=8;return o[name];}
function LegacyPrototype()/*#double*/{const /*#key*/p={n:6},/*#key*/o={};o.__proto__=p;return o.__proto__===p?o.n:-99;}
function FunctionProperty()/*#double*/{const /*#key*/o={n:2,add:function(/*#double*/x){return this.n+x;}};return o.add(4);}
function SavedMethod()/*#double*/{const /*#key*/o={f(/*#double*/n){return n+1;},other(/*#double*/n){return n+100;},arg(){this.f=this.other;return 2;}};const /*#double*/n=o.f(o.arg());return n*100+o.f(2);}
function InheritedIterator()/*#double*/{const /*#key*/p={n:0,reads:0,start(){return this;},get [Symbol.iterator](){return this.start;},step(){this.n++;return {done:this.n>2,value:this.n};},get next(){this.reads++;return this.step;}};const /*#key*/child=Object.create(p);let /*#double*/sum=0;for(const /*#double*/value of child){sum+=value;}return child.reads*10+sum+p.reads;}
function UndefinedMethod()/*#double*/{let /*#double*/count=0;const /*#key*/o={empty(){},get(/*#double*/n){return n;}};const /*#double*/value=o.empty()??++count;const /*#double*/zero=o.get(0)??++count;return value+zero+count;}
function SignedZero()/*#double*/{const /*#key*/o={n:-0,get value(){return this.n;},set value(/*#double*/n){this.n=n;},echo(/*#double*/n){return n;}};const /*#double*/first=1/o.value;o.value=o.echo(-0);const /*#keymap*/m=new Map();m.set(-0,2);const /*#key*/key=m.keys().next().value??9;return first<0&&1/o.value<0&&1/key>0?1:0;}
function AssignFlag(/*#bool*/flag)/*#bool*/{return flag=false;}
`;
const typescript=javascript.replace(/function (\w+)\(\)\/\*#double\*\//g,'export function $1():number')
    .replace('function AssignFlag(/*#bool*/flag)/*#bool*/','export function AssignFlag(flag:boolean):boolean')
    .replace(/\/\*#(double|bool|string|key)\*\/(\w+)(?=[,)])/g,(_,type,name)=>name+':'+({double:'number',bool:'boolean',string:'string',key:'unknown'})[type])
    .replace(/\/\*#[^*]+\*\//g,'').replaceAll('new Map()','new Map<unknown,number>()')
    .replace('const o={__proto__:p,n:5}', 'const o={__proto__:p,n:5} as unknown as typeof p')
    .replace("const o={'__proto__':p}","const o={'__proto__':p} as unknown as typeof p")
    .replace('o={};o.__proto__=p','o={} as unknown as {__proto__:typeof p;n:number};o.__proto__=p')
    .replace('const child=Object.create(p)','const child:typeof p=Object.create(p)')
    .replace(/export function SignedZero[^\n]+/, source=>source.replace('Map<unknown,number>','Map<number,number>'))
    .replace('const leaf={__proto__:middle,n:5}','const leaf:typeof base={__proto__:middle,n:5} as unknown as typeof base');
export const sources={javascript,typescript};
export const names=['Methods','PrototypeReceiver','InheritedSetter','OwnDefinition','Shadow','Chain','ReplacePrototype','NullPrototype','RootPrototype','LiteralPrototype','SetterOnly','UpdateOrder','Postfix','MixedParameters','MethodLookupOrder','Borrowed','ParameterCaptures','EightParameters','ArrowParameters','PrototypeKey','ComputedAccessor','LegacyPrototype','FunctionProperty','SavedMethod','InheritedIterator','UndefinedMethod','SignedZero'];
export const errors=String.raw`
function Cycle(/*#key*/trace)/*#double*/{const /*#key*/o={};Object.setPrototypeOf(o,o);return 0;}
function GetterOnly(/*#key*/trace)/*#double*/{const /*#key*/o={get value(){return 1;}};o.value=++trace.closed;return 0;}
function BodyFailure(/*#key*/trace)/*#double*/{const /*#key*/o={get method(){trace.closed++;const /*#key*/bad=null;return bad.x;},arg(){trace.closed+=100;return 1;}};return o.method(o.arg());}
function InvalidPrototype(/*#key*/trace)/*#double*/{Object.setPrototypeOf({},5);return 0;}
function NonCallable(/*#key*/trace)/*#double*/{const /*#key*/o={method:1,arg(){trace.closed++;return 1;}};return o.method(o.arg());}
function GetterNonCallable(/*#key*/trace)/*#double*/{const /*#key*/o={get method(){trace.closed++;return 5;},arg(){trace.closed++;return 1;}};return o.method(o.arg());}
function SetterFailure(/*#key*/trace)/*#double*/{const /*#key*/o={set value(/*#key*/v){trace.closed++;const /*#key*/bad=null;return bad.x;}};o.value=trace.closed++;return 0;}
function ImmutablePrototype(/*#key*/trace)/*#double*/{Object.setPrototypeOf(Object.prototype,Object.create(null));return 0;}
function ReturnObject()/*#double*/{const /*#key*/check={choose(/*#key*/value){return value===undefined?7:1;}};if(check.choose()!==7)return -99;let /*#double*/count=0;check.choose(++count,++count);if(count!==2)return -99;const /*#key*/o={closed:0,next(){return {value:1,done:false};},[Symbol.iterator](){return this;},return(){this.closed++;return new Map();}};for(const /*#key*/x of o){break;}return o.closed;}
`;
export const errorNames=['Cycle','GetterOnly','BodyFailure','InvalidPrototype','NonCallable','GetterNonCallable','SetterFailure','ImmutablePrototype'];
