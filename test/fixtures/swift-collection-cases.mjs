import { int32Values } from './numeric-cases.mjs';
export const methods = {};
export const calls = [];
const add = (name, body) => { methods[name] = 'function()/*#value*/{' + body + '}'; calls.push([name, []]); };
add('Utf16Literal', 'const /*#string*/s="A\\0µ😀\\uD800x\\uDC00";return [s,s.length,s[3],s[4],s[99],s.charCodeAt(3),s.codePointAt(3),s.at(-1),s.charAt(99),s.charCodeAt(99)];');
add('Utf16Construct', 'return [String.fromCharCode(0,65,0xD800,0xDC00,0xD800,-1,65536),String.fromCodePoint(0,65,0x1F600,0xD800)];');
add('TextCompare', 'return ["é"==="e\\u0301","😀"<"\\uE000","\\uD800"==="\\uD800","a"+"\\0",typeof "x",typeof missing];');
add('ConcatCoercion', 'return ["x"+0,"x"+-0,"x"+true,"x"+null,"x"+undefined,"x"+NaN,"x"+Infinity,""+1e20,""+1e-7,""+1e-6,""+1e21,1+"2","1"==1,"1"===1];');
add('StringTrim', 'const /*#string*/s="\\uFEFF\\t x\\0 \\u3000";return [s.trim(),s.trimStart(),s.trimEnd(),"x".repeat(3),"".repeat(100),"a".concat("b",3,null)];');
add('StringSplit', 'return ["a--b--".split("--"),"😀\\uD800".split(""),"abc".split(undefined),"abc".split("",2),"".split(""),"".split("x"),"a".split("a",0)];');
add('StringIteration', 'const /*#value[]*/out=[];for(const /*#string*/c of "A😀\\uD800\\0"){out.push(c);}return [out,[..."A😀"],Array.from("😀")];');
add('ArrayAlias', 'const /*#double[]*/a=[1,2];const /*#double[]*/b=a;b[0]=7;return [a,b,a===b,a===a.slice(),a.slice()];');
add('ArrayNested', 'const /*#int[]*/row=[1];const /*#int[][]*/a=[row,row];a[0][0]=4;a.push([8]);return [a,a[0]===a[1],row];');
add('ArrayOrder', 'const /*#double[]*/a=[5,9];let /*#double*/i=0;const /*#double*/x=(a[i++]+=(a[0]=10));const /*#double*/y=a[i++]++;return [a,i,x,y];');
add('ArrayRebind', 'let /*#double[]*/a=[1];const /*#double[]*/old=a;const /*#double*/x=(a[0]+=(a=[9],3));return [old,a,x];');
add('ArrayPushShift', 'const /*#value[]*/a=[];const /*#double*/empty=a.unshift();const /*#double*/n=a.push(3,4);const /*#double*/m=a.unshift(1,2);return [empty,n,m,a.shift(),a.pop(),a,a.pop(),a.pop(),a.pop()];');
add('ArraySparse', 'const /*#value[]*/a=[,undefined,3];a[5]=7;const /*#value[]*/b=a.slice();delete a[2];a.length=8;return [a,b,Object.keys(a),Object.hasOwn(a,0),Object.hasOwn(a,1),a.includes(undefined),a.indexOf(undefined),[...a],a.join("|")];');
add('ArrayShrink', 'const /*#value[]*/a=[1,2,3];const /*#value[]*/b=a;a.length=1;a.length=3;return [a,b,Object.keys(a),a[-1],a["01"],a[-0],a["-0"]];');
add('ArraySplice', 'const /*#value[]*/a=[0,,2,3];const /*#value*/removed=a.splice(1,2,"x","y");return [a,removed,a.splice(),a.splice(-1),a];');
add('ArrayConcat', 'const /*#value[]*/a=[1,,3];const /*#value[]*/b=a.concat([4,5],6);return [a,b,b.reverse(),b===b.reverse(),b.fill(8,1,3)];');
add('ArrayIteration', 'const /*#value[]*/a=[1,2];const /*#value[]*/out=[];for(const /*#value*/x of a){out.push(x);if(x===1)a.push(3);}return [out,Array.from(a.keys()),Array.from(a.values()),Array.from(a.entries()),Array.isArray(a),Array.isArray("x")];');
add('ListQueueStack', 'const /*#List<int>*/l=[1];const /*#Queue<int>*/q=[];const /*#Stack<int>*/s=[];l.push(2);q.push(4,5);s.push(6,7);return [l,l.indexOf(2),q.shift(),q.shift(),s.pop(),s.pop()];');
add('Dictionary', 'const /*#Dictionary<string,value>*/d={b:2,"10":10,"2":2,a:1};const /*#Dictionary<string,value>*/alias=d;alias.a=4;delete d.b;d.b=5;return [Object.keys(d),Object.values(d),Object.entries(d),d,alias,d===alias,d.size,Object.hasOwn(d,"a"),d.hasOwnProperty("b")];');
add('DictionaryNumeric', 'const /*#Dictionary<int,int[]>*/d={0:[1],2:[3]};const /*#int[]*/a=d[0];a[0]=9;d[4]=[5];return [d,a,d[0]===a,d[99]];');
add('MapBasics', 'const /*#Map*/m=new Map([["a",1],["b",2]]);const /*#Map*/alias=m;const /*#value*/r=m.set("a",3);return [r===m,m.size,m.get("a"),m.get("missing"),m.has("a"),m.delete("b"),m.delete("b"),Array.from(m),alias===m];');
add('MapKeys', 'const /*#Map*/m=new Map();const /*#value[]*/key=[];m.set(NaN,1);m.set(NaN,2);m.set(-0,3);m.set(0,4);m.set(key,5);return [m.size,m.get(NaN),m.get(-0),m.get(key),m.get([]),Array.from(m.keys()),m];');
add('SetBasics', 'const /*#Set*/s=new Set([NaN,NaN,-0,0,1]);const /*#value[]*/a=[];s.add(a);s.add(a);return [s.size,s.has(NaN),s.has([]),s.has(a),s.add(2)===s,Array.from(s.entries()),Array.from(s)];');
add('MapMutationIteration', 'const /*#Map*/m=new Map([[1,10],[2,20]]);const /*#value[]*/out=[];for(const /*#value*/pair of m){out.push(pair);if(pair[0]===1){m.delete(2);m.set(3,30);m.set(1,11);}}return [out,Array.from(m),Array.from(m.values())];');
add('MapClearIterator', 'const /*#Map*/m=new Map([[1,1],[2,2]]);const /*#value*/it=m.keys();m.clear();m.set(3,3);return [Array.from(it),Array.from(it),m.size];');
add('SetMutationIteration', 'const /*#Set*/s=new Set([1,2]);const /*#value[]*/out=[];for(const /*#value*/x of s){out.push(x);if(x===1){s.delete(2);s.add(3);}}return [out,s.size,s.delete(3),s.has(3)];');
add('NullAndUndefined', 'let /*#value[]*/a=null;const /*#value[]*/b=[];return [a??b,null==undefined,null===undefined,typeof null,typeof b,typeof new Map(),b!==null,[]!==[],new Map()!==new Map()];');
add('TypedStringArray', 'const /*#string[]*/s=["x","\\uD800"];const /*#string[]*/t="a|b".split("|");s.push(...t);return [s,s.join(""),s.slice(-2)];');
add('TypedBranch', 'const /*#int[]*/a=true?[1]:[2];const /*#int[]*/b=false?null:a;return [a,b,a===b];');
add('LengthSequence', 'const /*#value[]*/a=[1,2,3];let /*#double*/i=0;a[i++]=i;return [a,i,(a.length=1),a];');
add('TypedResults', 'const /*#string[]*/s=Array.from("😀x");const /*#Dictionary<string,int[]>*/d={a:[1]};d.b=[2];const /*#string[]*/keys=Object.keys(d);return [s,keys,d];');
add('IteratorExhaustion', 'const /*#value[]*/a=[];const /*#value*/it=a.values();const /*#value*/first=Array.from(it);a.push(1);return [first,Array.from(it),Array.from(a)];');
add('LoopControl', 'const /*#value[]*/out=[];for(const /*#double*/x of [1,2,3,4]){if(x===2)continue;if(x===4)break;out.push(x);}return out;');
add('EmptyFill', 'const /*#value[]*/a=[];return a.fill(a);');
add('GenericSpacing', 'const /*#Dictionary<string, int[]>*/a={x:[1]};return a;');
add('DynamicIncrement', 'let /*#value*/x="2";const /*#value[]*/a=["4"];const /*#value*/old=x++;const /*#value*/first=a[0]++;return [old,x,++x,first,a];');
methods.NumberText='function(/*#double*/n)/*#value*/{return [""+n,"x"+n];}';
for(const n of int32Values)calls.push(['NumberText',[n]]);
methods.StringNumber='function(/*#string*/s)/*#value*/{return [+s,s*2,s==0,s===0,""+s];}';
for(const s of ['', ' ', '\uFEFF\u2029', '0xFF', '0Xffffffffffffffff', '0x8000000000000801', '0b111', '0o777', '+0x1', '-0x1', '0x', 'Infinity', '-Infinity', '+Infinity', 'infinity', 'nan', 'inf', '-0', '1e300', '1e-999', '-1e-999', '1e999', '12.3', '.1', '1.', '1_0', '\uD800', '\0', 'NaN'])calls.push(['StringNumber',[s]]);
for(const bits of [52,53,54,63,64,100,1023,1024,1100])for(const delta of [-1n,0n,1n,3n,4095n]){
    const value=(1n<<BigInt(bits))+delta;
    for(const [radix,prefix] of [[16,'0x'],[8,'0o'],[2,'0b']])calls.push(['StringNumber',[prefix+value.toString(radix)]]);
}
methods.StringProbe = 'function(/*#string*/s,/*#double*/n)/*#value*/{return [s.length,s[n],s.charAt(n),s.charCodeAt(n),s.codePointAt(n),s.at(n),s.slice(n),s.substring(n),s.slice(1,n),s.substring(1,n),s.indexOf("x",n),s.lastIndexOf("x",n),s.includes("x",n),s.startsWith("x",n),s.endsWith("x",n)];}';
for (const s of ['', 'x', 'axbxx', '😀x\uD800\0x\uDC00', 'e\u0301x', '\uFEFFx\u2029']) for (const n of [-Infinity, -10, -1.5, -1, -0, 0, .5, 1, 2, 4, 99, Infinity, NaN]) calls.push(['StringProbe', [s,n]]);
methods.ArrayProbe = 'function(/*#double*/n)/*#value*/{const /*#value[]*/a=[1,,NaN,-0,undefined,3];return [a.slice(n),a.slice(1,n),a.at(n),a.includes(undefined,n),a.indexOf(undefined,n),a.includes(NaN,n),a.indexOf(NaN,n),a.lastIndexOf(undefined,n),a.lastIndexOf(undefined)];}';
for (const n of [-Infinity,-99,-2,-1,-0,0,.5,1,3,99,Infinity,NaN]) calls.push(['ArrayProbe',[n]]);
export const runtimeRejected = {
    ArrayCycle: 'function()/*#value*/{const /*#value[]*/a=[];a.push(a);return a;}',
    IndirectCycle: 'function()/*#value*/{const /*#value[]*/a=[];const /*#value[]*/b=[a];a.push(b);return a;}',
    MapCycle: 'function()/*#value*/{const /*#Map*/m=new Map();m.set(m,1);return m;}',
    IteratorCycle: 'function()/*#value*/{const /*#value[]*/a=[];a.push(a.values());return a;}',
    TypedWrite: 'function()/*#value*/{const /*#int[]*/a=[1];a.push(1.5);return a;}',
    LengthRange: 'function()/*#value*/{const /*#value[]*/a=[];a.length=-1;return a;}',
    LengthLimit: 'function()/*#value*/{const /*#value[]*/a=[];a.length=1048577;return a;}',
    InvalidCodePoint: 'function()/*#value*/{return String.fromCodePoint(0x110000);}',
    RepeatRange: 'function()/*#value*/{return "x".repeat(Infinity);}',
    NullRead: 'function()/*#value*/{const /*#value[]*/a=null;return a.length;}'
};
export const rejected = [
    'function()/*#value*/{return /x/u;}',
    'function()/*#value*/{return [1].flatMap(x=>[x]);}',
    'function()/*#value*/{return new WeakMap();}',
    'function()/*#value*/{return {async x(){return 1;}};}',
    'function()/*#value*/{return {__proto__:null};}',
    'function()/*#value*/{return "x".replaceAll(/x/g,"y");}',
    'function()/*#value*/{return "x".toUpperCase();}',
    'function()/*#value*/{return [1]["push"](2);}'
];
export function Encode(value, seen = new Map()) {
    if (value === undefined) return ['undefined'];
    if (value === null) return ['null'];
    if (typeof value === 'boolean') return ['boolean',value];
    if (typeof value === 'string') return ['string',Array.from({length:value.length},(_,i)=>value.charCodeAt(i))];
    if (typeof value === 'number') { const b=Buffer.alloc(8);b.writeDoubleLE(value);return ['number',Number.isNaN(value)?'NaN':b.readBigUInt64LE().toString()]; }
    if (seen.has(value)) return ['ref',seen.get(value)];
    const id=seen.size;seen.set(value,id);
    if (Array.isArray(value)) return ['array',id,Array.from({length:value.length},(_,i)=>Object.hasOwn(value,i)?Encode(value[i],seen):['hole'])];
    if (value instanceof Map) return ['map',id,[...value].map(([k,v])=>[Encode(k,seen),Encode(v,seen)])];
    if (value instanceof Set) return ['set',id,[...value].map(v=>Encode(v,seen))];
    return ['dictionary',id,Object.keys(value).map(k=>[Encode(k,seen),Encode(value[k],seen)])];
}
