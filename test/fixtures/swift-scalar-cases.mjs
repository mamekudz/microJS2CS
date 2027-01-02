import { methods as numericMethods, calls as numericCalls } from './numeric-cases.mjs';

const excluded = /^(Array|List|Dictionary)/;
export const methods = Object.fromEntries(Object.entries(numericMethods).filter(([name]) => !excluded.test(name)));
Object.assign(methods, {
    Flow: 'function(/*#double*/n)/*#double*/{let /*#double*/sum=0;for(let /*#double*/i=0;i<n;i++){if(i===2)continue;if(i===7)break;sum+=i;}return sum;}',
    DoLoop: 'function(/*#double*/n)/*#double*/{let /*#double*/i=0;let /*#double*/sum=0;do{i++;if(i===2)continue;sum+=i;}while(i<n);return sum;}',
    Switch: 'function(/*#double*/n)/*#double*/{let /*#double*/r=0;switch(n){case 0:r=1;case 1:r+=2;break;default:r=9;case 3:r+=4;}return r;}',
    Nested: 'function(/*#double*/n)/*#double*/{let /*#double*/r=0;for(let /*#double*/i=0;i<n;i++){switch(i){case 1:continue;case 2:break;default:r+=3;}r++;}return r;}',
    SwitchEvaluation: 'function(/*#double*/n)/*#double*/{let /*#double*/c=0;switch(n){case c++:return c;default:c+=4;case c++:return c;}return -1;}',
    Shadow: 'function(/*#double*/n)/*#double*/{let /*#double*/v=3;{let /*#double*/v=n;v++;}return v;}',
    Lazy: 'function(/*#double*/n)/*#double*/{let /*#double*/v=0;const /*#double*/a=n&&(v=3);const /*#double*/b=n||(v=4);return a+b+v;}',
    Conditional: 'function(/*#double*/n)/*#double*/{let /*#double*/v=1;return n?(v++,v+2):(v=4,v*2);}',
    Bool: 'function(/*#bool*/a,/*#bool*/b)/*#bool*/{return a&&!b;}',
    Equality: 'function(/*#double*/n)/*#bool*/{return n===true || n==true;}',
    Uint: 'function(/*#uint*/n)/*#uint*/{return n>>>1;}',
    Signed: 'function(/*#int*/n)/*#int*/{return n>>1;}',
    Redeclare: 'function(/*#double*/n)/*#double*/{var n=7;return n;}',
    Hoist: 'function(/*#double*/n)/*#double*/{if(n){var x=2;}return x+1;}',
    Constants: 'function()/*#double*/{return Math.PI+Math.E;}',
    Pow: 'function(/*#double*/a,/*#double*/b)/*#double*/{return a**b;}',
    Imul: 'function(/*#double*/a,/*#double*/b)/*#double*/{return Math.imul(a,b);}',
    Sin: 'function(/*#double*/a)/*#double*/{return Math.sin(a);}',
    Cos: 'function(/*#double*/a)/*#double*/{return Math.cos(a);}',
    Tan: 'function(/*#double*/a)/*#double*/{return Math.tan(a);}',
    Atan2: 'function(/*#double*/a,/*#double*/b)/*#double*/{return Math.atan2(a,b);}',
    Rng: `function(/*#double*/seed,/*#double*/count)/*#double*/{
        var /*#double*/a=seed|0,b=123456789,c=987654321,d=1,t=0;
        for(var /*#double*/i=0;i<count;i++){
            a|=0;b|=0;c|=0;d|=0;t=(a+b)|0;a=b^(b>>>9);
            b=(c+(c<<3))|0;c=(c<<21)|(c>>>11);d=(d+1)|0;
            t=(t+d)|0;c=(c+t)|0;
        }return (t>>>0)/4294967296;
    }`
});
export const calls = numericCalls.filter(([name]) => !excluded.test(name));
for (const name of ['Flow', 'DoLoop', 'Switch', 'Nested', 'SwitchEvaluation', 'Shadow', 'Lazy', 'Conditional', 'Equality']) {
    for (const n of [0, 1, 2, 3, 5, 10]) calls.push([name, [n]]);
}
calls.push(['Bool', [true, false]], ['Bool', [false, true]], ['Uint', [4294967295]], ['Signed', [-2147483648]]);
calls.push(['Redeclare', [1]], ['Hoist', [0]], ['Hoist', [1]]);
calls.push(['Constants', []]);
for (const a of [-0, 0, -1, 1, 2, -2, Infinity, NaN]) for (const b of [-Infinity, -3, -0.5, 0, 0.5, 3, Infinity, NaN]) calls.push(['Pow', [a, b]], ['Imul', [a, b]]);
for (const a of [-0, 0, -1, 1, Math.PI, -100, Infinity, NaN]) {
    for (const name of ['Sin', 'Cos', 'Tan']) calls.push([name, [a]]);
    for (const b of [-0, 0, 1, -1, Infinity, -Infinity, NaN]) calls.push(['Atan2', [a, b]]);
}
for (const seed of [0, 1, 12345]) {
    for (let n = 1; n <= 256; n++) calls.push(['Rng', [seed, n]]);
    calls.push(['Rng', [seed, 100000]]);
}
export const rejected = [
    'function(/*#string*/s)/*#string*/{return s.toUpperCase();}',
    'function()/*#double*/{return new WeakMap().size;}',
    'function()/*#double*/{const f=async()=>1;return f();}',
    'function(/*#double*/x=1)/*#double*/{return x;}',
    'function()/*#double*/{return Math.random();}',
    'function()/*#double*/{return Math["abs"](-1);}',
    'function()/*#double*/{try{return 1;}catch({message:x=x}){return 2;}}',
    'function()/*#double*/{let x=1;const y=2;y=3;return x;}',
    'function()/*#double*/{let x=x;return x;}',
    'function()/*#double*/{return unknown();}',
    'function()/*#double*/{for(const x in [1])return 1;return 0;}',
    'function()/*#double*/{const x={__proto__:null};return x.size;}'
];
export const runtimeRejected = {
    IntOverflow: 'function()/*#int*/{return 2147483648;}',
    UintNegative: 'function()/*#uint*/{return -1;}',
    IntNan: 'function()/*#int*/{return NaN;}',
    BoolNumber: 'function()/*#bool*/{return 1;}',
    MissingReturn: 'function()/*#double*/{let x=1;}'
};
