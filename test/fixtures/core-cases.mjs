// Independent examples for the shared bounded reference-value core contract.
export const coreCases=[];
const add=(name,body,expected)=>coreCases.push({name,methods:{Run:'function()/*#double*/{'+body+'}'},expected});
coreCases.push({name:'ArrayMinimal',methods:{Read:'function(/*#double[]*/items)/*#double*/{const [x,y]=items;return x+y;}',Run:'function()/*#double*/{return Read(/*#double[]*/[1,2]);}'},expected:3});
coreCases.push({name:'ObjectMinimal',methods:{Read:'function(/*#Dictionary<string,value>*/shape)/*#double*/{const {radius,offset}=shape;return radius+offset;}',Run:'function()/*#double*/{return Read(/*#Dictionary<string,value>*/{radius:6,offset:2});}'},expected:8});
coreCases.push({name:'ClosureMinimal',methods:{Read:'function(/*#double*/cx,/*#double*/radius)/*#bool*/{const overlaps=(left,right)=>{const x=cx-Math.max(left,Math.min(cx,right));return x*x<radius*radius;};return overlaps(1,2);}',Run:'function()/*#double*/{return Read(3,2)?1:0;}'},expected:1});
coreCases.push({name:'MapMinimal',methods:{Read:'function(/*#double[]*/shapes)/*#double[]*/{return shapes.map(shape=>shape+1);}',Run:'function()/*#double*/{var /*#double[]*/a=Read(/*#double[]*/[50,51,52]);return a[0]*10000+a[1]*100+a[2];}'},expected:515253});
coreCases.push({name:'SpreadMinimal',methods:{Read:'function(/*#double[]*/items,/*#double[]*/pieces)/*#double*/{items.push(...pieces);return items.length;}',Run:'function()/*#double*/{var /*#double[]*/a=[1];var /*#double[]*/b=[2,3];var /*#double*/n=Read(a,b);return n*1000+a[0]*100+a[1]*10+a[2];}'},expected:3123});
add('ArrayDefaultMissing','var /*#double[]*/a=[1];const [x,y=4]=a;return x+y;',5);
add('ArrayDefaultUndefinedOnly','var /*#value[]*/a=[undefined,null];const [x=7,/*#value*/y=8]=a;return x+(y===null?10:0);',17);
add('NestedPattern','var /*#double[][]*/a=[[2,3]];const [[x,y]]=a;return x*10+y;',23);
add('ObjectRenameDefault','var /*#Dictionary<string,value>*/a={r:6};const {r:x,offset:y=2}=a;return x+y;',8);
add('PatternOnce','var /*#double[][]*/a=[[2,3],[8,9]];var /*#double*/i=0;const [x,y]=a[i++];return x*100+y*10+i;',231);
add('PatternDefaultOrder','var /*#double[]*/a=[];const [x=2,y=x+3]=a;return x*10+y;',25);
add('PatternSkip','const [,y]=[1,7];return y;',7);
add('VarPattern','var [x,y]=[2,3];return x+y;',5);
add('LoopPattern','var /*#double*/n=0;for(let [x,y]=[1,3];x<y;x++){n+=x;}return n;',3);
add('ClosureCaptureWrite','let /*#double*/x=2;const f=(n)=>{x+=n;return x;};return f(3)*10+f(1);',56);
add('ClosureArgumentOrder','let /*#double*/x=1;const f=(a,b)=>{return x*100+a*10+b;};return f(x++,x++);',312);
add('ClosureLexicalScope','let /*#double*/x=2;const f=()=>x;{let /*#double*/x=9;return f()*10+x;}',29);
add('ClosureLocalShadow','let /*#double*/x=2;const f=(x)=>{const g=()=>x+1;return g();};return f(8)*10+x;',92);
add('ClosureInsideSome','const /*#double*/cx=3;const /*#double*/radius=2;const overlaps=(left,right)=>{const x=cx-Math.max(left,Math.min(cx,right));return x*x<radius*radius;};var /*#double[]*/a=[8,1];return a.some(x=>overlaps(x,x+1))?1:0;',1);
add('ClosureNestedCalls','const f=(x)=>x+1;const g=(x)=>f(x)*2;return g(f(2));',8);
add('MapCaptureOrder','var /*#double*/seed=0;var /*#double[]*/a=[50,51,52];var /*#double[]*/b=a.map(x=>{seed++;return x+seed;});return b[0]*10000+b[1]*100+b[2];',515355);
add('MapIndexArray','var /*#double[]*/a=[3,4];var /*#double[]*/b=a.map((x,i,all)=>x+i+all.length);return b[0]*10+b[1];',57);
add('MapEmpty','var /*#double[]*/a=[];var /*#double*/n=0;var /*#double[]*/b=a.map(x=>++n);return n+b.length;',0);
add('MapGrowthSnapshot','var /*#double[]*/a=[1,2];var /*#double[]*/b=a.map(x=>{a.push(9);return x;});return a.length*100+b.length*10+b[1];',422);
add('MapReadsCurrent','var /*#double[]*/a=[1,2];var /*#double[]*/b=a.map((x,i)=>{a[1]=7;return x;});return b[0]*10+b[1];',17);
add('MapObjectIdentity','var /*#Dictionary<string,double>*/o={x:1};var /*#Dictionary<string,double>[]*/a=[o,o];var /*#Dictionary<string,double>[]*/b=a.map(x=>{x.x++;return x;});b[0].x=7;return b[1]===o&&a[0].x===7?1:0;',1);
add('MapObjectResult','var /*#double[]*/a=[1,2];var /*#Dictionary<string,double>[]*/b=a.map(x=>({x:x+2}));return b[0].x*10+b[1].x;',34);
add('MapNested','var /*#double[]*/a=[1,2];var /*#double[][]*/b=a.map(x=>a.map(y=>x+y));return b[0][1]*10+b[1][1];',34);
add('MapLocalFunction','const f=x=>x+3;var /*#double[]*/a=[1,2];var /*#double[]*/b=a.map(x=>f(x));return b[0]*10+b[1];',45);
add('SpreadEmpty','var /*#double[]*/a=[1];var /*#double[]*/b=[];return a.push(...b);',1);
add('PushMultiple','var /*#double[]*/a=[];return a.push(2,3,4)*1000+a[0]*100+a[1]*10+a[2];',3234);
add('PushNoArgs','var /*#double[]*/a=[3];return a.push();',1);
add('SpreadSelf','var /*#double[]*/a=[1,2];return a.push(...a)*100+a[2]*10+a[3];',412);
add('SpreadEvaluationOrder','var /*#double[]*/a=[1];var /*#double[]*/b=[2,3];a.push(...b,b.push(4),...b);return a.length*100+a[3]*10+a[6];',734);
add('SpreadObjectIdentity','var /*#Dictionary<string,double>*/o={x:1};var /*#Dictionary<string,double>[]*/a=[];var /*#Dictionary<string,double>[]*/b=[o,o];a.push(...b);o.x=9;return a[0]===a[1]?a[1].x:0;',9);
add('IncludesIdentity','var /*#Dictionary<string,double>*/a={x:1};var /*#Dictionary<string,double>*/b={x:1};var /*#Dictionary<string,double>[]*/items=[a];return items.includes(a)&&!items.includes(b)?1:0;',1);
add('IncludesNaN','var /*#double[]*/a=[1,NaN,-0];return a.includes(NaN)&&a.includes(0)&&!a.includes(1,1)&&a.includes(NaN,-2)?1:0;',1);
add('IncludesBounds','var /*#double[]*/a=[1,2];return !a.includes(1,Infinity)&&a.includes(1,-Infinity)&&a.includes(1,NaN)&&!a.includes(1,-1)?1:0;',1);
add('FilterCaptureMutation','var /*#bool*/survived=true;var /*#Dictionary<string,double>[]*/a=[{x:1},{x:2}];var /*#Dictionary<string,double>[]*/b=a.filter(x=>{x.x++;if(x.x===3)survived=false;return x.x<3;});return !survived&&b[0]===a[0]&&a[1].x===3?1:0;',1);
add('NestedCallbacks','var /*#double*/n=0;var /*#double[]*/a=[1,2];var /*#double[]*/b=a.filter(x=>a.some(y=>{n++;return x===y;}));return n*10+b.length;',32);
add('HeterogeneousReferences','var /*#Dictionary<string,value>*/stone={ghost:false,active:true};var /*#Dictionary<string,value>*/ghost={ghost:true,active:true};var /*#value[]*/a=[stone,ghost];var /*#value[]*/b=a.filter(x=>x.active);return b.includes(ghost)&&b[0]===stone?1:0;',1);
add('ModelChangeOrder','var /*#Dictionary<string,value>*/model={points:50,active:false};var /*#Dictionary<string,value>*/stone={model:null,active:true};const morph=()=>{Object.assign(stone,{model:model,active:false});return stone.model.points;};return morph()*10+(stone.model===model?1:0);',501);

add('PatternNestedObject','var /*#Dictionary<string,value>*/o={inner:/*#Dictionary<string,double>*/{x:4}};const {inner:{x}}=o;return x;',4);
add('PatternNoDefaultForZero','var /*#double[]*/a=[0];var /*#double*/n=0;const [x=++n,y=++n]=a;return x*100+y*10+n;',11);
add('ClosureReadsLaterBinding','const f=()=>x;let /*#double*/x=7;return f();',7);
add('ClosureExtraArgumentEffect','let /*#double*/n=0;const f=x=>x+n;return f(3,++n);',4);
add('MapBlockObjectResult','var /*#double[]*/a=[2];var /*#Dictionary<string,double>[]*/b=a.map(x=>{return {x:x+1};});return b[0].x;',3);
add('PushReceiverBeforeArguments','var /*#double[]*/a=[1];var /*#double[]*/original=a;a.push((a=/*#double[]*/[9])[0]);return original.length*100+original[1]*10+a[0];',299);

export const rejectedCoreCases=[
 ['function(){const [...a]=[];}','RUST_UNSUPPORTED_PATTERN'],
 ['function(){const {[1]:x}=null;}','RUST_UNSUPPORTED_PATTERN'],
 ['function(){let f=x=>x;}','RUST_LOCAL_FUNCTION_SIGNATURE'],
 ['function(){const f=async x=>x;}','RUST_LOCAL_FUNCTION_SIGNATURE'],
 ['function(){const f=x=>x;return f;}','RUST_LOCAL_FUNCTION_ESCAPE'],
 ['function(){const f=x=>f(x);f(1);}','RUST_RECURSIVE_LOCAL_FUNCTION'],
 ['function(){var /*#double[]*/a=[1];a.sort();}','RUST_UNSUPPORTED_SEQUENCE_METHOD'],
 ['function(){var /*#double[]*/a=[1];a.sort?.();}','RUST_UNSUPPORTED_SEQUENCE_METHOD'],
 ['function(){var /*#double[]*/a=[1];a.map(x=>x);}','RUST_MAP_RESULT_TYPE']
];

export function RunCoreCase(c){const names=Object.keys(c.methods);return Function(names.map(n=>'const '+n+'='+c.methods[n]+';').join('\n')+'return Run();')();}

export const coreClassSource='class Item {constructor(/*#double*/x){this.x=x;} Read()/*#double*/{return this.x;}}';
export const coreClassCase='function()/*#double*/{var /*#Item*/a=new Item(3);var /*#Item[]*/items=[a];var /*#Item[]*/mapped=items.map(x=>x);mapped[0].x=7;return mapped.includes(a)?a.Read():0;}';
export const coreRuntimeFailures={NullPattern:'const [x]=null;return x;',WrongMap:'var /*#double[]*/a=[1];var /*#double[]*/b=a.map(x=>true);return 0;',ShrinkMap:'var /*#double[]*/a=[1,2];var /*#double[]*/b=a.map(x=>{a.pop();return x;});return 0;'};
