const javascript=String.raw`
function PredicateProbe()/*#double*/{const /*#double*/limit=3;const /*#boolfn1*/ok=(/*#double*/x)=>x>limit;const /*#key*/holder={ok};return ok(4)&&!ok(2)&&holder.ok(5)===true?19:0;}
function KeysFn(/*#key[]*/a)/*#key[]*/{return a;}
function Three()/*#double*/{return 3;}
function ArrayViewProbe()/*#double*/{const /*#double[]*/a=[1,2],/*#key[]*/k=KeysFn(a);k[0]=4;return (a===k?10:0)+a[0]+k.length;}
function FunctionViewProbe()/*#double*/{const /*#numfn0*/f=Three;const /*#numfn*/g=ForwardFn(f);return (f===g?10:0)+CallbackUse(g);}
function IdentityArray(/*#double[]*/a)/*#double[]*/{return a;}
function ChangeArray(/*#double[]*/a=[2,3],/*#key*/marker={})/*#double*/{a[0]+=4;return a[0]+a.length;}
function Defaults(/*#double*/a=1,/*#numfn0*/read=()=>a,/*#double*/later=(a=3))/*#numfn0*/{a=5;return read;}
function Counter(/*#double*/n=0,/*#numfn0*/step=()=>++n)/*#numfn0*/{return step;}
function Late(/*#numfn0*/read=()=>a,/*#double*/a=7)/*#numfn0*/{return read;}
function MapUse(/*#nummap*/m=new Map(),/*#numfn*/f=(/*#double*/x)=>x+1)/*#nummap*/{m.set(1,f(4));return m;}
function SetUse(/*#boolset*/s=new Set(),/*#boolfn0*/test=()=>true)/*#boolset*/{s.add(test());return s;}
function CallbackUse(/*#numfn*/f=(/*#double*/x)=>x+2,/*#double*/x=3)/*#double*/{return f(x);}
function ForwardFn(/*#numfn*/f)/*#numfn*/{return f;}
function Plus(/*#double*/x)/*#double*/{return x+1;}
function FunctionIdentity(/*#numfn*/f=(/*#double*/x)=>x,/*#numfn*/g=f)/*#double*/{return f===g?f(4):0;}
function ViewUse(/*#double[]*/a=[1,2],/*#numfn0*/change=()=>++a[0])/*#double*/{change();return a[0];}
function ArrayProbe()/*#double*/{const /*#double[]*/a=[1,2],/*#double[]*/b=IdentityArray(a);return (a===b?10:0)+ChangeArray(a)+a[0];}
function DefaultProbe()/*#double*/{const /*#numfn0*/read=Defaults();return read();}
function CounterProbe()/*#double*/{const /*#numfn0*/a=Counter(),/*#numfn0*/b=Counter();return a()+a()*10+b()*100;}
function LateProbe()/*#double*/{const /*#numfn0*/f=Late();return f();}
function MapProbe()/*#double*/{const /*#nummap*/m=new Map(),/*#nummap*/n=MapUse(m);return (m===n?10:0)+(m.get(1)??0);}
function SetProbe()/*#double*/{const /*#boolset*/s=new Set(),/*#boolset*/r=SetUse(s);return (s===r&&s.has(true))?1:0;}
function CallbackProbe()/*#double*/{const /*#numfn*/f=(/*#double*/x)=>x*2,/*#numfn*/g=ForwardFn(f);return (f===g?10:0)+CallbackUse(f)+FunctionIdentity();}
function FunctionReferenceProbe()/*#double*/{const /*#numfn*/f=Plus;return f===Plus?CallbackUse(f):0;}
function ObjectFunctionProbe()/*#double*/{const /*#numfn*/f=(/*#double*/x)=>x+2;const /*#key*/o={f};return o.f(3)+Reflect.apply(f,o,[4]);}
function DescriptorProbe()/*#double*/{let /*#double*/n=1;const /*#numfn0*/get=()=>n,/*#numfn*/set=(/*#double*/v)=>n=v;const /*#key*/o={};Object.defineProperty(o,'x',{get,set});Reflect.set(o,'x',4);return Reflect.get(o,'x');}
function ViewProbe()/*#double*/{const /*#key*/o={a:[1,2]};return ViewUse(o.a)+o.a[0];}
function RestArrayProbe()/*#double*/{const /*#double[]*/a=[2,3];const /*#key*/o={m(/*#double[]*/a=[],.../*#key*/rest){a[0]+=rest.length;return a[0];}};return o.m(a,4,5)+a[0];}
function MethodClosureProbe()/*#double*/{const /*#key*/o={m(/*#double*/a=2,/*#numfn0*/read=()=>a){a=6;return {read};}};const /*#key*/r=o.m();return r.read();}
function NestedScopeProbe()/*#double*/{const /*#key*/o={m(/*#double*/a=2,/*#key*/inner={get(){return a;},set(/*#double*/x){a=x;}}){inner.set(9);return inner.get();}};return o.m();}
function ComputedClosureProbe()/*#double*/{const /*#key*/o={m(/*#string*/name='x',{[(()=>name)()]:/*#double*/n=4}={}){return n;}};return o.m();}
function IteratorProbe()/*#double*/{const /*#nummap*/m=new Map();m.set(1,2);const /*#numiter*/it=m.values();const /*#key*/o={m(/*#numiter*/it,/*#double*/x=1){return (it.next().value??0)+x;}};return o.m(it)+(it.next().done?10:0);}
function MixedKeysProbe()/*#double*/{const /*#keymap*/m=new Map();const /*#double[]*/a=[],/*#double[]*/b=[];const /*#numfn0*/f=()=>1;m.set(a,2);m.set(f,3);return (m.get(a)??0)+(m.get(b)??0)+(m.get(f)??0);}
function EffectProbe()/*#double*/{let /*#double*/n=0;const /*#keymap*/m=new Map();const /*#double*/v=[++n,m.set('x',2).size,7][2];return n*100+m.size*10+v;}
function ArityProbe()/*#double*/{const /*#key*/o={m(/*#numfn2*/f=(/*#double*/a,/*#double*/b)=>a+b,/*#numfn3*/g=(/*#double*/a,/*#double*/b,/*#double*/c)=>a*b+c){return f(2,3)+g(2,3,4);}};return o.m();}
function AnonymousProbe()/*#double*/{const /*#key*/o={m(/*#double*/a=2,/*#numfn0*/f=function(){return a;}){a=8;return f();}};return o.m();}
`;
const signatures={KeysFn:'(a:unknown[]):unknown[]',IdentityArray:'(a:number[]):number[]',ChangeArray:'(a:number[]=[2,3],marker:unknown={}):number',Defaults:'(a:number=1,read:()=>number=()=>a,later:number=(a=3)):()=>number',Counter:'(n:number=0,step:()=>number=()=>++n):()=>number',Late:'(read:()=>number=()=>a,a:number=7):()=>number',MapUse:'(m:Map<number,number>=new Map<number,number>(),f:(x:number)=>number=(x:number)=>x+1):Map<number,number>',SetUse:'(s:Set<boolean>=new Set<boolean>(),test:()=>boolean=()=>true):Set<boolean>',CallbackUse:'(f:(x:number)=>number=(x:number)=>x+2,x:number=3):number',ForwardFn:'(f:(x:number)=>number):(x:number)=>number',Plus:'(x:number):number',FunctionIdentity:'(f:(x:number)=>number=(x:number)=>x,g:(x:number)=>number=f):number',ViewUse:'(a:number[]=[1,2],change:()=>number=()=>++a[0]):number'};
let typescript=javascript;
for(const[name,signature]of Object.entries(signatures)){const start=typescript.indexOf('function '+name+'('),match=/\/\*#[^*]+\*\/(?=\{)/g;match.lastIndex=start;const token=match.exec(typescript);if(!token)throw Error(name);typescript=typescript.slice(0,start)+'export function '+name+signature+typescript.slice(token.index+token[0].length);}
typescript=typescript.replace(/function (\w+)\(\)\/\*#double\*\//g,'export function $1():number')
 .replaceAll('(/*#double*/x)', '(x:number)').replaceAll('(/*#double*/v)','(v:number)')
 .replace('m(/*#double[]*/a=[],.../*#key*/rest)','m(a:number[]=[],...rest:unknown[])')
 .replace('m(/*#double*/a=2,/*#numfn0*/read=()=>a)','m(a:number=2,read:()=>number=()=>a)')
 .replace('m(/*#double*/a=2,/*#key*/inner={','m(a:number=2,inner={')
 .replace('set(/*#double*/x)','set(x:number)')
 .replace("m(/*#string*/name='x',{[(()=>name)()]:/*#double*/n=4}={})","m(name:string='x',{[(()=>name)()]:n=4}:{[key:string]:number}={})")
 .replace('m(/*#numiter*/it,/*#double*/x=1)','m(it:MapIterator<number>,x:number=1)')
 .replace('m(/*#numfn2*/f=(/*#double*/a,/*#double*/b)=>a+b,/*#numfn3*/g=(/*#double*/a,/*#double*/b,/*#double*/c)=>a*b+c)','m(f:(a:number,b:number)=>number=(a:number,b:number)=>a+b,g:(a:number,b:number,c:number)=>number=(a:number,b:number,c:number)=>a*b+c)')
 .replace('m(/*#double*/a=2,/*#numfn0*/f=function(){return a;})','m(a:number=2,f:()=>number=function(){return a;})')
 .replaceAll('new Map()','new Map<unknown,number>()')
 .replace(/\/\*#key\[\]\*\/(\w+)(?=\s*=)/g,'$1:unknown[]')
 .replace(/\/\*#double\[\]\*\/(\w+)(?=\s*=)/g,'$1:number[]')
 .replace(/\/\*#(numfn0|numfn|nummap|boolset|numiter|keymap)\*\/(\w+)(?=\s*=)/g,(_,type,name)=>name+':'+({numfn0:'()=>number',numfn:'(x:number)=>number',nummap:'Map<number,number>',boolset:'Set<boolean>',numiter:'MapIterator<number>',keymap:'Map<unknown,number>'})[type])
 .replace(/\/\*#[^*]+\*\//g,'');
// Select the precise Map type where it is passed through a typed native bridge.
typescript=typescript.replace(/(const m:Map<number,number>=)new Map<unknown,number>/g,'$1new Map<number,number>');
export const sources={javascript,typescript};
export const names=['ArrayProbe','DefaultProbe','CounterProbe','LateProbe','MapProbe','SetProbe','CallbackProbe','FunctionReferenceProbe','ObjectFunctionProbe','DescriptorProbe','ViewProbe','RestArrayProbe','MethodClosureProbe','NestedScopeProbe','ComputedClosureProbe','IteratorProbe','MixedKeysProbe','EffectProbe','ArityProbe','AnonymousProbe','ArrayViewProbe','FunctionViewProbe','PredicateProbe'];
export const errors=String.raw`
function EarlyTDZ(/*#key*/trace)/*#double*/{const /*#key*/o={m(/*#numfn0*/read=()=>a,/*#double*/x=read(),/*#double*/a=4){return x;}};return o.m();}
function EarlyObjectTDZ(/*#key*/trace)/*#double*/{const /*#key*/o={m(/*#key*/inner={read(){return a;}},/*#double*/x=inner.read(),/*#double*/a=4){return x;}};return o.m();}
function WrongCollection(/*#key*/trace)/*#double*/{const /*#key*/o={m(/*#nummap*/m,/*#double*/x=1){m.set(1,2);return m.size+x;}};return o.m({});}
function WrongFunction(/*#key*/trace)/*#double*/{const /*#key*/o={m(/*#numfn0*/f){return f();}};return o.m({});}
function BodyFailure(/*#key*/trace)/*#double*/{const /*#key*/bad=null;return [bad.x,7][1];}
function EarlyWriteTDZ(/*#key*/trace)/*#double*/{const /*#key*/o={m(/*#numfn0*/write=()=>a=2,/*#double*/x=write(),/*#double*/a=4){return x;}};return o.m();}
function ErrorState(/*#key*/trace)/*#double*/{return 10+trace.closed;}
function ReturnObject()/*#double*/{return 1;}
function AssignFlag(/*#bool*/flag)/*#bool*/{return flag=false;}
`;
export const errorNames=['EarlyTDZ','EarlyObjectTDZ','WrongCollection','WrongFunction','BodyFailure','EarlyWriteTDZ'];

export const cycleFiles = {
    'source.ts': `
        import {Odd as IsOdd, Score as Evaluate} from './rules';
        export function Even(n:number):boolean {
            return n === 0 ? true : IsOdd(n - 1);
        }
        export function CycleRun():number {
            const scores = new Map<string | number, number>();
            const enabled = new Set<boolean>();
            scores.set("1", 11);
            scores.set(1, 7);
            enabled.add(true);
            const limit = 5;
            const above = (x:number, y:number):boolean => x + y > limit;
            const between = (x:number, a:number, b:number):boolean => x >= a && x <= b;
            const bounds = [1, 11];
            return Evaluate(scores, enabled, Even, above, between, bounds, bounds);
        }`,
    'rules.ts': `
        import {Even as IsEven} from './source';
        export function Odd(n:number):boolean {
            return n === 0 ? false : IsEven(n - 1);
        }
        export function Score(scores:ReadonlyMap<string | number, number>, enabled:ReadonlySet<boolean>,
            test:(x:number)=>boolean, above:(x:number,y:number)=>boolean,
            between:(x:number,a:number,b:number)=>boolean, bounds:readonly number[], same:ReadonlyArray<number>):number {
            const a = scores.get("1") ?? 0;
            const b = scores.get(1) ?? 0;
            return enabled.has(test(6)) && !test(5) && above(a,b) && bounds === same && between(b,bounds[0],same[1]) ? a * 10 + b : 0;
        }`
};
