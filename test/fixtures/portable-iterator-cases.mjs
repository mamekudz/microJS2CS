export const sources={
javascript:`function BooleanKeys()/*#double*/{const /*#boolmap*/m=new Map();m.set(true,4).set(false,7);const /*#boolmap*/alias=m;return (m.get(true)??99)+(m.get(false)??99)+(alias===m?1:0);}
function BooleanLive()/*#double*/{const /*#boolset*/s=new Set([false,true,false]);const /*#booliter*/it=s.values();const /*#bool*/first=it.next().value??true;s.delete(true);s.add(true);const /*#bool*/second=it.next().value??false;s.clear();s.add(false);const /*#bool*/third=it.next().value??true;const /*#bool*/done=it.next().done===true;s.add(true);return !first&&second&&!third&&done&&it.next().done===true?1:0;}
function NumericLive()/*#double*/{const /*#nummap*/m=new Map();m.set(1,10).set(2,20);const /*#numiter*/it=m.values();const /*#double*/first=it.next().value??-99;m.set(2,25);m.delete(1);m.set(1,15);const /*#double*/second=it.next().value??-99;const /*#double*/third=it.next().value??-99;const /*#bool*/done=it.next().done===true;m.set(3,30);return first+second+third+(done&&it.next().done===true?1:0);}
function ClearLive()/*#double*/{const /*#nummap*/m=new Map();m.set(1,10).set(2,20);const /*#numiter*/it=m.keys();const /*#double*/first=it.next().value??-99;m.clear();m.set(3,30);const /*#double*/second=it.next().value??-99;return first+second;}
function Independent()/*#double*/{const /*#numset*/s=new Set([1,2]);const /*#numiter*/a=s.values();const /*#numiter*/b=s.values();const /*#numiter*/alias=a;return (a.next().value??-99)+(alias.next().value??-99)+(b.next().value??-99);}
function Snapshot()/*#double*/{const /*#numset*/s=new Set([1,2,3]);const /*#numiter*/it=s.keys();const /*#double*/v=it.next().value??-99;const /*#double[]*/rest=Array.from(it);s.add(4);return v+rest.length+(it.next().done===true?10:0);}
function Once()/*#double*/{const /*#nummap*/m=new Map();m.set(1,0);const /*#numiter*/it=m.values();let /*#double*/n=0;const /*#double*/a=it.next().value??++n;const /*#double*/b=it.next().value??++n;return a+b+n;}
function BooleanSnapshot()/*#bool[]*/{const /*#boolmap*/m=new Map();m.set(false,0).set(true,1);return Array.from(m.keys());}
function BooleanValues()/*#double*/{const /*#boolmap*/m=new Map();m.set(false,8).set(true,9);const /*#numiter*/it=m.values();return (it.next().value??-99)+(it.next().value??-99);}
function BooleanClosure()/*#double*/{const /*#numset*/s=new Set([1,2]);const /*#numiter*/it=s.keys();const /*#boolfn0*/done=()=>it.next().done===true;const /*#bool*/a=done();const /*#bool*/b=done();return !a&&!b&&done()?1:0;}
function Make()/*#nummap*/{const /*#nummap*/m=new Map();m.set(1,10).set(2,20);return m;}
function Iterator(/*#nummap*/m)/*#numiter*/{return m.keys();}
function Drain(/*#numiter*/it)/*#double[]*/{return Array.from(it);}
function DoneFactory(/*#nummap*/m)/*#boolfn0*/{const /*#numiter*/it=m.keys();return ()=>it.next().done===true;}
function Factory(/*#nummap*/m)/*#numfn0*/{const /*#numiter*/it=m.values();return ()=>it.next().value??-1;}`,
typescript:`export function BooleanKeys():number{const m=new Map<boolean,number>();m.set(true,4).set(false,7);const alias=m;return (m.get(true)??99)+(m.get(false)??99)+(alias===m?1:0);}
export function BooleanLive():number{const s=new Set<boolean>([false,true,false]);const it=s.values();const first=it.next().value??true;s.delete(true);s.add(true);const second=it.next().value??false;s.clear();s.add(false);const third=it.next().value??true;const done=it.next().done===true;s.add(true);return !first&&second&&!third&&done&&it.next().done===true?1:0;}
export function NumericLive():number{const m=new Map<number,number>();m.set(1,10).set(2,20);const it=m.values();const first=it.next().value??-99;m.set(2,25);m.delete(1);m.set(1,15);const second=it.next().value??-99;const third=it.next().value??-99;const done=it.next().done===true;m.set(3,30);return first+second+third+(done&&it.next().done===true?1:0);}
export function ClearLive():number{const m=new Map<number,number>();m.set(1,10).set(2,20);const it=m.keys();const first=it.next().value??-99;m.clear();m.set(3,30);const second=it.next().value??-99;return first+second;}
export function Independent():number{const s=new Set<number>([1,2]);const a=s.values();const b=s.values();const alias=a;return (a.next().value??-99)+(alias.next().value??-99)+(b.next().value??-99);}
export function Snapshot():number{const s=new Set<number>([1,2,3]);const it=s.keys();const v=it.next().value??-99;const rest=Array.from(it);s.add(4);return v+rest.length+(it.next().done===true?10:0);}
export function Once():number{const m=new Map<number,number>();m.set(1,0);const it=m.values();let n=0;const a=it.next().value??++n;const b=it.next().value??++n;return a+b+n;}
export function BooleanSnapshot():boolean[]{const m=new Map<boolean,number>();m.set(false,0).set(true,1);return Array.from(m.keys());}
export function BooleanValues():number{const m=new Map<boolean,number>();m.set(false,8).set(true,9);const it=m.values();return (it.next().value??-99)+(it.next().value??-99);}
export function BooleanClosure():number{const s=new Set<number>([1,2]);const it=s.keys();const done=()=>it.next().done===true;const a=done();const b=done();return !a&&!b&&done()?1:0;}
export function Make():Map<number,number>{const m=new Map<number,number>();m.set(1,10).set(2,20);return m;}
export function Iterator(m:Map<number,number>):MapIterator<number>{return m.keys();}
export function Drain(it:MapIterator<number>):number[]{return Array.from(it);}
export function DoneFactory(m:Map<number,number>):()=>boolean{const it=m.keys();return ()=>it.next().done===true;}
export function Factory(m:Map<number,number>):()=>number{const it=m.values();return ()=>it.next().value??-1;}`
};
export const scalarNames=['BooleanKeys','BooleanLive','NumericLive','ClearLive','Independent','Snapshot','Once','BooleanValues','BooleanClosure'];
