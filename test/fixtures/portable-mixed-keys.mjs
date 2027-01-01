export const sources={
javascript:String.raw`function Mixed()/*#double*/{const /*#keymap*/m=new Map();m.set(1,10).set(true,20).set("1",30).set(null,40).set(undefined,50).set(-0,60).set(0/0,70).set(0,61).set(0/0,71);return m.size+(m.get(1)??0)+(m.get(true)??0)+(m.get("1")??0)+(m.get(null)??0)+(m.get(undefined)??0)+(m.get(0)??0)+(m.get(0/0)??0);}
function Unicode()/*#double*/{const /*#keymap*/m=new Map();m.set("😀",1).set("\ud83d\ude00",2).set("\ud800",3).set("\ufffd",4).set("é",5).set("e\u0301",6).set("a\0b",7);return m.size+(m.get("😀")??0)+(m.get("\ud800")??0)+(m.get("\ufffd")??0)+(m.get("é")??0)+(m.get("e\u0301")??0)+(m.get("a\0b")??0)+"😀".length+"\ud800".length;}
function Objects()/*#double*/{const /*#key*/a={},/*#key*/b={};const /*#key*/alias=a;const /*#keymap*/m=new Map();m.set(a,4).set(b,5).set(alias,8).set(m,9);return m.has({})?-99:m.size+(m.get(a)??0)+(m.get(b)??0)+(m.get(m)??0);}
function CollectionKeys()/*#double*/{const /*#numset*/s=new Set([1]);const /*#keymap*/m=new Map();m.set(s,7);s.add(2);return m.has(new Set([1,2]))?-99:(m.get(s)??0)+s.size;}
function KeyIterator()/*#double*/{const /*#key*/object={};const /*#keyset*/s=new Set([null,undefined,false,0,"x",object]);const /*#keyiter*/it=s.values();const /*#key*/a=it.next().value??"fallback";const /*#key*/b=it.next().value??"fallback2";const /*#key*/c=it.next().value??true;const /*#key*/d=it.next().value??99;s.delete("x");s.add("new");const /*#key*/e=it.next().value??null;const /*#key*/f=it.next().value??null;return a==="fallback"&&b==="fallback2"&&c===false&&d===0&&e===object&&f==="new"&&it.next().done===true?1:0;}
function Spread()/*#double*/{const /*#keyset*/s=new Set([1,true,"1",{}]);const /*#keyiter*/it=s[Symbol.iterator]();const /*#bool*/same=it[Symbol.iterator]()===it;const /*#key*/first=it.next().value??null;const /*#key[]*/rest=[...it];s.add("later");const /*#key[]*/all=[...s];return rest.length+all.length+(same?1:0)+(it.next().done===true?1:0);}
function LoopMixed()/*#double*/{const /*#keyset*/s=new Set([1,true,"x",{}]);let /*#double*/n=0;for(const /*#key*/k of s){if(k===true)continue;n++;if(n===2)break;}return n;}
function LoopLive()/*#double*/{const /*#numset*/s=new Set([1,2]);const /*#numiter*/it=s.values();let /*#double*/n=0;for(const /*#double*/x of it){n+=x;if(x===1){s.delete(2);s.add(3);}if(x===3)break;}s.add(4);return n+(it.next().value??-99);}
function LoopClear()/*#double*/{const /*#keyset*/s=new Set([1,"x"]);let /*#double*/n=0;for(const /*#key*/k of s){n++;if(k===1){s.clear();s.add("tail");}}return n;}
function StrictKeys()/*#double*/{const /*#key*/n=0/0,/*#key*/one=1,/*#key*/yes=true,/*#key*/nil=null,/*#key*/missing=undefined;return n!==n&&one!==yes&&nil!==missing?1:0;}
function GetOrder()/*#double*/{const /*#keymap*/m=new Map();m.set("a",0);let /*#double*/n=0;const /*#double*/a=m.get(n++===0?"a":"bad")??++n;const /*#double*/b=m.get("missing")??++n;return a+b+n;}
function FromArray()/*#double*/{const /*#double[]*/a=[1,2];const /*#keyset*/s=new Set(a);return s.has(1)&&s.has(2)?s.size:-99;}
function LoopNullish()/*#double*/{const /*#keyset*/s=new Set([null,undefined,0,false]);let /*#double*/n=0;for(const /*#key*/k of s){if(k===null)n+=1;if(k===undefined)n+=2;if(k===0)n+=4;if(k===false)n+=8;}return n;}
function LoopLet()/*#double*/{const /*#numset*/s=new Set([1,2]);let /*#double*/n=0;for(let /*#double*/x of s){x++;n+=x;}return n;}
function LoopOnce()/*#double*/{const /*#numset*/a=new Set([1,2]),/*#numset*/b=new Set([99]);let /*#double*/n=0;const /*#numfn0*/choose=()=>++n;let /*#double*/sum=0;for(const /*#double*/x of (choose()>0?a:b)){sum+=x;}return n*10+sum;}
function LoopReturn()/*#double*/{for(const /*#double*/x of new Set([4,5])){return x;}return -99;}
function Immediate()/*#double*/{let /*#double*/n=1;return ((()=>()=>++n)())()+n;}
function ConditionalCall()/*#double*/{let /*#double*/n=1;const /*#numfn*/a=(/*#double*/x)=>n+=x;const /*#numfn*/b=(/*#double*/x)=>n-=x;return (n++>0?a:b)(n++)+n;}
function StringParam(/*#string*/key)/*#double*/{const /*#keymap*/m=new Map();m.set(key,7);return m.get("😀")??0;}
function UnitsParam(/*#string*/key)/*#double*/{const /*#keymap*/m=new Map();m.set(key,1);return m.get("\ud800")??0;}
function Factory(/*#keymap*/m)/*#numfn0*/{const /*#numiter*/it=m.values();return ()=>it.next().value??-1;}`,
typescript:String.raw`export function Mixed():number{const m=new Map<unknown,number>();m.set(1,10).set(true,20).set("1",30).set(null,40).set(undefined,50).set(-0,60).set(0/0,70).set(0,61).set(0/0,71);return m.size+(m.get(1)??0)+(m.get(true)??0)+(m.get("1")??0)+(m.get(null)??0)+(m.get(undefined)??0)+(m.get(0)??0)+(m.get(0/0)??0);}
export function Unicode():number{const m=new Map<string,number>();m.set("😀",1).set("\ud83d\ude00",2).set("\ud800",3).set("\ufffd",4).set("é",5).set("e\u0301",6).set("a\0b",7);return m.size+(m.get("😀")??0)+(m.get("\ud800")??0)+(m.get("\ufffd")??0)+(m.get("é")??0)+(m.get("e\u0301")??0)+(m.get("a\0b")??0)+"😀".length+"\ud800".length;}
export function Objects():number{const a={},b={};const alias=a;const m=new Map<object,number>();m.set(a,4).set(b,5).set(alias,8).set(m,9);return m.has({})?-99:m.size+(m.get(a)??0)+(m.get(b)??0)+(m.get(m)??0);}
export function CollectionKeys():number{const s=new Set<number>([1]);const m=new Map<object,number>();m.set(s,7);s.add(2);return m.has(new Set([1,2]))?-99:(m.get(s)??0)+s.size;}
export function KeyIterator():number{const object={};const s=new Set<unknown>([null,undefined,false,0,"x",object]);const it=s.values();const a=it.next().value??"fallback";const b=it.next().value??"fallback2";const c=it.next().value??true;const d=it.next().value??99;s.delete("x");s.add("new");const e=it.next().value??null;const f=it.next().value??null;return a==="fallback"&&b==="fallback2"&&c===false&&d===0&&e===object&&f==="new"&&it.next().done===true?1:0;}
export function Spread():number{const s=new Set<unknown>([1,true,"1",{}]);const it=s[Symbol.iterator]();const same=it[Symbol.iterator]()===it;const first=it.next().value??null;const rest=[...it];s.add("later");const all=[...s];return rest.length+all.length+(same?1:0)+(it.next().done===true?1:0);}
export function LoopMixed():number{const s=new Set<unknown>([1,true,"x",{}]);let n=0;for(const k of s){if(k===true)continue;n++;if(n===2)break;}return n;}
export function LoopLive():number{const s=new Set<number>([1,2]);const it=s.values();let n=0;for(const x of it){n+=x;if(x===1){s.delete(2);s.add(3);}if(x===3)break;}s.add(4);return n+(it.next().value??-99);}
export function LoopClear():number{const s=new Set<unknown>([1,"x"]);let n=0;for(const k of s){n++;if(k===1){s.clear();s.add("tail");}}return n;}
export function StrictKeys():number{const n:unknown=0/0,one:unknown=1,yes:unknown=true,nil:unknown=null,missing:unknown=undefined;return n!==n&&one!==yes&&nil!==missing?1:0;}
export function GetOrder():number{const m=new Map<string,number>();m.set("a",0);let n=0;const a=m.get(n++===0?"a":"bad")??++n;const b=m.get("missing")??++n;return a+b+n;}
export function FromArray():number{const a=[1,2];const s=new Set<unknown>(a);return s.has(1)&&s.has(2)?s.size:-99;}
export function LoopNullish():number{let n=0;for(const k of new Set<unknown>([null,undefined,0,false])){if(k===null)n+=1;if(k===undefined)n+=2;if(k===0)n+=4;if(k===false)n+=8;}return n;}
export function LoopLet():number{const s=new Set<number>([1,2]);let n=0;for(let x of s){x++;n+=x;}return n;}
export function LoopOnce():number{const a=new Set<number>([1,2]),b=new Set<number>([99]);let n=0;const choose=()=>++n;let sum=0;for(const x of (choose()>0?a:b)){sum+=x;}return n*10+sum;}
export function LoopReturn():number{for(const x of new Set<number>([4,5])){return x;}return -99;}
export function Immediate():number{let n=1;return ((()=>()=>++n)())()+n;}
export function ConditionalCall():number{let n=1;const a=(x:number)=>n+=x;const b=(x:number)=>n-=x;return (n++>0?a:b)(n++)+n;}
export function StringParam(key:string):number{const m=new Map<string,number>();m.set(key,7);return m.get("😀")??0;}
export function UnitsParam(key:string):number{const m=new Map<string,number>();m.set(key,1);return m.get("\ud800")??0;}
export function Factory(m:Map<unknown,number>):()=>number{const it=m.values();return ()=>it.next().value??-1;}`
};
export const scalarNames=['Mixed','Unicode','Objects','CollectionKeys','KeyIterator','Spread','LoopMixed','LoopLive','LoopClear','StrictKeys','GetOrder','FromArray','LoopNullish','LoopLet','LoopOnce','LoopReturn','Immediate','ConditionalCall'];
