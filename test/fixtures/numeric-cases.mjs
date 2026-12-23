export const methods = {
    Assignment: 'function(/*#int*/i)/*#double*/{var /*#int*/n=0; while((i=i-1)>0){n++;} return n;}',
    Division: 'function(/*#int*/a,/*#int*/b)/*#double*/{var /*#double*/x=1/2; return x+a/b;}',
    Multiply: 'function(/*#int*/a,/*#int*/b)/*#double*/{return (a*b)|0;}',
    Add: 'function(/*#int*/a,/*#int*/b)/*#double*/{return (a+b)|0;}',
    Store: 'function(/*#int*/a,/*#int*/b)/*#double*/{a=(a+b)|0; return a;}',
    Shift: 'function(/*#double*/a,/*#double*/b)/*#double*/{return a>>>b;}',
    Remainder: 'function(/*#double*/a,/*#double*/b)/*#double*/{return a%b;}',
    Complement: 'function(/*#double*/a)/*#double*/{return ~a;}',
    Ordered: 'function(/*#double*/a)/*#double*/{return Math.max(a=a+1,a=a+1);}',
    Zero: 'function(/*#int*/a)/*#double*/{if(a>0)return Math.max(-0,0);return -0;}',
    EmptyMin: 'function()/*#double*/{return Math.min();}',
    EmptyMax: 'function()/*#double*/{return Math.max();}'
};
for (const name of ['floor', 'ceil', 'trunc', 'abs', 'sign', 'round', 'sqrt']) {
    methods[name + 'Pure'] = `function(/*#double*/a)/*#double*/{return Math.${name}(a);}`;
    methods[name + 'Compat'] = `function(/*#double*/a)/*#double*/{var /*#double*/x=a;return Math.${name}(x);}`;
}
for (const name of ['min', 'max']) {
    methods[name + 'Pair'] = `function(/*#double*/a,/*#double*/b)/*#double*/{return Math.${name}(a,b);}`;
    methods[name + 'Pure'] = `function(/*#double*/a,/*#double*/b)/*#double*/{return Math.${name}(a,b,0);}`;
    methods[name + 'Compat'] = `function(/*#double*/a,/*#double*/b)/*#double*/{var /*#double*/x=a;return Math.${name}(0,x,b);}`;
}
export const sfc = `function(/*#int*/a,/*#int*/b,/*#int*/c,/*#int*/d,/*#int*/count){
    for(var /*#int*/i=0;i<count;i++){
        var /*#int*/t=(a+b)|0;
        a=b^(b>>>9);
        b=(c+(c<<3))|0;
        c=(c<<21)|(c>>>11);
        d=(d+1)|0;
        t=(t+d)|0;
        c=(c+t)|0;
        Emit((t>>>0)/4294967296);
    }
}`;
export const seeds = [[1, 2, 3, 4], [2147483647, -2147483648, -1, 2147483647], [-123456789, 987654321, -1987654321, 42]];
export const calls = [['Assignment', [5]], ['Division', [3, 2]], ['Add', [2147483647, 1]], ['Store', [2147483647, 1]], ['Multiply', [2147483647, 2147483647]], ['Ordered', [1]], ['Zero', [1]], ['Zero', [0]], ['EmptyMin', []], ['EmptyMax', []]];
const values = [0, -0, NaN, Infinity, -Infinity, 0.5, -0.5, -1.5, Number.MIN_VALUE, -Number.MIN_VALUE, 4294967297, -4294967297, 2 ** 53, Number.MAX_VALUE];
for (const value of values) {
    calls.push(['Complement', [value]]);
    for (const count of [0, 1, 31, 32, -1, 33.9, NaN, Infinity]) calls.push(['Shift', [value, count]]);
    for (const divisor of [0, -0, 7, Infinity, NaN]) calls.push(['Remainder', [value, divisor]]);
    for (const name of ['floor', 'ceil', 'trunc', 'abs', 'sign', 'round', 'sqrt']) for (const path of ['Pure', 'Compat']) calls.push([name + path, [value]]);
    for (const name of ['min', 'max']) for (const path of ['Pure', 'Compat', 'Pair']) for (const other of [0, -0, NaN, 1]) calls.push([name + path, [value, other]]);
}
