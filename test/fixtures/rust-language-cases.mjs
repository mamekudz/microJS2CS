// Standalone executable JS oracles. No private game files are required.
export const languageCases=[];
const add=(name,body,expected)=>languageCases.push({name,source:'function()/*#double*/{'+body+'}',expected});
add('ForOf','var /*#double[]*/a=[1,2];var /*#double*/s=0;for(const x of a)s+=x;return s;',3);
add('ForOfControl','var /*#int[]*/a=[1,2,3,4];var /*#double*/s=0;for(let x of a){if(x===2)continue;if(x===4)break;s+=x;}return s;',4);
add('ForOfLiveLength','var /*#List<int>*/a=[1,2];var /*#double*/s=0;for(const x of a){s+=x;if(x===1)a.push(3);}return s;',6);
add('ForOfVar','var /*#int[]*/a=[1,2];for(var x of a){}return x;',2);
add('ForOfAssignment','var /*#int[]*/a=[1,2];var /*#int*/x=0;for(x of a){}return x;',2);
add('ForOfOnce','var /*#double[][]*/a=[[1,2],[9]];var /*#int*/i=0;var /*#double*/s=0;for(const x of a[i++])s+=x;return s*10+i;',31);
add('ForOfNested','var /*#int[]*/a=[1,2];var /*#double*/s=0;for(const x of a)for(const y of a){if(y===1)continue;s+=x*y;}return s;',6);
add('ForOfRebind','var /*#int[]*/a=[1,2];var /*#double*/s=0;for(const x of a){a=[9];s+=x;}return s;',3);
add('ForOfEmpty','var /*#int[]*/a=[];var /*#double*/s=0;for(const x of a)s+=x;return s;',0);
add('ForOfReferenceOrder','var /*#int[]*/a=[1,2];var /*#int[]*/b=[0];for(b[a[0]=0] of a){break;}return b[0];',1);
add('OptionalMember','var /*#Dictionary<string,double>*/a={x:3};return a?.x;',3);
add('OptionalMissing','var /*#Dictionary<string,double>*/a={x:3};return a?.missing??9;',9);
add('OptionalNull','var /*#Dictionary<string,double>*/a=null;return a?.x??9;',9);
add('OptionalSkipKey','var /*#Dictionary<string,double>*/a=null;var /*#int*/i=0;var /*#value*/v=a?.[i++];return i;',0);
add('OptionalNested','var /*#Dictionary<string,value>*/a=null;return a?.b.c??9;',9);
add('OptionalOnce','var /*#Dictionary<string,double>[]*/a=[{x:3}];var /*#int*/i=0;return a[i++]?.x*10+i;',31);
add('OptionalKeyOnce','var /*#int[]*/a=[3];var /*#int*/i=0;return a?.[i++]*10+i;',31);
add('OptionalCallSkip','var /*#value*/f=null;var /*#double*/x=0;f?.(++x);return x;',0);
add('OptionalUndefinedCall','var /*#value*/f=undefined;var /*#double*/x=0;f?.(++x);return x;',0);
add('NullishZero','var /*#double*/a=0;return a??9;',0);
add('NullishFalse','var /*#bool*/a=false;return (a??true)===false?1:0;',1);
add('NullishEmpty','var /*#string*/a="";return (a??"x").length;',0);
add('NullishUndefined','var /*#value*/a=undefined;return a??9;',9);
add('NullishNaN','var /*#double*/a=NaN;return a??9;',NaN);
add('NullishOrder','var /*#double*/i=0;var /*#double*/x=0??++i;var /*#double*/y=null??++i;return x+y+i;',2);
add('AssignAlias','var /*#Dictionary<string,double>*/a={x:3};var /*#Dictionary<string,double>*/b=Object.assign(a,{x:4});return (a===b?10:0)+a.x;',14);
add('AssignOrder','var /*#Dictionary<string,double>*/a={x:3};var /*#int*/i=0;Object.assign(a,{x:++i},{x:++i},null,undefined);return a.x*10+i;',22);
add('AssignSourceAlias','var /*#Dictionary<string,double>*/a={x:1};var /*#Dictionary<string,double>*/b={x:2};Object.assign(a,b,a);return a.x;',2);
add('AssignKeyOrder','var /*#Dictionary<string,double>*/a={};Object.assign(a,{"2":2,"1":1,b:3,a:4});var /*#string*/key="";var /*#double*/n=0;for(key in a)n=n*10+a[key];return n;',1234);
add('AssignArgumentsBeforeCopy','var /*#Dictionary<string,double>*/a={x:1};Object.assign(a,{x:2},{y:a.x});return a.x*10+a.y;',21);
add('SomeArrow','var /*#double[]*/a=[1,2];return a.some(x=>x===2)?1:0;',1);
add('SomeCapture','var /*#double*/limit=1;var /*#double[]*/a=[1,2];return a.some(x=>x>limit)?1:0;',1);
add('SomeShortCircuit','var /*#double[]*/a=[1,2,3];var /*#double*/calls=0;var /*#bool*/r=a.some(x=>++calls===2);return calls*10+(r?1:0);',21);
add('SomeCaptureWrites','var /*#double[]*/a=[1,2,3];var /*#double*/limit=1;var /*#bool*/r=a.some(x=>{limit+=x;return limit>3;});return limit*10+(r?1:0);',41);
add('SomeLengthSnapshot','var /*#int[]*/a=[1,2];var /*#double*/calls=0;a.some(x=>{a.push(9);calls++;return false;});return calls*10+a.length;',24);
add('SomeShrink','var /*#int[]*/a=[1,2,3];var /*#double*/calls=0;a.some(x=>{a.pop();calls++;return false;});return calls*10+a.length;',21);
add('SomeCurrentElement','var /*#int[]*/a=[1,2];return a.some(x=>{a[1]=7;return x===7;})?1:0;',1);
add('SomeIndexArray','var /*#int[]*/a=[3,4];return a.some((x,i,items)=>items===a&&i===1&&x===4)?1:0;',1);
add('SomeEmpty','var /*#int[]*/a=[];return a.some(x=>true)?1:0;',0);
add('NestedPredicates','var /*#int[]*/a=[1,2];return a.some(x=>a.some(y=>x+y===4))?1:0;',1);
add('FilterArrow','var /*#double[]*/a=[1,2,3];var /*#double[]*/b=a.filter(x=>x>1);return b.length;',2);
add('FilterOrder','var /*#int[]*/a=[3,1,2];var /*#int[]*/b=a.filter(x=>x>1);return b[0]*10+b[1];',32);
add('FilterIdentity','var /*#Dictionary<string,double>*/o={x:3};var /*#Dictionary<string,double>[]*/a=[o];var /*#Dictionary<string,double>[]*/b=a.filter(x=>x.x===3);b[0].x=7;return (b[0]===o?10:0)+o.x;',17);
add('FilterOriginalItem','var /*#int[]*/a=[1,2];var /*#int[]*/b=a.filter((x,i)=>{a[i]=9;return true;});return b[0]*10+b[1];',12);
add('FilterBlock','var /*#int[]*/a=[1,2,3];var /*#int[]*/b=a.filter(x=>{let /*#int*/limit=1;if(x>limit)return true;return false;});return b.length;',2);
add('ForOfFiltered','var /*#int[]*/a=[1,2,3];var /*#double*/n=0;for(const x of a.filter(x=>x>1))n+=x;return n;',5);
add('TypedLiteralPredicate','return /*#int[]*/[1,2].some(x=>x===2)?1:0;',1);
add('Power','var /*#double*/x=3;return x**2;',9);
add('PowerAssignment','var /*#double[]*/a=[3];var /*#int*/i=0;a[i++]**=2;return a[0]*10+i;',91);
add('IndexedLoop','var /*#double[]*/a=[1,2];var /*#double*/s=0;for(var /*#int*/i=0;i<a.length;i++)s+=a[i];return s;',3);
add('ObjectLiteral','var /*#Dictionary<string,double>*/a={x:3};return a.x;',3);
add('SquareMultiply','var /*#double*/x=3;return x*x;',9);
add('OptionalIntrinsicRewrite','var /*#int[]*/a=null;var /*#int*/i=0;if(a!==null&&a!==undefined)a.push(++i);a=[];if(a!==null&&a!==undefined)a.push(++i);return a[0]*10+i;',11);
languageCases.push({name:'GlobalBound',source:'function()/*#double*/{return TABLE[0];}',expected:7,options:{rustGlobals:{TABLE:'mu_js::sequence("double[]",vec![mu_js::number(7.0)])'}}});

export const counterSource=`export class Counter {
    constructor(/*#double*/start=2, /*#double*/extra=start+1) {
        this.value=0;
        if(start>0){for(let /*#int*/i=0;i<2;i++)this.value+=start;}
        this.value+=extra;
        this.Init();
    }
    Init(){this.value+=1;}
    Read(/*#double*/bonus=1)/*#double*/{return this.value*bonus;}
    Echo(/*#double*/bonus)/*#double*/{return bonus*2;}
    Configure(){Object.assign(this,{value:11,active:true});}
    AssignIdentity()/*#double*/{return Object.assign(this,{value:7})===this?this.value:0;}
    Predicate()/*#double*/{var /*#int[]*/a=[1,20];return a.some(x=>x>this.value)?1:0;}
    Select()/*#Counter[]*/{var /*#Counter[]*/a=[this];return a.filter(x=>x===this);}
    Copy(/*#Counter*/other){this.value=other.value;this.active=other.active;}
}`;
export const counterTypes={value:'double',active:'bool',start:'double',extra:'double'};

// Small model contract: removal, fixed stone, and transition before scoring.
export const stoneSource=`export class ModelStone {
    constructor(/*#Dictionary<string,value>*/spec){this.spec=spec;this.active=true;}
    Remove(/*#double*/bonus)/*#double*/{this.active=false;return this.spec.points*bonus;}
    Keep(/*#double*/bonus)/*#double*/{return 0;}
    Weaken(/*#double*/bonus)/*#double*/{this.spec=MODELS[this.spec.next];return this.spec.points*bonus;}
    Hit(/*#string*/method,/*#double*/bonus)/*#double*/{return this[method](bonus);}
}`;
export const stoneTypes={spec:'Dictionary<string,value>',active:'bool',MODELS:'Dictionary<string,Dictionary<string,value>>'};
export const models={SIS:{points:50,onBallHit:'Remove',target:true},FXS:{points:0,onBallHit:'Keep',target:false},F1S:{points:60,onBallHit:'Weaken',next:'SIS',target:true}};

export const classCases=[
    {name:'ConstructorDefaults',body:'var /*#Counter*/c=new Counter();return c.Read();',expected:8},
    {name:'ConstructorBranch',body:'var /*#Counter*/c=new Counter(-2,5);return c.Read();',expected:6},
    {name:'OptionalBoundThis',body:'var /*#Counter*/c=new Counter();return c?.Read?.(2);',expected:16},
    {name:'OptionalMethod',body:'var /*#Counter*/c=new Counter();return c.Read?.(2);',expected:16},
    {name:'OptionalMissingMethod',body:'var /*#Counter*/c=new Counter();var /*#int*/i=0;c.missing?.(++i);return i;',expected:0},
    {name:'OptionalNullReceiver',body:'var /*#Counter*/c=null;var /*#int*/i=0;c?.Read(++i);return i;',expected:0},
    {name:'OptionalCallable',body:'var /*#Counter*/c=new Counter();var /*#METH_DOUBLE_DOUBLE*/f=c.Echo;return f?.(2);',expected:4},
    {name:'ClassAssign',body:'var /*#Counter*/c=new Counter();c.Configure();return c.Read()+(c.active?100:0);',expected:111},
    {name:'ClassAssignIdentity',body:'var /*#Counter*/c=new Counter();return c.AssignIdentity();',expected:7},
    {name:'ClassCopyRewrite',body:'var /*#Counter*/a=new Counter();var /*#Counter*/b=new Counter();a.Configure();b.Copy(a);return b.Read()+(b.active?100:0);',expected:111},
    {name:'OptionalCallOrder',body:'var /*#Counter[]*/a=[new Counter()];var /*#int*/i=0;return a[i++]?.Read?.(++i)*10+i;',expected:162},
    {name:'PredicateThis',body:'var /*#Counter*/c=new Counter();return c.Predicate();',expected:1},
    ...['SIS','FXS','F1S'].map(id=>({name:'Dispatch'+id,body:`var /*#ModelStone*/s=new ModelStone(MODELS.${id});var /*#ModelStone*/alias=s;var /*#double*/score=s.Hit(s.spec.onBallHit,3);return score+(s.active?1000:0)+(s===alias?10000:0)+(s.spec===MODELS.SIS?100000:0);`,expected:id==='SIS'?110150:id==='FXS'?11000:111150})),
    {name:'StonePredicates',body:'var /*#ModelStone*/a=new ModelStone(MODELS.SIS);var /*#ModelStone*/b=new ModelStone(MODELS.FXS);var /*#ModelStone[]*/stones=[a,b];var /*#ModelStone[]*/targets=stones.filter(stone=>stone.active&&stone.spec.target);var /*#double*/before=targets.length;targets[0].Remove(3);return before*10+(stones.some(stone=>stone.active&&stone.spec.target)?1:0)+(targets[0]===a?100:0);',expected:110}
];

export function RunLanguageCase(c){return Function('TABLE','return ('+c.source+')();')([7]);}
export function RunClassCase(c){
    const Counter=Function(counterSource.replace('export ', '')+';return Counter;')();
    const MODELS=structuredClone(models);
    const ModelStone=Function('MODELS',stoneSource.replace('export ', '')+';return ModelStone;')(MODELS);
    return Function('Counter','ModelStone','MODELS',c.body)(Counter,ModelStone,MODELS);
}
