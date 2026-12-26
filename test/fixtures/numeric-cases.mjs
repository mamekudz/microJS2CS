export const methods = {
    ToInt32: 'function(/*#double*/a)/*#double*/{return a|0;}',
    Assignment: 'function(/*#int*/i)/*#double*/{var /*#int*/n=0; while((i=i-1)>0){n++;} return n;}',
    Division: 'function(/*#int*/a,/*#int*/b)/*#double*/{var /*#double*/x=1/2; return x+a/b;}',
    Multiply: 'function(/*#int*/a,/*#int*/b)/*#double*/{return (a*b)|0;}',
    Add: 'function(/*#int*/a,/*#int*/b)/*#double*/{return (a+b)|0;}',
    Store: 'function(/*#int*/a,/*#int*/b)/*#double*/{a=(a+b)|0; return a;}',
    Shift: 'function(/*#double*/a,/*#double*/b)/*#double*/{return a>>>b;}',
    ShiftAssignLeft: 'function(/*#double*/a,/*#double*/b)/*#double*/{a<<=b;return a;}',
    ShiftAssignRight: 'function(/*#double*/a,/*#double*/b)/*#double*/{return a>>=b;}',
    ShiftAssignUnsigned: 'function(/*#double*/a,/*#double*/b)/*#double*/{return a>>>=b;}',
    ShiftAssignOrder: 'function(/*#double*/a)/*#double*/{return a>>=(a=1);}',
    ShiftAssignOnce: 'function(/*#double*/a,/*#double*/b)/*#double*/{var /*#double*/r=(a<<=b++);return r+b*100000;}',
    ShiftAssignNested: 'function(/*#double*/a)/*#double*/{return a>>=(a>>=1);}',
    ShiftAssignCollision: 'function(/*#double*/muShiftTemporary0)/*#double*/{var /*#double*/muShiftTemporary1=1;return muShiftTemporary0>>=muShiftTemporary1;}',
    ShiftAssignLoop: 'function(/*#double*/a)/*#double*/{var /*#int*/count=0;while((a>>=1)!==0){count++;}return count;}',
    ShiftAssignInt: 'function(/*#int*/a,/*#double*/b)/*#double*/{return a<<=b;}',
    BitAssignOrder: 'function(/*#double*/a)/*#double*/{return a&=(a=3);}',
    BitAssignNested: 'function(/*#double*/a)/*#double*/{return a^=(a|=3);}',
    BitAssignOnce: 'function(/*#double*/a,/*#double*/b)/*#double*/{var /*#double*/r=(a|=b++);return r+b*100000;}',
    BitAssignInt: 'function(/*#int*/a,/*#double*/b)/*#double*/{return a^=b;}',
    BitAssignCollision: 'function(/*#double*/muShiftTemporary0)/*#double*/{var /*#double*/muShiftTemporary1=3;return muShiftTemporary0&=muShiftTemporary1;}',
    ArrayComputed: 'function(/*#int*/j)/*#double*/{var /*#double[]*/a=[11,22,33];return a[j-1];}',
    ArrayDoubleIndex: 'function(/*#double*/j)/*#double*/{var /*#double[]*/a=[11,22,33];return a[j];}',
    ArrayWrite: 'function(/*#int*/j)/*#double*/{var /*#double[]*/a=[11,22,33];a[j-1]=42;return a[1];}',
    ArrayIndexOnce: 'function(/*#double*/j)/*#double*/{var /*#double[]*/a=[11,22,33];var /*#double*/r=a[j++];return r+j*100;}',
    ArrayNested: 'function(/*#int*/j)/*#double*/{var /*#double[][]*/a=[[11,22],[33,44]];a[j-1][j-1]=55;return a[j-1][j-1];}',
    ListComputed: 'function(/*#int*/j)/*#double*/{var /*#List<double>*/a=[11,22,33];return a[j-1];}',
    DictionaryKey: 'function(/*#double*/j)/*#double*/{var /*#Dictionary<double,double>*/a={1:11};return a[j];}',
    Remainder: 'function(/*#double*/a,/*#double*/b)/*#double*/{return a%b;}',
    Complement: 'function(/*#double*/a)/*#double*/{return ~a;}',
    Ordered: 'function(/*#double*/a)/*#double*/{return Math.max(a=a+1,a=a+1);}',
    Zero: 'function(/*#int*/a)/*#double*/{if(a>0)return Math.max(-0,0);return -0;}',
    EmptyMin: 'function()/*#double*/{return Math.min();}',
    EmptyMax: 'function()/*#double*/{return Math.max();}'
};
for (const [name, op] of [['And','&'],['Or','|'],['Xor','^']]) methods['BitAssign'+name] = `function(/*#double*/a,/*#double*/b)/*#double*/{return a${op}=b;}`;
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
calls.push(['ShiftAssignOrder',[128]],['ShiftAssignOnce',[7,1]],['ShiftAssignNested',[128]],['ShiftAssignCollision',[128]],['ShiftAssignLoop',[1024]],['ShiftAssignInt',[2147483647,1]]);
calls.push(['BitAssignOrder',[14]],['BitAssignNested',[14]],['BitAssignOnce',[7,1]],['BitAssignInt',[2147483647,4294967295]],['BitAssignCollision',[14]],['ArrayComputed',[2]],['ArrayWrite',[2]],['ArrayDoubleIndex',[-0]],['ArrayDoubleIndex',[2]],['ArrayIndexOnce',[1]],['ArrayNested',[2]],['ListComputed',[2]],['DictionaryKey',[1]]);
const values = [0, -0, NaN, Infinity, -Infinity, 0.5, -0.5, -1.5, Number.MIN_VALUE, -Number.MIN_VALUE, 4294967297, -4294967297, 2 ** 53, Number.MAX_VALUE];
// Test both sides of the fast-path boundary and every binary exponent. These
// inputs also exercise the fallback without narrowing an out-of-range double.
export const int32Values = [...values];
for (const boundary of [2 ** 31, 2 ** 32, 2 ** 53, 2 ** 63]) {
    for (const delta of [-2, -1, -0.5, 0, 0.5, 1, 2]) {
        int32Values.push(boundary + delta, -(boundary + delta));
    }
}
const bits = new DataView(new ArrayBuffer(8));
for (let exponent = 0; exponent < 2048; exponent++) {
    // Include a nonzero mantissa to avoid only testing exact powers of two.
    bits.setBigUint64(0, (BigInt(exponent) << 52n) | 0x8123456789abcn, true);
    const value = bits.getFloat64(0, true);
    int32Values.push(value, -value);
}
for (const value of int32Values) calls.push(['ToInt32', [value]]);
for (const value of values) {
    for (const other of values) for (const name of ['BitAssignAnd','BitAssignOr','BitAssignXor']) calls.push([name,[value,other]]);
    calls.push(['Complement', [value]]);
    for (const count of [0, 1, 31, 32, -1, 33.9, NaN, Infinity]) calls.push(['Shift', [value, count]]);
    for (const count of [0, 1, 31, 32, -1, 33.9, NaN, Infinity]) for (const name of ['ShiftAssignLeft','ShiftAssignRight','ShiftAssignUnsigned']) calls.push([name,[value,count]]);
    for (const divisor of [0, -0, 7, Infinity, NaN]) calls.push(['Remainder', [value, divisor]]);
    for (const name of ['floor', 'ceil', 'trunc', 'abs', 'sign', 'round', 'sqrt']) for (const path of ['Pure', 'Compat']) calls.push([name + path, [value]]);
    for (const name of ['min', 'max']) for (const path of ['Pure', 'Compat', 'Pair']) for (const other of [0, -0, NaN, 1]) calls.push([name + path, [value, other]]);
}
