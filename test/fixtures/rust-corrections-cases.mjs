export const correctionClasses = {
    Example: `class Example {
        constructor(flag) { if (flag) this.optional = 1; this.present = 2; }
        Assign(value) { this.optional = value; return this.present; }
        get size() { return this.present + 5; }
        get length() { this.present++; return null; }
    }`,
    Child: `class Child extends Example {
        constructor(flag) { super(flag); if (flag) this.child = 3; this.last = 4; }
        Read() { return this.size; }
    }`
};
export const correctionCases = [
    ['OptionalFind', 'const rows=[[4,[40]]];return rows.find(([,ids])=>ids.includes(40,0))?.[0]??7;'],
    ['OptionalSome', 'const object={rays:[{i:1}]};return !object?.rays.some(ray=>ray.i===1);'],
    ['ReverseCopy', 'const entries=new Map([[1,2],[3,4]]);return [...entries].reverse();'],
    ['OwnLength', 'const band={length:30,power:0.4};return band.length;'],
    ['OptionalFindMissing', 'const rows=[[4,[40]]];let calls=0;const key=()=>{calls++;return 0;};return [rows.find(([,ids])=>ids.includes(41,0))?.[key()]??7,calls];'],
    ['OptionalShortCircuit', 'let calls=0;const missing=null;const key=()=>{calls++;return "rays";};const callback=()=>{calls++;return true;};return [missing?.[key()].some(callback),missing?.rays.some(callback),calls];'],
    ['OptionalMissingMethod', 'let calls=0;const object={};const arg=()=>{calls++;return 1;};return [object.missing?.(arg()),object.rays?.some(arg),calls];'],
    ['OptionalOnce', 'let receivers=0;let keys=0;let factories=0;let predicates=0;const get=()=>{receivers++;return {rays:[{i:1},{i:2}]};};const key=()=>{keys++;return "rays";};const callback=()=>{factories++;return ray=>{predicates++;return ray.i===1;};};const result=get()?.[key()].some(callback());return [result,receivers,keys,factories,predicates];'],
    ['OptionalReceiver', 'const object={value:7,read:function(){return this.value;}};return [object?.read(),object.read?.()];'],
    ['OptionalCallbackThis', 'const a=[1,2];const receiver={limit:2};return a?.some(function(v){return v===this.limit;},receiver);'],
    ['OptionalArrayMethods', 'const a=[1,2,3];let sum=0;const result=[a?.find(v=>v>1),a?.findIndex(v=>v>1),a?.every(v=>v>0),a?.filter(v=>v>1),a?.map(v=>v*2)];a?.forEach(v=>{sum+=v;});return [result,sum];'],
    ['OptionalFindMutation', 'const a=[,2,3];let count=0;const value=a?.find((v,i)=>{count++;if(i===0){a[1]=7;a.push(9);}return v===7;});return [value,count,a];'],
    ['OptionalSomeMutation', 'const a=[,2,3];let count=0;const result=a?.some((v,i)=>{count++;a.push(9);return v===9;});return [result,count,a];'],
    ['LengthKinds', 'const missing={};return [[1,2].length,"A😀".length,({length:0}).length,({length:null}).length,typeof missing.length,missing?.length,({length:30}).length,({length:undefined}).length];'],
    ['LengthOnce', 'let calls=0;const get=()=>{calls++;return {length:0};};return [get().length,get()?.length,calls];'],
    ['LengthGetter', 'const object=new Example(false);return [object.length,object?.length,object["length"],object.present];'],
    ['ReverseIdentity', 'const a=[1,2,3];const alias=a;const result=a.reverse();return [a,alias,result===a,result===alias];'],
    ['ReverseSparse', 'const a=[,undefined,3,,5];const result=a.reverse();return [result===a,a,Object.keys(a),Object.hasOwn(a,1),Object.hasOwn(a,3)];'],
    ['ReverseEmptySingle', 'const a=[];const b=[4];return [a.reverse()===a,a,b.reverse()===b,b];'],
    ['ReverseMapIdentity', 'const value={x:2};const map=new Map([[1,value],[3,4]]);const copy=[...map];const first=copy[0];const result=copy.reverse();first[0]=9;value.x=7;return [result===copy,copy[1]===first,copy[1][1]===value,[...map],copy];'],
    ['ReverseOnce', 'let calls=0;let args=0;const a=[1,2];const get=()=>{calls++;return a;};const arg=()=>{args++;return 9;};const result=get().reverse(arg());return [calls,args,result===a,a];'],
    ['ReverseOptionalComputed', 'const a=[1,2,3];const key="reverse";return [a?.[key]()===a,a,a[key]()===a,a];'],
    ['UnshiftEmpty', 'const a=[];return [a.unshift(),a.unshift(7),a];'],
    ['UnshiftOrder', 'const a=[3,4];const alias=a;const n=a.unshift(1,2);return [n,a,alias===a,alias];'],
    ['UnshiftSpread', 'const a=[4];return [a.unshift(...[1,2],3),a];'],
    ['UnshiftSparse', 'const a=[,3];const n=a.unshift(undefined,1);return [n,a,Object.keys(a),Object.hasOwn(a,2)];'],
    ['UnshiftComputed', 'const a=[2];const key="unshift";return [a[key](1),a];'],
    ['UnshiftEvaluation', 'const a=[3];let calls=0;const get=()=>{calls++;return a;};const value=()=>{calls++;a.push(4);return 1;};const n=get().unshift(value(),2);return [n,calls,a];'],
    ['UnshiftIdentity', 'const a=[];const item={x:1};a.unshift(item,a);item.x=2;return [a.length,a[0].x,a[0]===item,a[1]===a];'],
    ['ConditionalKeys', 'const object=new Example(false);return Object.keys(object);'],
    ['ExecutedKeys', 'const object=new Example(true);return Object.keys(object);'],
    ['OwnPresence', 'const object=new Example(false);return [Object.hasOwn(object,"optional"),object.hasOwnProperty("optional"),Object.hasOwn(object,"present"),typeof object.optional];'],
    ['LateAssignment', 'const object=new Example(false);const result=object.Assign(9);return [Object.keys(object),Object.hasOwn(object,"optional"),object.optional,result];'],
    ['Inheritance', 'const object=new Child(false);return [Object.keys(object),Object.hasOwn(object,"optional"),Object.hasOwn(object,"child"),object.Read()];'],
    ['InheritanceExecuted', 'const object=new Child(true);return [Object.keys(object),object.Read()];'],
    ['Descriptor', 'const object=new Example(false);Object.defineProperty(object,"optional",{value:8,writable:true,enumerable:false,configurable:true});object.optional=9;return [Object.keys(object),Object.hasOwn(object,"optional"),object.optional];'],
    ['DynamicMissingSize', 'const object={};return typeof object.size;'],
    ['DynamicOwnSize', 'const object={size:12};return [object.size,object["size"],typeof object.size];'],
    ['DynamicSizeGetter', 'const object=new Example(false);return [object.size,object["size"]];'],
    ['MapSetSize', 'const map=new Map();const set=new Set();map.set("a",1);map.set("b",2);set.add(3);return [map.size,map["size"],set.size,set["size"],typeof ({}).size];'],
    ['OptionalIncludesDefault', 'const o={items:[1,2]};return o.items?.includes(2);'],
    ['SearchAnnotated', 'const /*#double[]*/a=[3,2,3];return [a?.includes(2),a?.indexOf(3,1),a.at?.()];'],
    ['SearchHoles', 'const a=[,5,undefined];return [a.includes(),a.indexOf(),a?.includes(undefined),a?.indexOf(undefined),a.at()];'],
    ['SearchNegativeFraction', 'const a=[4,5];return [a.slice(-0.2),a.includes(4,-0.2),a.indexOf(4,-0.2),a.at(-0.2)];'],
    ['SearchDefaults', 'const a=[3,undefined,3];return [a.includes(),a?.includes(),a.indexOf(),a?.indexOf(),a.at(),a?.at(),a.at(undefined),a.includes(3,undefined)];'],
    ['SearchOffsets', 'const a=[3,2,3];return [a.indexOf(3,1),a?.indexOf(3,-1),a.indexOf(3,-0.5),a.includes(3,-0.5),a?.includes(2,-1),a.indexOf(3,3),a.at(-1),a?.at(9)];'],
    ['SearchEquality', 'const a=[0/0,0];return [a.includes(0/0),a?.indexOf(0/0),a.indexOf(-0),a.includes(0,1/0),a.indexOf(0,-1/0)];'],
    ['SearchOnce', 'let calls=0;const pos=()=>{calls++;return 1;};const a=[2,2];const missing=null;return [a.indexOf(2,pos()),a?.indexOf(2,pos()),missing?.includes(2,pos()),calls];'],
    ['SearchTyped', 'const a=new Uint8Array([9,7,9]);return [a.includes(7),a.indexOf(9,1),a.at(),a.at(-1)];'],
    ['SearchString', 'const o={s:"abcabc"};return [o.s?.includes("bc"),o.s?.indexOf("b",2)];'],
    ['SequenceDefaults', 'const a=[4,5,6];return [a?.slice(),a?.join(),a?.splice(),a?.fill(8),a];'],
    ['SizeReceiverOnce', 'let count=0;const get=()=>{count++;return {size:4};};const size=get().size;return [size,count];']
].map(([name, body]) => ({ name, source: 'function ' + name + '(){' + body + '}' }));
export const correctionThrows = {
    OptionalNullMiddle: 'function OptionalNullMiddle(){const object={rays:null};return object?.rays.some(v=>true);}',
    OptionalNonCallable: 'function OptionalNonCallable(){const object={method:3};return object.method?.();}',
    OptionalInvalidPredicate: 'function OptionalInvalidPredicate(){const a=[];return a?.some(null);}',
    OptionalGrouped: 'function OptionalGrouped(){const object=null;return (object?.rays).some(v=>true);}',
    SyntaxThrow: 'function SyntaxThrow(){throw new SyntaxError("invalid room");}',
    SyntaxCallThrow: 'function SyntaxCallThrow(){throw SyntaxError("invalid room");}'
};
export function CorrectionOracle() {
    return Function(Object.values(correctionClasses).join('\n') + '\n' + correctionCases.map(c => c.source).join('\n') + '\nreturn [' + correctionCases.map(c => 'JSON.stringify(' + c.name + '())').join(',') + '];')();
}
