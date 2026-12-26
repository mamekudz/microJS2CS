export const methods = {
    While: 'function(/*#double*/n)/*#double*/{let /*#double*/r=0;while(n>0){r+=n;n--;}return r;}',
    For: 'function(/*#double*/n)/*#double*/{let /*#double*/r=0;for(let /*#double*/i=0;i<n;i++){if(i===2)continue;if(i===6)break;r+=i;}return r;}',
    Do: 'function(/*#double*/n)/*#double*/{let /*#double*/r=0;do {r++;if(r<2)continue;n--;}while(n>0&&r<8);return r;}',
    Nested: 'function(/*#double*/n)/*#double*/{let /*#double*/r=0;for(let /*#double*/i=0;i<n;i++){for(let /*#double*/j=0;j<4;j++){if(j===1)continue;if(j===3)break;r++;}}return r;}',
    NoTest: 'function(/*#double*/n)/*#double*/{let /*#double*/r=0;for(;;){r++;if(r>=n)break;}return r;}',
    ForContinue: 'function(/*#double*/n)/*#double*/{let /*#double*/r=0;for(;r<4;r++){continue;}return r+n;}',
    ForReturn: 'function(/*#double*/n)/*#double*/{for(let /*#double*/i=0;i<2;i++){return n+i;}return 0;}',
    DoBreak: 'function(/*#double*/n)/*#double*/{do {{break;}n++;}while(n>0);return n;}',
    Assign: 'function(/*#double*/x)/*#double*/{return (x=2)+(x=3)+x;}',
    Order: 'function(/*#double*/x)/*#double*/{return x+(x=3);}',
    Compound: 'function(/*#double*/x)/*#double*/{return x+=(x=3);}',
    BitOrder: 'function(/*#double*/x)/*#double*/{return x&=(x=3);}',
    BitNested: 'function(/*#double*/x)/*#double*/{return x^=(x|=3);}',
    Post: 'function(/*#double*/x)/*#double*/{return x++ + ++x;}',
    Decrement: 'function(/*#double*/x)/*#double*/{return --x + x--;}',
    ShiftOrder: 'function(/*#double*/x)/*#double*/{return x>>=(x=1);}',
    Short: 'function(/*#double*/x)/*#double*/{let /*#bool*/b=false;let /*#bool*/c=b&&((x=99)>0);return c?0:x;}',
    Select: 'function(/*#double*/x)/*#double*/{return x>0?(x+=2):(x-=2);}',
    BoolAssign: 'function(/*#bool*/b)/*#bool*/{b=!b;return b;}',
    Shadow: 'function(/*#double*/x)/*#double*/{let /*#double*/i=8;for(let /*#double*/i=0;i<3;i++){x+=i;}return x+i;}',
    Shift: 'function(/*#double*/a,/*#double*/b)/*#double*/{return a>>>b;}',
    Left: 'function(/*#double*/a,/*#double*/b)/*#double*/{return a<<b;}',
    Right: 'function(/*#double*/a,/*#double*/b)/*#double*/{return a>>b;}',
    Not: 'function(/*#double*/a)/*#double*/{return ~a;}',
    Int32: 'function(/*#double*/a)/*#double*/{return a|0;}'
};
for (const op of ['+','-','*','/','%','&','|','^','<<','>>','>>>']) {
    methods['AssignOp'+Object.keys(methods).length] = `function(/*#double*/a,/*#double*/b)/*#double*/{return a${op}=b;}`;
}
// Number64 state with explicit JavaScript 32-bit coercion; slot selects the
// result/state component so the scalar ABI needs neither arrays nor callbacks.
export const sfc = `function(/*#double*/a,/*#double*/b,/*#double*/c,/*#double*/d,/*#double*/count,/*#double*/slot)/*#double*/{
    let /*#double*/out=0;
    for(let /*#double*/i=0;i<count;i++){
        let /*#double*/t=(a+b)|0;
        a=b^(b>>>9);
        b=(c+(c<<3))|0;
        c=(c<<21)|(c>>>11);
        d=(d+1)|0;
        t=(t+d)|0;
        c=(c+t)|0;
        out=(t>>>0)/4294967296;
    }
    if(slot===0)return a;
    if(slot===1)return b;
    if(slot===2)return c;
    if(slot===3)return d;
    return out;
}`;
