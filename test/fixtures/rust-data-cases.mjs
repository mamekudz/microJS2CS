export const dataCases=[
 ['TypedForms',String.raw`const a=Uint8Array.from(atob("AP+A"),c=>c.charCodeAt(0));const b=Uint32Array.from({length:3},(_,i)=>4294967295+i);return [[...a],[...b],JSON.stringify(a),Array.isArray(a),a.slice(1).length];`],
 ['TypedMap',String.raw`const a=new Uint8Array([255,2]);return [...a.map(x=>x+2)];`],
 ['NumericStrings',String.raw`return [Number("inf"),Number("0b101"),Number(".5"),Number("1."),Number("1e+2"),parseInt("  -0xf!",16),parseInt("12x",10),parseInt("z",36)];`],
 ['CodeTrialForms',String.raw`return [/^[0-9]{4}[0-9A-Z]$/.test("1234A"),/^[0-9]{4}[0-9A-Z]$/.test("123A"),"  abß  ".trim().toUpperCase(),"ΟΣ".toLowerCase()];`],
 ['AssignmentPatterns',String.raw`let a=1,b=2;[a,b]=[b,a];const o={x:3};[o.x,a]=[a,o.x];return [a,b,o.x];`],
 ['LocalFunction',String.raw`const result=add(2);let n=3;function add(x){return x+1;}function later(){return n;}return [result,later()];`],
 ['SpreadCalls',String.raw`const f=(a,b)=>a*10+b;const o={f};return o.f(...[2,3]);`],
 ['TemplateAndSequence','let n=1;return [(n++,n*2),`x${n}`];'],
 ['Code',String.raw`return String(23).padStart(3,"0")+"ABC"[1];`],
 ['Utf16',String.raw`return ["😀".length,"😀".slice(0,1).charCodeAt(0),"abc".charCodeAt(9),"abc".charAt(9)];`],
 ['StringSearch',String.raw`return ["abc".startsWith("b",1),"abc".endsWith("b",2),"abc".includes("",99),"abc".indexOf("c"),"ab".repeat(3)];`],
 ['StringSlice',String.raw`return ["abcdef".slice(-3,-1),"abcdef".substring(4,1),"x".padStart(4,"ab"),"x".padEnd(4,"ab")];`],
 ['Split',String.raw`return ["a//b/".split("/"),"abc".split(""),"abc".split(),"abc".split("",2),"".split("")];`],
 ['OptionalString',String.raw`const o={s:"LASER3"};return [o.s?.startsWith("LASER"),o.no?.startsWith("X")];`],
 ['ArraySplice',String.raw`const a=[1,2,3];const b=a.splice(-2,1,7,8);return [a,b,a.slice(1,-1)];`],
 ['SpliceAll',String.raw`const a=[1,2,3];return [a.splice(1),a];`],
 ['Fill',String.raw`const a=[0,0,0,0];return a.fill(2,1,-1);`],
 ['Join',String.raw`return [[1,null,undefined,[2,3]].join(),[1,2].join(":"),[].join()];`],
 ['Find',String.raw`const a=[{x:1},{x:2}];return [a.find(x=>x.x===2),a.findIndex(x=>x.x===3),a.find(x=>false)];`],
 ['ArrayFrom',String.raw`return [Array.from("😀a"),Array.from({length:3},(_,i)=>i*2),Array.from(new Set([3,1,3]))];`],
 ['Flat',String.raw`return [[1,[2,[3]]].flat(),[1,[2,[3]]].flat(2),[1,2,3].flatMap(x=>x>1?[x,x]:[])];`],
 ['SpreadCollections',String.raw`const m=new Map();m.set("a",1);m.set("b",2);return [[...m],[...m.values()],[...new Set([2,1,2])]];`],
 ['BuiltinCallbacks',String.raw`return [["1","2"].map(Number),[0,1,"",null,"x"].filter(Boolean),[1,2].every(Number.isFinite)];`],
 ['NumberTests',String.raw`return [Number.isFinite("1"),Number.isInteger(2),Number.isSafeInteger(9007199254740992),Number.isNaN(NaN),Number(""),Number(" -12 "),typeof null,typeof undefined];`],
 ['JSONRoundTrip',String.raw`return JSON.parse(JSON.stringify({version:2,systems:[{id:7,position:[1.5,-2]}],visited:[7]}));`],
 ['JSONRules',String.raw`const x={a:undefined,b:()=>3,c:NaN,d:Infinity,e:-0};Object.defineProperty(x,"hidden",{value:3});return [JSON.stringify(x),JSON.stringify([undefined,()=>3,NaN]),JSON.stringify(undefined)===undefined];`],
 ['JSONKeys',String.raw`return JSON.stringify(JSON.parse("{\"b\":1,\"10\":2,\"2\":3,\"b\":4,\"__proto__\":5}"));`],
 ['JSONUnicode',String.raw`return JSON.stringify(JSON.parse("{\"x\":\"\\ud800\\n\\u0000😀\"}"));`],
 ['JSONAlias',String.raw`const p={x:1};return JSON.stringify({a:p,b:p});`],
 ['JSONToJSON',String.raw`const o={x:3,toJSON(key){return {key,x:this.x};}};return JSON.stringify({saved:o});`],
 ['JSONNumbers',String.raw`return JSON.stringify([1e21,1e-7,1e-6,1.2345678901234567,5e-324,-0]);`],
 ['RegexpIds',String.raw`return [/^-?\d+,-?\d+\/\d+$/.test("-2,3/15"),/^-?\d+,-?\d+\/\d+$/.test("2,3/1x"),/^-?\d+,-?\d+\/\d+\/[0-2]$/.test("2,-3/15/2"),/^DI\w+$/.test("DI_ship7")];`],
 ['RegexpCaptures',String.raw`return Array.from("DCS(-12)()(3)".matchAll(/\((-?\d*)\)/g),m=>Number(m[1]));`],
 ['RegexpFields',String.raw`return Array.from("DGST(a)(b c)()".matchAll(/\(([^)]*)\)/g),m=>m[1]);`],
 ['RegexpBytes',String.raw`return "a1B2z".match(/../g);`],
 ['RegexpState',String.raw`const r=/a/g;const a=r.test("aba");const b=r.lastIndex;const c=r.test("aba");const d=r.lastIndex;const e=r.test("aba");return [a,b,c,d,e,r.lastIndex];`],
 ['RegexpEmpty',String.raw`return Array.from("ab".matchAll(/()/g),m=>m[0]);`],
 ['RegexpStartIndex',String.raw`const r=/a/g;r.lastIndex=1;return [Array.from("aba".matchAll(r),m=>m[0]),r.lastIndex];`]
 ,['SparseGrowth',String.raw`const a=[];a[3]=9;const seen=[];a.forEach((v,i)=>seen.push([i,v]));return [a,seen,Object.keys(a),a.map(x=>x+1),a.filter(Boolean),a.reduce((s,x)=>s+x,0),a.reduce((s,x)=>s+x)];`]
 ,['SparseOperations',String.raw`const a=[,1,,3];return [[...a],Array.from(a),a.flat(),[a,[,4]].flat(2),a.slice(),a.splice(0,2),a];`]
 ,['SparseLength',String.raw`const a=[1,2,3];a.length=1;a.length=4;delete a[0];return [a,a.pop(),a.shift(),a,Object.keys(a)];`]
 ,['ArrayConstruction',String.raw`return [new Array(3),new Array("x"),new Array(),new Array(1,2),new Array(3).fill(7),[].pop(),[].shift()];`]
 ,['BigIntFixed',String.raw`const pairs=[[2147483647,2147483647],[-2147483648,2147483647],[-123456789,987654321],[65537,-32769]];return pairs.map(([x,y])=>Number(BigInt.asIntN(32,BigInt(x)*BigInt(y)/65536n)));`]
 ,['BigIntUnary',String.raw`return [String(-123n),String(~123n),!0n,!1n,typeof 1n,Number(BigInt.asIntN(0,1n)),Number(BigInt.asIntN(8,255n)),String(BigInt("-123"))];`]
 ,['WeakMapValues',String.raw`const m=new WeakMap();const a={},b={};m.set(a,3);m.set(b,a);const saved=m.get(b);m.set(a,4);return [m.has(a),m.get(a),saved===a,m.has({}),m.get(1),m.delete(b),m.delete(b),JSON.stringify(m)];`]
 ,['OwnAndDescriptors',String.raw`const x={a:1};Object.defineProperties(x,{b:{value:2,enumerable:true},c:{value:3,enumerable:true}});return [Object.hasOwn(x,"b"),Object.hasOwn(x,"missing"),x.b,x.c,JSON.stringify(x)];`]
 ,['FormalPatterns',String.raw`function f([x,y],{z=4}){return x+y+z;}return f([1,2],{});`]
 ,['HoistedClosure',String.raw`const a=read();let x=7;function read(){return 3;}function later(){return x;}return [a,later()];`]
].map(([name,body])=>({name,source:'function(){'+body+'}',expected:JSON.stringify(Function(body)())}));
export const dataFailures={BadJson:'return JSON.parse("[1,]");',BadLeadingZero:'return JSON.parse("01");',BadEscape:'return JSON.parse("\\\"\\\\x41\\\"");',BadNumber:'return JSON.parse("1.");',BadTrailing:'return JSON.parse("{}x");',BigIntZero:'return 1n/0n;',BigIntJSON:'return JSON.stringify(1n);',BigIntMixed:'return 1n+1;',WeakPrimitive:'const m=new WeakMap();m.set(1,2);',CycleJSON:'const o={};o.self=o;return JSON.stringify(o);'};
