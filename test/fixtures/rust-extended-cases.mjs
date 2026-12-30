export const collectionCases = [
 ['IteratorNext','const /*#value*/s=new Set();s.add(3);const /*#value*/it=s.values();const /*#value*/a=it.next();const /*#value*/b=it.next();s.add(4);return a.value*100+(b.done?10:0)+(it.next().done?1:0);'],
 ['ObjectEntries','const /*#Dictionary<string,double>*/o={b:2,a:3};let n=0;for(const [/*#string*/k,v] of Object.entries(o))n=n*10+v;return n;'],

 ['OptionalDynamicReceiver','const /*#Dictionary<string,value>*/o={n:3,Read(x){return this.n+x;}};return o?.Read?.(4);'],

 ['MethodTableReceiver','const /*#Dictionary<string,value>*/table={Read(x){return this.n+x;}};const /*#Dictionary<string,value>*/state={n:3,read:table.Read};return state.read(4);'],
 ['MethodTableCall','const /*#Dictionary<string,value>*/table={Read(x){return this.n+x;}};const /*#Dictionary<string,value>*/state={n:3};return table.Read.call(state,4);'],
 ['DynamicFunctionCapture','let n=2;const /*#Dictionary<string,value>*/table={Read(x){return this.offset+x+n;}};const /*#Dictionary<string,value>*/state={offset:3,read:table.Read};n=4;return state.read(5);'],

 ['ClosureBlockShadow','let n=2;const f=()=>{let result=n;{let n=9;result+=n;}return result;};n=3;return f()+n;'],
 ['NestedOwnedClosure','let n=2;const f=()=>{return ()=>++n;};const /*#value*/g=f();return g()*10+n;'],

 ['EveryShortCircuit','const /*#double[]*/a=[1,2,3];let n=0;const /*#bool*/b=a.every(x=>{n++;return x<2;});return n*10+(b?1:0);'],
 ['AtRelative','const /*#double[]*/a=[1,2,3];return a.at(-1)+(a.at(9)===undefined?10:0);'],

 ['MapAbsent','const /*#value*/m=new Map();return m.get(1)===undefined?1:0;'],
 ['SetNaN','const /*#value*/s=new Set();s.add(NaN);s.add(NaN);s.add(-0);s.add(0);return s.size*10+(s.has(NaN)?1:0);'],
 ['DescriptorRedefine','const /*#Dictionary<string,value>*/o={};Object.defineProperty(o,"x",{value:3,configurable:true});Object.defineProperty(o,"x",{value:4,enumerable:true});return o.x*10+Object.keys(o).length;'],
 ['ArrayEntriesNested','const /*#double[][]*/a=[[2,3],[4,5]];let n=0;for(const [i,[x,y]] of a.entries())n+=i+x+y;return n;'],

 ['ClosureLaterBinding','const f=()=>x;let x=7;return f();'],
 ['ClosureLoopBindings','const /*#value[]*/f=[];for(let i=0;i<3;i++)f.push(()=>i);return f[0]()*100+f[1]()*10+f[2]();'],
 ['ClosureReturnBool','const f=()=>{return true;};return f()?7:0;'],
 ['OptionalMapCall','const /*#value*/m=new Map();m.set(1,3);return m?.get(1);'],
 ['NullishMapInit','let /*#value*/m=null;(m??=new Map()).set(1,4);return m.get(1);'],
 ['ArrayEntries','let n=0;const /*#double[]*/a=[3,4];for(const [i,x] of a.entries())n=n*10+i+x;return n;'],

 ['Uint16Wrap','const /*#Uint16Array*/a=new Uint16Array(3);a[0]=-1;a[1]=65538;a[2]=3.9;a[0]+=2;return a[0]*100+a[1]*10+a[2];'],
 ['Uint16Copy','const /*#Uint16Array*/a=new Uint16Array(/*#double[]*/[65537,-2]);const /*#Uint16Array*/b=new Uint16Array(a);a[0]=5;return b[0]*100+b[1];'],
 ['Uint16Bounds','const /*#Uint16Array*/a=new Uint16Array(2);a[9]=7;a[-1]=8;return (a[9]===undefined?10:0)+a.length;'],
 ['Uint16Entries','const /*#Uint16Array*/a=new Uint16Array(/*#double[]*/[3,4]);let n=0;for(const [i,x] of a.entries())n=n*10+i+x;return n;'],
 ['Uint16Iterate','const /*#Uint16Array*/a=new Uint16Array(/*#double[]*/[1,2,3]);let n=0;for(const x of a)n=n*10+x;return n;'],
 ['PatternEvery','const /*#double[][]*/a=[[2,3],[4,5]];return a.every(([x,y])=>x<y)?1:0;'],
 ['PatternReduce','const /*#double[][]*/a=[[2,3],[4,5]];return a.reduce((sum,[x,y])=>sum+x*y,0);'],
 ['PatternStored','const f=([x,y=4])=>x+y;return f(/*#double[]*/[3]);'],
 ['ObjectSpread','const /*#Dictionary<string,value>*/a={a:1,b:2};const /*#Dictionary<string,value>*/b={b:3};const /*#Dictionary<string,value>*/c={...a,...null,...b,a:4};return c.a*10+c.b;'],
 ['SpreadDescriptor','const /*#Dictionary<string,value>*/a={a:1};Object.defineProperty(a,"hidden",{value:3});const /*#Dictionary<string,value>*/b={...a};return Object.keys(b).length;'],
 ['SpreadString','const /*#Dictionary<string,value>*/a={..."ab"};return a["1"]==="b"?1:0;'],
 ['ComputedProperty','let n=1;const /*#Dictionary<double,double>*/a={[n++]:n};return a[1]*10+n;'],
 ['Hypot','return Math.hypot(3,4);'],
 ['HypotEmpty','return Math.hypot();'],
 ['HypotInfNan','return Math.hypot(NaN,Infinity);'],
 ['Atan2','return Math.atan2(-0,1);'],
 ['StoredClosure','const f=(x)=>x+1;const /*#Dictionary<string,value>*/o={f};return o.f(2);'],
 ['ClosureMutableCapture','let n=1;const f=(x)=>{n+=x;return n;};const /*#Dictionary<string,value>*/o={f};n=4;return o.f(2)*10+n;'],
 ['ClosureSharedCapture','let n=1;const a=x=>{n+=x;return n;};const b=x=>{n*=x;return n;};const /*#Dictionary<string,value>*/o={a,b};return o.a(2)*10+o.b(4);'],

 ['Descriptor','const /*#Dictionary<string,value>*/o={};Object.defineProperty(o,"value",{value:3});return o.value*10+Object.keys(o).length;'],
 ['DescriptorEnumerable','const /*#Dictionary<string,value>*/o={};Object.defineProperty(o,"x",{value:3,writable:true,enumerable:true});o.x=4;return o.x*10+Object.keys(o).length;'],
 ['DescriptorAssign','const /*#Dictionary<string,value>*/o={};Object.defineProperty(o,"x",{value:3});const /*#Dictionary<string,value>*/copy=Object.assign(/*#Dictionary<string,value>*/{},o);return copy.hasOwnProperty("x")?1:0;'],

 ['MapBasic','const /*#Dictionary<double,double>*/m=new Map();m.set(1,7);return m.get(1);'],
 ['MapNaNZero','const /*#value*/m=new Map();m.set(NaN,3);m.set(-0,2);m.set(0,4);return m.get(NaN)*10+m.get(-0)+m.size;'],
 ['MapIdentity','const /*#Dictionary<string,value>*/a={};const /*#Dictionary<string,value>*/b={};const /*#value*/m=new Map();m.set(a,3);m.set(b,4);return m.get(a)*10+m.get(b);'],
 ['MapLive','const /*#value*/m=new Map();m.set(1,2);m.set(2,3);let n=0;for(const [k,v] of m){n=n*10+v;if(k===1){m.delete(2);m.set(3,4);}}return n;'],
 ['MapReinsert','const /*#value*/m=new Map();m.set(1,2);m.set(2,3);let n=0;for(const [k,v] of m){n=n*10+v;if(k===1){m.delete(2);m.set(2,4);}}return n;'],
 ['MapClearLive','const /*#value*/m=new Map();m.set(1,2);m.set(2,3);let n=0;for(const [k,v] of m){n=n*10+v;if(k===1){m.clear();m.set(3,4);}}return n;'],
 ['SetBasic','const /*#value*/s=new Set();s.add(3);return s.has(3)?1:0;'],
 ['SetOrder','const /*#value*/s=new Set();s.add(3);s.add(1);s.add(3);let n=0;for(const /*#double*/x of s)n=n*10+x;return n*10+s.size;'],
 ['MapValues','const /*#value*/m=new Map();m.set(2,4);m.set(1,3);let n=0;for(const /*#double*/x of m.values())n=n*10+x;return n;'],
 ['SetEntries','const /*#value*/s=new Set();s.add(3);let n=0;for(const [x,y] of s.entries())n+=x+y;return n;'],
 ['ReduceMinimum','const /*#double[]*/a=[3,1,2];return a.reduce((best,n)=>Math.min(best,n));'],
 ['ReduceSeed','const /*#double[]*/a=[3,1,2];return a.reduce((sum,n,i)=>sum+n+i,10);'],
 ['ReduceShrink','const /*#double[]*/a=[3,1,2];return a.reduce((sum,n)=>{a.pop();return sum+n;},0);'],
 ['SortStable','const /*#double[][]*/a=[[2,1],[1,2],[2,3]];a.sort((x,y)=>x[0]-y[0]);return a[0][1]*100+a[1][1]*10+a[2][1];'],
 ['SortIdentity','const /*#double[]*/a=[3,1,2];const /*#double[]*/b=a.sort((x,y)=>x-y);return (a===b?100:0)+a[0]*10+a[2];'],
 ['ForOfPattern','let n=0;for(const [x,y] of /*#double[][]*/[[2,3]])n+=x+y;return n;'],
 ['ForOfPatternDefault','let n=0;for(const [x,y=4] of /*#double[][]*/[[2]])n+=x+y;return n;']
].map(([name,body])=>({name,source:'function()/*#double*/{'+body+'}',expected:Function(body)()}));
export const collectionFailures={ClosureWriteTDZ:'const f=()=>{x=3;};f();let x=7;return 0;',SetGet:'const /*#value*/s=new Set();return s.get(1);',MapAdd:'const /*#value*/m=new Map();m.add(1);return 0;',ClosureTDZ:'const f=()=>x;f();let x=7;return 0;',ReadonlyProperty:'const /*#Dictionary<string,value>*/o={};Object.defineProperty(o,"x",{value:3});o.x=4;return 0;',NonconfigurableProperty:'const /*#Dictionary<string,value>*/o={};Object.defineProperty(o,"x",{value:3});delete o.x;return 0;', EmptyReduce:'const /*#double[]*/a=[];return a.reduce((x,y)=>x+y);',NullIteration:'const /*#double[]*/a=null;for(const x of a){}return 0;'};

export const extendedClassSource='class Child extends Parent {constructor(/*#double*/n){if(n<0)n=-n;super(n);this.x+=2;} Read()/*#double*/{return super.Read()+1;} get code(){return this.x*10;} Handler()/*#value*/{return ()=>this.x;} }';
export const extendedBaseSource='class Parent {constructor(/*#double*/n){this.x=n;} Read()/*#double*/{return this.x;} }';
