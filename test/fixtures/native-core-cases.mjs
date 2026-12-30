export const nativeCoreCases=[
 {name:'NativeVariants',methods:{Run:'function()/*#double*/{\n/*@ONLY_ANY_OF:CS,UCS\nreturn MuJsCore.Number(7);\n//@END*/\n/*@ONLY_ANY_OF:CPP\nreturn mu_core::Number(7);\n//@END*/\n//@ONLY_ANY_OF:JS\nreturn 7;\n//@END\n}'},expected:7},

 {name:'CheckedCast',body:'let n=/*#(int)*/-3.9;return n;',expected:-3,jsExpected:-3.9},

 {name:'SwitchFallthrough',body:'let n=0;switch(2){case 1:n=1;break;case 2:n=2;default:n+=3;case 4:n+=4;}return n;',expected:9},
 {name:'SwitchCaseOrder',body:'let n=0;let r=0;switch(2){case ++n:r=10;break;default:r=20;break;case ++n:r=30;break;case ++n:r=40;}return r+n;',expected:32},
 {name:'SwitchDefaultMiddle',body:'let n=0;switch(9){case 1:n=1;break;default:n=2;case 3:n+=3;}return n;',expected:5},
 {name:'SwitchNoMatch',body:'let n=7;switch(9){case 1:n=1;}return n;',expected:7},
 {name:'SwitchStrict',body:'let n=0;switch(1){case "1":n=10;break;case 1:n=2;}switch(NaN){case NaN:n+=100;break;default:n+=3;}return n;',expected:5},
 {name:'SwitchOnce',body:'let n=1;let r=0;switch(n++){case 1:r=3;break;default:r=9;}return r*10+n;',expected:32},
 {name:'SwitchContinueLoop',body:'let n=0;for(let i=0;i<4;i++){switch(i){case 1:continue;case 2:break;default:n+=10;}n++;}return n;',expected:23},
 {name:'SwitchNested',body:'let n=0;switch(1){case 1:switch(2){case 2:n=3;break;}n++;break;default:n=9;}return n;',expected:4},
 {name:'SwitchLexicalFallthrough',body:'let n=0;switch(1){case 1:let x=3;case 2:n=x+4;}return n;',expected:7},
 {name:'SwitchOuterDiscriminant',body:'let x=2;let n=0;switch(x){case 2:let x=3;n=x;}return n;',expected:3},
 {name:'ForInOrder',body:'var /*#Dictionary<string,double>*/a={"2":2,b:3,"1":1,a:4};let n=0;for(const k in a)n=n*10+a[k];return n;',expected:1234},
 {name:'ForInDeleteAdd',body:'var /*#Dictionary<string,double>*/a={a:1,b:2,c:3};let n=0;for(let k in a){if(k==="a"){delete a.b;a.d=4;}n=n*10+a[k];}return n;',expected:13},
 {name:'ForInRebind',body:'var /*#Dictionary<string,double>*/a={a:1,b:2};let n=0;for(const k in a){a={z:9};n++;}return n;',expected:2},
 {name:'ForInVar',body:'var /*#Dictionary<string,double>*/a={a:1,b:2};for(var k in a){}return k==="b"?1:0;',expected:1},
 {name:'ForInAssignment',body:'var /*#Dictionary<string,double>*/a={a:1,b:2};var /*#string*/k="";let n=0;for(k in a){if(k==="a")continue;n+=a[k];break;}return n;',expected:2},
 {name:'ForInNull',body:'var /*#Dictionary<string,double>*/a=null;let n=0;for(const k in a)n++;return n;',expected:0},
 {name:'ForInSwitch',body:'var /*#Dictionary<string,double>*/a={a:1,b:2,c:3};let n=0;for(const k in a){switch(k){case "b":continue;default:n+=a[k];}}return n;',expected:4},

 {name:'ShortCircuit',body:'let /*#double*/n=0;var /*#value*/a=null;var /*#double*/x=a??++n;var /*#bool*/b=false&&++n;return x*10+n+(b?100:0);',expected:11},
 {name:'OptionalProperty',body:'var /*#Dictionary<string,value>*/a=null;var /*#double*/n=0;return (a?.[++n]??4)*10+n;',expected:40},
 {name:'OptionalMissing',body:'var /*#Dictionary<string,value>*/a={};return a?.missing??9;',expected:9},
 {name:'Utf16Units',body:'var /*#string*/a="😀x";return a.length*10+(a[0]==="\\ud83d"?1:0);',expected:31},
 {name:'NegativeZero',body:'return Math.min(0,-0);',expected:-0},
 {name:'OrderedBinary',body:'let /*#double*/n=1;return n++*10+n++;',expected:12},
 {name:'OrderedCall',methods:{Read:'function(/*#double*/x,/*#double*/y)/*#double*/{return x*10+y;}'},body:'let /*#double*/n=1;return Read(n++,n++);',expected:12},
 {name:'CompoundPropertyOrder',body:'var /*#double[]*/a=[2,4];let /*#double*/i=0;a[i++]+=(a[0]=7);return i*100+a[0]*10+a[1];',expected:194},
 {name:'ForContinue',body:'let /*#double*/n=0;for(let /*#double*/i=0;i<5;i++){if(i===2)continue;n+=i;}return n;',expected:8},
 {name:'DoContinue',body:'let /*#double*/n=0;let /*#double*/i=0;do{i++;if(i===2)continue;n+=i;}while(i<3);return n;',expected:4},
 {name:'NestedBreak',body:'let /*#double*/n=0;for(let /*#double*/i=0;i<3;i++){for(let /*#double*/j=0;j<4;j++){if(j===2)break;n++;}}return n;',expected:6},
 {name:'ForOfLiveGrowth',body:'var /*#double[]*/a=[1,2];let /*#double*/n=0;for(const x of a){n+=x;if(x===1)a.push(3);}return n;',expected:6},
 {name:'ForOfContinue',body:'var /*#double[]*/a=[1,2,3];let /*#double*/n=0;for(const x of a){if(x===2)continue;n+=x;}return n;',expected:4},
 {name:'CallbackReceiverRebind',body:'var /*#double[]*/a=[1,2];var /*#double[]*/b=a.map(x=>{a=/*#double[]*/[9];return x;});return b[0]*100+b[1]*10+a[0];',expected:129},
 {name:'DictionaryInsertionOrder',body:'var /*#Dictionary<string,double>*/a={x:1,y:2};Object.assign(a,{x:3,z:4});return a.x*100+a.y*10+a.z;',expected:324},
 {name:'SequenceAliasRebind',body:'var /*#double[]*/a=[1];var /*#double[]*/b=a;b=/*#double[]*/[9];a.push(2);return a.length*10+b[0];',expected:29},
 {name:'IncludesFraction',body:'var /*#double[]*/a=[1,2,3];return (a.includes(2,1.9)?10:0)+(a.includes(2,-1.9)?1:0);',expected:10}
].map(c=>({...c,methods:{...c.methods,Run:c.methods?.Run??'function()/*#double*/{'+c.body+'}'}}));
export const nativeCoreFailures={
 ReadonlyClassAssign:'var /*#Item*/a=new Item(3);Object.assign(a,{x:4});return 0;',
 UnknownClassAssign:'var /*#Item*/a=new Item(3);Object.assign(a,{other:4});return 0;',

 SwitchSkippedLexical:'switch(2){case 1:let x=3;case 2:return x;}return 0;',
 SwitchLexicalCase:'switch(2){case x:let x=2;return x;}return 0;',
 SwitchWriteBeforeInit:'switch(2){case 1:let x=3;case 2:x=4;}return 0;',

 NullObject:'const {x}=null;return x;',
 NullSpread:'var /*#double[]*/a=[];var /*#double[]*/b=null;return a.push(...b);',
 InvalidIndex:'var /*#double[]*/a=[1];return a[0.5];',
 IntegerOverflow:'var /*#int*/x=2147483647;x+=1;return x;',
 MapWrongCollection:'var /*#double[]*/a=[1];var /*#double[]*/b=a.map(x=>true);return b.length;'
};
