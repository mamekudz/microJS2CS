const javascript=String.raw`
function Objects()/*#double*/{const /*#key*/o={x:1,child:{v:2}},/*#key*/alias=o;const /*#keymap*/m=new Map();m.set(o,9);alias.x=7;o.child.v=3;const /*#string*/name='x';return m.has({x:7,child:{v:3}})?-1:(m.get(o)??0)+o[name]+o.child.v;}
function Properties()/*#double*/{const /*#key*/o={length:0,nullable:null,size:4};o['extra']=2;return o.length+(o.nullable??7)+(o.missing??5)+o.size+o.extra;}
function Methods()/*#double*/{let /*#double*/outer=10;const /*#key*/o={n:1,add(){this.n=this.n+2;outer++;return this.n;}};return o.add()+o.n+outer;}
function Custom()/*#double*/{const /*#key*/o={n:0,closed:0,next(){this.n=this.n+1;return {value:this.n,done:this.n>3};},[Symbol.iterator](){return this;},return(){this.closed=this.closed+1;return {done:true,value:0};}};let /*#double*/sum=0;for(const /*#double*/x of o){sum+=x;}return sum*10+o.closed;}
function BreakClose()/*#double*/{const /*#key*/o={n:0,closed:0,next(){this.n=this.n+1;return {value:this.n,done:false};},[Symbol.iterator](){return this;},return(){this.closed=this.closed+1;return {done:true,value:0};}};let /*#double*/sum=0;for(const /*#double*/x of o){if(x===1)continue;sum+=x;break;}return sum*10+o.closed;}
function ReturnClose()/*#double*/{const /*#key*/o={closed:0,next(){return {value:4,done:false};},[Symbol.iterator](){return this;},return(){this.closed=this.closed+1;return {done:true,value:0};},run(){for(const /*#double*/x of this){return x;}return 0;}};const /*#double*/n=o.run();return n*10+o.closed;}
function ConstCaptures()/*#double*/{let /*#numfn0*/a=()=>0,/*#numfn0*/b=()=>0;for(const /*#double*/x of new Set([1,2])){const /*#numfn0*/f=()=>x;if(x===1)a=f;else b=f;}return a()*10+b();}
function MutableCaptures()/*#double*/{let /*#numfn0*/a=()=>0,/*#numfn0*/b=()=>0;for(let /*#double*/x of new Set([1,2])){const /*#numfn0*/f=()=>++x;if(x===1)a=f;else b=f;}return a()*100+b()*10+a();}
function LocalCaptures()/*#double*/{let /*#numfn0*/a=()=>0,/*#numfn0*/b=()=>0;for(const /*#double*/x of new Set([1,2])){let /*#double*/n=x*10;const /*#numfn0*/f=()=>++n;if(x===1)a=f;else b=f;}return a()*100+b();}
function MethodCaptures()/*#double*/{const /*#key*/store={first:{get(){return 0;}},last:{get(){return 0;}}};for(let /*#double*/x of new Set([1,2])){const /*#key*/o={get(){return ++x;}};if(x===1)store.first=o;else store.last=o;}return store.first.get()*100+store.last.get()*10+store.first.get();}
function Entries()/*#double*/{const /*#keymap*/m=new Map();m.set('a',2).set('b',4);let /*#double*/sum=0;for(const [/*#key*/k,/*#double*/v] of m){sum+=v;if(k==='a'){m.set('b',8);m.set('c',10);}}return sum;}
function ResumeEntries()/*#double*/{const /*#keymap*/m=new Map();m.set(1,2).set(3,4);const /*#geniter*/it=m.entries();let /*#double*/sum=0;for(const [/*#key*/k,/*#double*/v] of it){sum+=v;break;}const /*#key*/pair=it.next().value??null;if(pair===null)return -99;return sum+pair[1];}
function SetEntries()/*#double*/{const /*#key*/o={x:3};const /*#keyset*/s=new Set([o]);let /*#double*/sum=0;for(const [/*#key*/a,/*#key*/b] of s.entries()){if(a===b)sum+=a.x;}return sum;}
function EntrySnapshot()/*#double*/{const /*#keymap*/m=new Map();m.set(1,2).set(3,4);const /*#key[]*/snapshot=[...m];m.clear();return snapshot.length;}
function SpreadCustom()/*#double*/{const /*#key*/o={n:0,next(){this.n=this.n+1;return {value:this.n,done:this.n>2};},[Symbol.iterator](){return this;}};const /*#key[]*/a=Array.from(o);return a.length*10+o.n;}
function NestedReturn()/*#double*/{const /*#key*/a={closed:0,next(){return {value:2,done:false};},[Symbol.iterator](){return this;},return(){this.closed=this.closed+1;return {done:true,value:0};},run(){for(const /*#double*/x of this){for(const /*#double*/y of new Set([3])){return x+y;}}return 0;}};const /*#double*/n=a.run();return n*10+a.closed;}
function ArrayKey()/*#double*/{const /*#key*/o={payload:[1,2]};const /*#keymap*/m=new Map();m.set(o.payload,9);o.payload[0]=3;return (m.get(o.payload)??0)+o.payload[0];}
function KeyEffects()/*#double*/{const /*#key*/o={x:0,bad:0};let /*#double*/n=0;o[n++===0?'x':'bad']=++n;return o.x+n;}
function NextCached()/*#double*/{const /*#key*/o={n:0,next(){this.n=this.n+1;return {value:this.n,done:this.n>2};},[Symbol.iterator](){return this;}};const /*#key*/other={next(){return {value:99,done:false};}};let /*#double*/sum=0;for(const /*#double*/x of o){sum+=x;o.next=other.next;}return sum;}
function MutableCallee()/*#double*/{let /*#numfn*/f=(/*#double*/x)=>x+1;const /*#numfn*/other=(/*#double*/x)=>x+100;return f((f=other)(2));}
function CyclicKey()/*#double*/{const /*#key*/o={n:1};o.self=o;const /*#keymap*/m=new Map();m.set(o.self,8);return o.self===o?(m.get(o)??0):-99;}
function AssignFlag(/*#bool*/flag)/*#bool*/{return flag=false;}
function ArrowIterator()/*#double*/{let /*#double*/n=0;const /*#key*/o={next:()=>({value:++n,done:n>2}),[Symbol.iterator](){return this;}};let /*#double*/sum=0;for(const /*#double*/x of o){sum+=x;}return sum;}
function LexicalThis()/*#double*/{const /*#key*/o={n:5,run(){const /*#key*/inner={get:()=>this.n};return inner.get();}};return o.run();}
function SnapshotLoop()/*#double*/{const /*#keymap*/m=new Map();m.set(1,2).set(3,4);const /*#key[]*/snapshot=[...m];m.clear();let /*#double*/sum=0;for(const [/*#key*/k,/*#double*/v] of snapshot){sum+=v;}return sum;}
function ArrayLoopCaptures()/*#double*/{let /*#numfn0*/a=()=>0,/*#numfn0*/b=()=>0;for(const /*#double*/x of [1,2]){const /*#numfn0*/f=()=>x;if(x===1)a=f;else b=f;}return a()*10+b();}
function BoxedNext()/*#double*/{const /*#key*/o={iterator:new Set([2,3]).values()};return o.iterator.next().value??0;}
function DelegatedIterator()/*#double*/{const /*#key*/o={[Symbol.iterator](){return new Set([2,3]).values();}};let /*#double*/sum=0;for(const /*#double*/x of o){sum+=x;}return sum;}
`;
// Only test annotations and declarations are changed; the executable bodies are shared.
const typescript=javascript.replace(/function (\w+)\(\)\/\*#double\*\//g,'export function $1():number')
    .replace('function AssignFlag(/*#bool*/flag)/*#bool*/','export function AssignFlag(flag:boolean):boolean')
    .replaceAll('(/*#double*/x)=>','(x:number)=>')
    .replace(/\/\*#keyset\*\/(\w+)=new Set\(/g,'$1=new Set<unknown>(')
    .replace(/\/\*#[^*]+\*\//g,'').replaceAll('new Map()','new Map<unknown,number>()')
    .replace("const o={length:0,nullable:null,size:4}","const o:{length:number;nullable:null;size:number;extra?:number;missing?:number}={length:0,nullable:null,size:4}")
    .replace('new Set<unknown>([o])','new Set<{x:number}>([o])')
    .replace('function CyclicKey():number{const o={n:1}', 'function CyclicKey():number{const o:{n:number;self?:unknown}={n:1}');
export const sources={javascript,typescript};
export const names=['Objects','Properties','Methods','Custom','BreakClose','ReturnClose','ConstCaptures','MutableCaptures','LocalCaptures','MethodCaptures','Entries','ResumeEntries','SetEntries','EntrySnapshot','SpreadCustom','NestedReturn','ArrayKey','KeyEffects','NextCached','MutableCallee','CyclicKey','ArrowIterator','LexicalThis','SnapshotLoop','ArrayLoopCaptures','BoxedNext','DelegatedIterator'];
export const errors=String.raw`
function ReturnObject()/*#double*/{const /*#key*/o={closed:0,next(){return {value:1,done:false};},[Symbol.iterator](){return this;},return(){this.closed=this.closed+1;return new Map();}};for(const /*#key*/x of o){break;}return o.closed;}
function InvalidStep(/*#key*/trace)/*#double*/{const /*#key*/o={next(){return 1;},[Symbol.iterator](){return this;},return(){trace.closed=trace.closed+1;return {};}};for(const /*#key*/x of o){break;}return 0;}
function BadClose(/*#key*/trace)/*#double*/{const /*#key*/o={next(){return {value:1,done:false};},[Symbol.iterator](){return this;},return(){trace.closed=trace.closed+1;return 5;}};for(const /*#key*/x of o){break;}return 0;}
function BodyFailure(/*#key*/trace)/*#double*/{const /*#key*/o={next(){return {value:1,done:false};},[Symbol.iterator](){return this;},return(){trace.closed=trace.closed+1;return 5;}};for(const /*#key*/x of o){const /*#key*/bad=null;const /*#key*/v=bad.x;}return 0;}
function NextFailure(/*#key*/trace)/*#double*/{const /*#key*/o={next(){const /*#key*/bad=null;return bad.x;},[Symbol.iterator](){return this;},return(){trace.closed=trace.closed+1;return {};}};for(const /*#key*/x of o){break;}return 0;}
function InvalidIterator(/*#key*/trace)/*#double*/{const /*#key*/o={[Symbol.iterator](){return 1;}};for(const /*#key*/x of o){trace.closed=1;break;}return 0;}
function InvalidNext(/*#key*/trace)/*#double*/{const /*#key*/o={next:1,[Symbol.iterator](){return this;},return(){trace.closed=1;return {};}};for(const /*#key*/x of o){break;}return 0;}
function InvalidPair(/*#key*/trace)/*#double*/{const /*#key*/o={next(){return {value:{'0':1,'1':2},done:false};},[Symbol.iterator](){return this;},return(){trace.closed=trace.closed+1;return {};}};for(const [/*#key*/a,/*#key*/b] of o){break;}return 0;}
`;
export const errorNames=['InvalidStep','BadClose','BodyFailure','NextFailure','InvalidIterator','InvalidNext','InvalidPair'];
