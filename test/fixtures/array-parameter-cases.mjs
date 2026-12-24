export const methods = {
    Set: 'function(/*#int[]*/s){s[0]=s[0]+1;}',
    Forward: 'function(/*#int[]*/s){Set(s);}',
    Alias: 'function(/*#int[]*/a,/*#int[]*/b)/*#int*/{a[0]=17;return b[0];}',
    Matrix: 'function(/*#int[][]*/s){s[0][0]=23;}',
    Floating: 'function(/*#double[]*/s){s[0]=-0;}',
    Sfc: `function(/*#int[]*/s)/*#double*/{
        var /*#int*/t=(s[0]+s[1])|0;
        s[0]=s[1]^(s[1]>>>9);
        s[1]=(s[2]+(s[2]<<3))|0;
        s[2]=(s[2]<<21)|(s[2]>>>11);
        s[3]=(s[3]+1)|0;
        t=(t+s[3])|0;
        s[2]=(s[2]+t)|0;
        return (t>>>0)/4294967296;
    }`
};

// Small independent class artifact, including the callback forwarding boundary.
export const artifact = {
    annotatedSource: 'export default function(){function Sample(s){} Sample.prototype.Set=' + methods.Set + ';}',
    metadata: {
        className: 'Sample', types: { s: 'int[]' },
        delegates: { METH_MUTATE: { returnType: 'void', parameters: [{ name: 's', type: 'int[]' }] } }
    }
};
