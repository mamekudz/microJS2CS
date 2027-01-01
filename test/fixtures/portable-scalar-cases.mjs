export const numbers = [NaN, Infinity, -Infinity, -0, 0, 0.1, -0.1, 0.5, -0.5, 0.49999999999999994, -0.5000000000000001, 1, -1, 1.5, -1.5, 2.5, -2.5, Number.MIN_VALUE, -Number.MIN_VALUE, Number.MAX_VALUE, -Number.MAX_VALUE, 4503599627370495.5];
const unary = ['sqrt','round','floor','ceil','trunc','abs','sign'].map(name => ({name, js: `function ${name}(/*#double*/x)/*#double*/ {return Math.${name}(x);}`, ts: `export function ${name}(x: number) {return Math.${name}(x);}`, args: numbers.map(x => [x])}));
const binary = [['min','Math.min(x,y)'],['max','Math.max(x,y)'],['div','x/y'],['select','x < y ? x : y']].map(([name, expression]) => ({name, js: `function ${name}(/*#double*/x, /*#double*/y)/*#double*/{return ${expression};}`, ts: `export function ${name}(x: number, y: number) {return ${expression};}`, args: numbers.flatMap(x => numbers.map(y => [x,y]))}));
export const cases = [...unary, ...binary,
    {name:'immediateClosure',js:'function immediateClosure(/*#double*/x)/*#double*/{const /*#double*/offset=3; return (()=>x+offset)();}',ts:'export function immediateClosure(x:number):number{const offset=3; return (()=>x+offset)();}',args:[[1],[-2],[0.5]]},
    {name:'closureArgument',js:'function closureArgument(/*#double*/x)/*#double*/{const /*#double*/offset=3; return ((/*#double*/x)=>x+offset)(x*2);}',ts:'export function closureArgument(x:number):number{const offset=3; return ((x:number)=>x+offset)(x*2);}',args:[[1],[-2],[0.5]]},
    {name:'closureOrder',js:'function closureOrder(/*#double*/x)/*#double*/{return ((/*#double*/a,/*#double*/b)=>a-b+x)(x*2,x+1);}',ts:'export function closureOrder(x:number):number{return ((a:number,b:number)=>a-b+x)(x*2,x+1);}',args:[[1],[-2],[0.5]]},
    {name:'arrayLength',js:'function arrayLength(/*#double*/x)/*#double*/{const /*#double[]*/a=[x,2,3]; const /*#double[]*/b=a; return b.length;}',ts:'export function arrayLength(x:number):number{const a=[x,2,3]; const b=a; return b.length;}',args:[[1],[-2],[0.5]]},
    {name:'emptyArrayLength',js:'function emptyArrayLength()/*#double*/{const /*#double[]*/a=[]; return a.length;}',ts:'export function emptyArrayLength():number{const a:number[]=[]; return a.length;}',args:[[]]},
    {name:'helperArray',js:'function helperArray(/*#double[]*/x)/*#double*/{return x.length;}',ts:'export function helperArray(x:number[]):number{return x.length;}',args:[[[]],[[1,2,3]]]},
    {name:'callArray',js:'function callArray(/*#double*/x)/*#double*/{return [x,2].length;}',ts:'export function callArray(x:number):number{return helperArray([x,2]);}',args:[[1],[-2]]},
    {name:'helperScalar',js:'function helperScalar(/*#double*/x)/*#double*/{return x*2;}',ts:'export function helperScalar(x:number):number{return x*2;}',args:[[1],[-2],[0.5]]},
    {name:'callScalar',js:'function callScalar(/*#double*/x)/*#double*/{return (x+1)*2;}',ts:'export function callScalar(x:number):number{return helperScalar(x+1);}',args:[[1],[-2],[0.5]]},
    {name:'arrayLiteralIndex',js:'function arrayLiteralIndex(/*#double*/x)/*#double*/{return [x+1,x*2,Math.sqrt(x)][1];}',ts:'export function arrayLiteralIndex(x: number): number {return [x+1,x*2,Math.sqrt(x)][1];}',args:[[1],[-2],[0.5]]},
    {name:'genericScalar',js:'function genericScalar(/*#double*/x)/*#double*/{return x+1;}',ts:'export function genericScalar<T extends number>(x: T): number {return x+1;}',args:[[1],[-2],[0.5]]},
    {name:'literalUnion',js:'function literalUnion(/*#double*/x)/*#double*/{return x+1;}',ts:'type Digit = 1 | 2; export function literalUnion(x: Digit): number {return (x as number)+1;}',args:[[1],[2]]},
    {name:'negativeZero',js:'function negativeZero()/*#double*/{return -0;}',ts:'export function negativeZero() {return -0;}',args:[[]]},
    {name:'overflow',js:'function overflow()/*#double*/{return 1e308*1e308;}',ts:'export function overflow() {return 1e308*1e308;}',args:[[]]},
    {name:'constantRounding',js:'function constantRounding()/*#double*/{return (9007199254740992+1)-9007199254740992;}',ts:'export function constantRounding() {return (9007199254740992+1)-9007199254740992;}',args:[[]]},
    {name:'predicate',js:'function predicate(/*#bool*/x, /*#bool*/y)/*#bool*/{return !x && y || x;}',ts:'export function predicate(x: boolean,y: boolean) {return !x && y || x;}',args:[[true,true],[false,true],[true,false],[false,false]]},
    {name:'shadow',js:'function shadow(/*#double*/x)/*#double*/{const /*#double*/y = x+2; if(x<0) { const /*#double*/y = x-2; return y; } return y;}',ts:'export function shadow(x: number) {const y=x+2; if(x<0){const y=x-2; return y;} return y;}',args:[[-4],[4]]},
    {name:'emptyMin',js:'function emptyMin()/*#double*/{return Math.min();}',ts:'export function emptyMin() {return Math.min();}',args:[[]]},
    {name:'emptyMax',js:'function emptyMax()/*#double*/{return Math.max();}',ts:'export function emptyMax() {return Math.max();}',args:[[]]}
];
export function Encode(value) {
    if (typeof value === 'boolean') return String(value);
    if (Number.isNaN(value)) return 'nan';
    const bytes=Buffer.alloc(8); bytes.writeDoubleBE(value); return bytes.toString('hex');
}
export const expectations = cases.flatMap(c => {const fn=Function('return ('+c.js+')')(); return c.args.map(args => ({name:c.name,args,expected:Encode(fn(...args))}));});
