export { Encode } from './swift-collection-cases.mjs';
export const classes = {
    Counter: `class Counter {
        constructor(/*#double*/n, /*#bool*/flag) { if(flag)this.optional=7; this.n=n; }
        Add(/*#double*/v)/*#value*/ { this.n+=v; return this.n; }
        Self()/*#Counter*/ { return this; }
        Reader()/*#value*/ { return ()=>this.n; }
        Factory()/*#value*/ { let count=0; return ()=>{count++;return this.n+count;}; }
        Twice(/*#double*/v)/*#value*/ { return this.Add(v)+this.Add(v); }
    }`
};
const bodies = {
    InstanceIdentity: 'const /*#Counter*/a=new Counter(2,false);const /*#Counter*/b=null;return [a instanceof Counter,b instanceof Counter,({}) instanceof Counter,typeof a];',
    TypedClass: 'const /*#Counter*/a=new Counter(2,false);return [a.Self()===a,a.n];',
    BlockClosures: 'const /*#value[]*/f=[];let i=0;while(i<3){let n=i;f.push(()=>++n);i++;}return [f[0](),f[1](),f[0](),f[2]()];',
    Capture: 'let n=1;const /*#value*/f=()=>++n;return [f(),f(),n];',
    Escape: 'const /*#value*/make=()=>{let n=4;return ()=>++n;};const /*#value*/f=make();return [f(),f()];',
    Shared: 'let n=2;const /*#value*/a=()=>++n;const /*#value*/b=()=>n*2;n=8;return [a(),b(),n];',
    Independent: 'const /*#value*/make=()=>{let n=0;return ()=>++n;};const /*#value*/a=make();const /*#value*/b=make();return [a(),a(),b(),a===b];',
    Nested: 'let n=3;const /*#value*/f=()=>()=>()=>++n;const /*#value*/g=f()();return [g(),g(),n];',
    ForwardCapture: 'const /*#value*/f=()=>n;let n=9;return f();',
    Shadowing: 'let n=1;const /*#value*/f=()=>{let n=5;return ()=>++n;};const /*#value*/g=f();return [g(),n];',
    VarHoist: 'const /*#value*/f=()=>{const /*#value*/v=n;var n=7;return [v,n];};return f();',
    Parameters: 'const /*#value*/f=(x,y)=>[x,y];return [f(3),f(3,4,5)];',
    ReturnVoid: 'const /*#value*/f=()=>{return;};const /*#value*/g=()=>{};return [f(),g(),typeof f];',
    ForOfLet: 'const /*#value[]*/f=[];for(let i of [1,2,3]){f.push(()=>i);}return [f[0](),f[1](),f[2]()];',
    ForOfVar: 'const /*#value[]*/f=[];for(var i of [1,2,3]){f.push(()=>i);}return [f[0](),f[1](),f[2]()];',
    LetLoop: 'const /*#value[]*/f=[];for(let i=0;i<3;i++){f.push(()=>i);}return [f[0](),f[1](),f[2]()];',
    ContinueLetLoop: 'const /*#value[]*/f=[];for(let i=0;i<4;i++){if(i===2)continue;f.push(()=>++i);if(i===1)break;}return [f[0](),f[1]()];',
    VarLoop: 'const /*#value[]*/f=[];for(var i=0;i<3;i++){f.push(()=>i);}return [f[0](),f[1](),f[2]()];',
    Callback: 'let n=0;const /*#value[]*/a=[,2,3];const /*#value*/b=a.map((v,i)=>{n++;return v+i;});return [b,n,a.some(v=>v===2),a.every(v=>v>0),a.find(v=>v===3),a.findIndex(v=>v===3),a.filter(v=>v>2)];',
    CallbackMutate: 'const /*#value[]*/a=[,2,3];let n=0;const /*#value*/r=a.map((v,i)=>{n++;a.push(9);return v+i;});return [a,r,n];',
    CallbackThis: 'const /*#value*/object={n:2};return [1,2].some(function(v){return v===this.n;},object);',
    DynamicThis: 'const /*#value*/object={n:3,read:function(v){return this.n+v;}};const /*#value*/f=object.read;return [object.read(2),f.call({n:8},1)];',
    ArrowThis: 'const /*#value*/object={n:3,make:function(){return ()=>this.n;}};const /*#value*/f=object.make();return [f(),f.call({n:9})];',
    Bind: 'const /*#value*/f=function(a,b){return this.n+a+b;};const /*#value*/g=f.bind({n:5},2);return [g(3),g.call({n:100},4),typeof g];',
    ClassFields: 'const /*#value*/a=new Counter(2,false);const /*#value*/b=new Counter(4,true);return [Object.keys(a),Object.keys(b),a.Add(3),a.n,b.n,Object.hasOwn(a,"Add"),a.Add===b.Add,a===b];',
    ClassAliases: 'const /*#value*/a=new Counter(2,false);const /*#value*/b=a;const /*#value*/r=a.Reader();a.Add(5);return [a===b,r(),a.Twice(1),r()];',
    ClassEscape: 'const /*#value*/make=()=>{const /*#value*/a=new Counter(3,false);return a.Factory();};const /*#value*/f=make();return [f(),f()];',
    ClassUnbound: 'const /*#value*/a=new Counter(2,false);const /*#value*/b=new Counter(8,false);const /*#value*/f=a.Add;return [f.call(b,2),a.n,b.n];',
    ClassComputed: 'const /*#value*/a=new Counter(2,false);const /*#string*/name="Add";return [a[name](3),a.n];',
    MethodOverride: 'const /*#value*/a=new Counter(2,false);a.Add=function(v){return v*3;};const /*#value*/result=a.Add(4);delete a.Add;return [result,a.Add(4),Object.keys(a)];',
    ReferenceCapture: 'const /*#value[]*/a=[1];const /*#value*/f=()=>a;return [f()===a,f(),a];',
    CallOrder: 'let n=0;const /*#value*/get=()=>{n++;return {v:3,f:function(x){return this.v+x;}};};const /*#value*/arg=()=>++n;return [get().f(arg()),n];'
};
export const methods=Object.fromEntries(Object.entries(bodies).map(([name,body])=>[name,'function()/*#value*/{'+body+'}']));
export const calls=Object.keys(methods).map(name=>[name,[]]);
export const rejected=[
 'function()/*#value*/{return async()=>1;}',
 'function()/*#value*/{return function named(){return 1;};}',
 'function()/*#value*/{return (...args)=>args;}',
 'function()/*#value*/{return ()=>this;}',
 'function()/*#value*/{function nested(){return 1;}return nested();}'
];
export const runtimeRejected={
 ClosureCycle:'function()/*#value*/{let /*#value*/f;f=()=>f;return f;}',
 MutualCycle:'function()/*#value*/{let /*#value*/a;let /*#value*/b;a=()=>b;b=()=>a;return a;}',
 ObjectClosureCycle:'function()/*#value*/{const /*#value*/a=new Counter(1,false);a.reader=a.Reader();return a;}',
 CellCycle:'function()/*#value*/{const /*#value[]*/a=[];const /*#value*/f=()=>a;a.push(f);return a;}',
 TemporalDeadZone:'function()/*#value*/{const /*#value*/f=()=>n;f();let n=1;return n;}',
 UnboundMethod:'function()/*#value*/{const /*#value*/a=new Counter(1,false);const /*#value*/f=a.Add;return f(2);}',
 WrongFieldType:'function()/*#value*/{const /*#value*/a=new Counter(1,false);a.n="bad";return a;}',
 InvalidCallback:'function()/*#value*/{return [].some(2);}'
};
