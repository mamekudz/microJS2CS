export const correctionClasses = {
    Example: `class Example {
        constructor(flag) { if (flag) this.optional = 1; this.present = 2; }
        Assign(value) { this.optional = value; return this.present; }
        get size() { return this.present + 5; }
    }`,
    Child: `class Child extends Example {
        constructor(flag) { super(flag); if (flag) this.child = 3; this.last = 4; }
        Read() { return this.size; }
    }`
};
export const correctionCases = [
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
    ['SizeReceiverOnce', 'let count=0;const get=()=>{count++;return {size:4};};const size=get().size;return [size,count];']
].map(([name, body]) => ({ name, source: 'function ' + name + '(){' + body + '}' }));
export const correctionThrows = {
    SyntaxThrow: 'function SyntaxThrow(){throw new SyntaxError("invalid room");}',
    SyntaxCallThrow: 'function SyntaxCallThrow(){throw SyntaxError("invalid room");}'
};
export function CorrectionOracle() {
    return Function(Object.values(correctionClasses).join('\n') + '\n' + correctionCases.map(c => c.source).join('\n') + '\nreturn [' + correctionCases.map(c => 'JSON.stringify(' + c.name + '())').join(',') + '];')();
}
