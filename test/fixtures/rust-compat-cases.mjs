// Executable JavaScript is the oracle; explicit casts are a native annotation contract.
export const compatibilityCases=[];
const add=(name,body,expected)=>compatibilityCases.push({name,methods:{Run:'function()/*#double*/{'+body+'}'},expected});
add('VarHoisting','var /*#double*/x=2;if(true){var /*#double*/x=3;}return x;',3);
add('SwitchFallthrough','var /*#double*/x=0;switch(1){case 0:x=9;break;case 1:x+=2;case 2:x+=3;break;default:x=99;}return x;',5);
add('SwitchDefaultMiddle','var /*#double*/x=0;switch(9){case 0:x=9;break;default:x+=2;case 2:x+=3;}return x;',5);
add('SwitchLexical','switch(1){case 1:let /*#double*/x=7;return x;default:return 0;}',7);
add('SwitchContinue','var /*#double*/sum=0;for(var /*#double*/i=0;i<4;i++){switch(i){case 1:continue;default:sum+=i;}}return sum;',5);
add('ArrayCompoundOrder','var /*#double[]*/a=[5,9];var /*#double*/i=0;var /*#double*/x=(a[i++]+=(a[0]=10));return a[0]*100+i*10+x;',1525);
add('ArrayIndexOrder','var /*#double[]*/a=[1,2];var /*#double*/i=0;a[i++]=i;return a[0]*10+i;',11);
add('NestedAssignmentAlias','var /*#double[]*/a=[0];var /*#double[][]*/m=[a,a];m[0][0]|=7;return m[1][0];',7);
add('UIntShift','var /*#uint*/x=4294967295;return x>>>0;',4294967295);
add('Queue','var /*#Queue<int>*/q=[];q.push(2);q.push(3);return q.shift()*10+q.shift();',23);
add('Stack','var /*#Stack<int>*/s=[];s.push(2);s.push(3);return s.pop()*10+s.pop();',32);
add('ListSearch','var /*#List<int>*/s=[2,3,2];return s.indexOf(2)*10+s.indexOf(9);',-1);
add('StringUtf16','var /*#string*/s="µ😀";return s.length;',3);
add('StringConcat','var /*#string*/a="µ";var /*#string*/b=a+"😀";return b=== "µ😀" ? b.length:0;',3);
add('StringIndex','var /*#string*/s="abc";return s[1]==="b"?7:0;',7);
add('NaNMin','var /*#double*/x=Math.min(1,NaN);return x;',NaN);
add('MaxNegativeZero','var /*#double*/x=Math.max(-0,-0);return x;',-0);
add('MinZero','var /*#double*/x=Math.min(0,-0);return x;',-0);
add('LargeIntArithmetic','var /*#int*/a=2147483647;var /*#int*/b=1;return (a+b)|0;',-2147483648);
add('NegativeRemainder','var /*#double*/x=-4;return x%2;',-0);
add('ShortCircuit','var /*#double[]*/a=[0];var /*#bool*/b=false;return (b && ++a[0]>0)?9:a[0];',0);
add('ConditionalReference','var /*#int[]*/a=[1];var /*#int[]*/b=true?a:null;b[0]=7;return a[0];',7);
add('ExplicitCast','var /*#double[]*/a=[3];return /*#(int)*/a[0];',3);
add('NativeBlock',`var /*#double*/x=3;
/*@ONLY_ANY_OF:RUST
x = mu_js::number(x.number()+4.0);
//@END*/
//@ONLY_ANY_OF:JS
x=x+4;
//@END
return x;`,7);
compatibilityCases.push({name:'Defaults',methods:{
    Add:'function(/*#double*/x=2,/*#double*/y=x+3)/*#double*/{return x+y;}',
    Run:'function()/*#double*/{return Add()+Add(undefined,7);}'
},expected:16});
compatibilityCases.push({name:'Rectangular',methods:{
    Read:'function(/*#double[,]*/a,/*#int*/i)/*#double*/{return a[i-1][i+1];}',
    Run:'function()/*#double*/{var /*#double[][]*/a=[[11,22,33],[44,55,66]];return Read(a,1);}'
},expected:33});
