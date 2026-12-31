export const numbers = [NaN, Infinity, -Infinity, -0, 0, 0.1, -0.1, 0.5, -0.5, 0.49999999999999994, -0.5000000000000001, 1, -1, 1.5, -1.5, 2.5, -2.5, Number.MIN_VALUE, -Number.MIN_VALUE, Number.MAX_VALUE, -Number.MAX_VALUE, 4503599627370495.5];
const unary = ['sqrt','round','floor','ceil','trunc','abs','sign'].map(name => ({name, js: `function ${name}(/*#double*/x)/*#double*/ {return Math.${name}(x);}`, ts: `export function ${name}(x: number) {return Math.${name}(x);}`, args: numbers.map(x => [x])}));
const binary = [['min','Math.min(x,y)'],['max','Math.max(x,y)'],['div','x/y'],['select','x < y ? x : y']].map(([name, expression]) => ({name, js: `function ${name}(/*#double*/x, /*#double*/y)/*#double*/{return ${expression};}`, ts: `export function ${name}(x: number, y: number) {return ${expression};}`, args: numbers.flatMap(x => numbers.map(y => [x,y]))}));
export const cases = [...unary, ...binary,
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
