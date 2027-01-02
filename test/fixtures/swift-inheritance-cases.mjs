import {regexpMethods,regexpRejected} from './swift-regexp-cases.mjs';
import { classes as previousClasses } from './swift-object-cases.mjs';
export { Encode } from './swift-collection-cases.mjs';
export const classes = {
 ...previousClasses,
 HandlerOwner: `class HandlerOwner {
    static /*#value[]*/frames=[];
    /*#int*/value=7;
    Run()/*#value*/{const /*#value*/owner=this;HandlerOwner.frames.push(function()/*#value*/{return owner.value;});const /*#value*/callback=HandlerOwner.frames.pop();return callback();}
 }`,
 RegExpHooks: `class RegExpHooks {
    calls=0;
    get [Symbol.match](){this.calls++;return function(/*#value*/s){return [this.calls,s];};}
    get flags(){this.calls+=10;return "gu";}
    get [Symbol.matchAll](){this.calls+=100;return function(/*#value*/s){return [this.calls,s];};}
    [Symbol.replace](/*#value*/s,/*#value*/r)/*#value*/{return [s,r,this.calls];}
    [Symbol.search](/*#value*/s)/*#value*/{return [s,this.calls];}
 }
`,
 RegExpChild: `class RegExpChild extends RegExpHooks {}`,

 ProtocolLog: `class ProtocolLog {static nextGets=0;static returns=0;static tags=0;static hits=0;}`,
 GetterIterable: `class GetterIterable {
    get [Symbol.iterator](){ProtocolLog.hits++;return function(){return new CustomCursor();};}
 }`,
 DoneResult: `class DoneResult {
    get done(){return true;}
    get value(){ProtocolLog.hits++;return 9;}
 }`,
 CustomIterable: `class CustomIterable {
    [Symbol.iterator]()/*#value*/{return new CustomCursor();}
 }`,
 CustomCursor: `class CustomCursor {
    i=0;
    get next(){ProtocolLog.nextGets++;return function(){this.i++;return {done:this.i>3,value:this.i*2};};}
    return()/*#value*/{ProtocolLog.returns++;return {done:true};}
    [Symbol.iterator]()/*#value*/{return this;}
 }`,
 Tagged: `class Tagged {get [Symbol.toStringTag](){ProtocolLog.tags++;return "Widget";}}`,
 CustomInstance: `class CustomInstance {
    static [Symbol.hasInstance](/*#value*/v)/*#value*/{ProtocolLog.hits++;return v.flag===7;}
 }`,
 CustomInstanceChild: `class CustomInstanceChild extends CustomInstance {}`,
 Splitter: `class Splitter {
    [Symbol.split](/*#value*/s,/*#value*/limit)/*#value*/{return [s,limit,this.mark];}
    mark=9;
 }`,

 ObjectKey: `class ObjectKey {
    [Symbol.toPrimitive](/*#string*/hint)/*#value*/{Symbols.trace+=hint;return "coerced";}
 }`,
 Symbols: `class Symbols {
    static a=Symbol("same");
    static b=Symbol("same");
    static trace="";
    static key=new ObjectKey();
 }`,
 GetterKey: `class GetterKey {
    calls=0;
    get [Symbol.toPrimitive](){this.calls++;return function(/*#value*/hint){return hint+"Key";};}
 }`,
 FallbackKey: `class FallbackKey {
    toString()/*#value*/{Symbols.trace+="t";return {};}
    valueOf()/*#value*/{Symbols.trace+="v";return 7;}
 }`,
 SymbolMembers: `class SymbolMembers {
    [Symbols.a]=2;
    [Symbols.b]()/*#value*/{return this[Symbols.a]+1;}
    static [Symbols.a]=4;
    [Symbols.key]=5;
 }`,
 SymbolChild: `class SymbolChild extends SymbolMembers {
    [Symbols.b]()/*#value*/{return super[Symbols.b]()+10;}
 }`,
 SymbolAccess: `class SymbolAccess {
    static get [Symbols.a](){return this.n;}
    static set [Symbols.a](/*#value*/v){this.n=v;}
    static [Symbols.b]()/*#value*/{return 8;}
 }`,

 TypedFields: `class TypedFields { n; }`,
 KeySource: `class KeySource {
    static calls=0;
    static trace="";
    static Key(/*#string*/name)/*#value*/{this.calls++;this.trace+=name;return name;}
 }`,
 FieldsBase: `class FieldsBase {
    list=[];
    absent;
    value=2;
    #n=3;
    #next()/*#value*/{return ++this.#n;}
    get #score(){return this.#n;}
    set #score(/*#value*/v){this.#n=v;}
    constructor(){this.before=this.value;this.value=4;}
    Read()/*#value*/{return [this.#next(),this.#score,this.#n];}
    Write(/*#value*/v)/*#value*/{return (this.#score=v);}
    Has(/*#value*/o)/*#value*/{return #n in o;}
    Method()/*#value*/{return this.#next;}
    Reader()/*#value*/{return ()=>++this.#n;}
    Peek(/*#value*/o)/*#value*/{return o.#n;}
 }`,
 FieldsChild: `class FieldsChild extends FieldsBase {
    #n=20;
    value=7;
    after=this.before+this.value;
    constructor(){super();this.end=this.value;}
    Own()/*#value*/{return this.#n++;}
 }`,
 Computed: `class Computed extends FieldsBase {
    [KeySource.Key("field")]=this.value+1;
    [KeySource.Key("method")]()/*#value*/{return this.field;}
    static [KeySource.Key("static")]=KeySource.calls;
    static {KeySource.trace+="!";}
    get ["pair"](){return this.field;}
    set ["pair"](/*#value*/v){this.field=v;}
    [1+1]=8;
    ["method"]()/*#value*/{return this.field+10;}
 }`,
 PrivateStatic: `class PrivateStatic {
    static #n=2;
    static callback=function(){return PrivateStatic.#n;};
    static #f()/*#value*/{return ++this.#n;}
    static get #score(){return this.#n;}
    static set #score(/*#value*/v){this.#n=v;}
    static {this.#score=5;}
    static Read()/*#value*/{return [this.#f(),this.#score];}
    static Has(/*#value*/o)/*#value*/{return #n in o;}
 }`,
 PrivateStaticChild: `class PrivateStaticChild extends PrivateStatic {}`,
 FieldShadow: `class FieldShadow extends FieldsBase {
    #early=this.#method();
    #method()/*#value*/{return 11;}
    get publicValue(){return this.#early;}
    set value(/*#value*/v){this.hit=v;}
 }`,
 PrivateErrors: `class PrivateErrors {
    #x=1;
    set #only(/*#value*/v){this.#x=v;}
    ReadOnly()/*#value*/{return this.#only;}
    Cycle()/*#value*/{this.#x=this;return 0;}
    #f(){}
    WriteMethod()/*#value*/{this.#f=1;return 0;}
 }`,
 PrivateTiming: `class PrivateTiming {
    before=#x in this;
    methodReady=#f in this;
    #x;
    after=#x in this;
    #f(){}
    "quoted-name"=9;
    [false]=10;
    [-0]=11;
 }`,
 PrivateEarly: `class PrivateEarly { #a=this.#b; #b=2; }`,
 Access: `class Access {
    static count=1;
    static get total(){return this.count;}
    static set total(/*#value*/v){this.count=v+1;}
    constructor(){this.n=2;this.reads=0;this.writes=0;}
    get value(){this.reads++;return this.n;}
    set value(/*#value*/v){this.writes++;this.n=v;}
    set only(/*#value*/v){if(v===0)return;this.n=v;return 99;}
    static set only(/*#value*/v){this.count=v;}
 }`,
 AccessMask: `class AccessMask extends Access {
    get value(){return 10;}
 }`,
 AccessChild: `class AccessChild extends Access {
    set only(/*#value*/v){this.n=v*2;}
    Write(/*#value*/v)/*#value*/{super.value=v;return super.value++;}
    static Write(/*#value*/v)/*#value*/{super.total+=v;return super.total;}
 }`,
 Blocks: `class Blocks extends Access {
    static trace="a";
    static {let n=2;this.trace+=n;this.total=4;}
    static middle=this.trace;
    static {let n=3;this.trace+=n;super.total=8;const /*#value*/text=this.trace;this.saved=()=>text;}
    static last=Blocks.count;
    static {var hidden=4;this.hiddenValue=hidden;}
    static {var hidden=5;this.hiddenValue+=hidden;}
 }`,
 Base: `class Base {
    static count=2;
    static trace="B";
    static Step()/*#value*/ { this.count++; return this.count; }
    static get size() { return this.count*2; }
    static Marker()/*#value*/ { this.trace+="d"; return this.trace; }
    constructor(/*#double*/n) { this.n=n; this.reads=0; }
    Keep()/*#value*/ { return ()=>++this.n; }
    Value()/*#value*/ { return this.n; }
    Dispatch()/*#value*/ { return this.Value(); }
    get score() { this.reads++; return this.n+1; }
    get callback() { this.reads++; return ()=>this.n; }
    Same()/*#value*/ { return 1; }
    static Same()/*#value*/ { return 2; }
 }`,
 Child: `class Child extends Base {
    static init=Base.Marker();
    static Step()/*#value*/ { return super.Step()+10; }
    static get size() { return super.size+1; }
    constructor(/*#double*/n) { const extra=n+1; super(extra); this.child=4; }
    Value()/*#value*/ { return super.Value()+20; }
    get score() { return super.score+10; }
    ParentReader()/*#value*/ { return ()=>super.score; }
 }`,
 Grand: `class Grand extends Child {}`,
 Init: `class Init {
    static first=this.Read();
    static later=3;
    static after=Init.Read();
    static Read()/*#value*/ { return Init.later; }
 }`,
 Shadow: `class Shadow extends Base {
    static size=9;
    score()/*#value*/ { return 30; }
 }`
};
const bodies={
 RegExpMatch:'const /*#value*/o=new RegExpHooks();return ["abc".match(o),o.calls];',
 RegExpMatchAllOrder:'const /*#value*/o=new RegExpHooks();return ["abc".matchAll(o),o.calls];',
 RegExpReplace:'const /*#value*/o=new RegExpChild();const /*#value*/f=()=>3;const /*#value*/r="abc".replace(o,f);return [r[0],r[1]===f,r[2]];',
 RegExpSearch:'return "abc".search(new RegExpChild());',
 RegExpMatchAllFalse:'const /*#value*/o={[Symbol.match]:false,[Symbol.matchAll]:function(/*#value*/s){return [s,this.flags];}};return "abc".matchAll(o);',
 RegExpMatchAllIterator:'const /*#value*/o={[Symbol.matchAll]:function(){return [1,2].values();}};return Array.from("abc".matchAll(o));',
 RegExpRawResult:'const /*#value*/o={[Symbol.match]:function(){return null;},[Symbol.search]:function(){return false;},[Symbol.replace]:function(){return undefined;},[Symbol.matchAll]:function(){return 4;}};o[Symbol.match]=false;const /*#value*/a="x".matchAll(o);o[Symbol.match]=function(){return null;};return ["x".match(o),"x".search(o),"x".replace(o),a];',
 RegExpOnce:'let calls=0;const /*#value*/o=new RegExpHooks();const /*#value*/get=()=>{calls++;return o;};const /*#value*/replacement=()=>{calls+=10;return 7;};return ["x".replace(get(),replacement()),calls];',
 RegExpSymbols:'return [Symbol.match===Symbol.match,Symbol.match===Symbol.search,Symbol.matchAll===Symbol.replace,Symbol.keyFor(Symbol.match)];',

 BuiltinResultKeys:'return Object.keys([].values().next());',
 BuiltinIteratorResume:'const /*#value*/it=[1,2,3].values();let first=0;for(const /*#value*/v of it){first=v;break;}return [first,it.next().value,Array.from(it)];',

 BuiltinInstanceHook:'const /*#value*/a=new FieldsChild();return [FieldsBase[Symbol.hasInstance](a),FieldsChild[Symbol.hasInstance](new FieldsBase())];',
 BuiltinTagProperty:'return [new Map()[Symbol.toStringTag],new Set()[Symbol.toStringTag],Symbol()[Symbol.toStringTag],[1].values()[Symbol.toStringTag]];',

 IteratorGetterOnce:'ProtocolLog.hits=0;const /*#value*/a=Array.from(new GetterIterable());return [a,ProtocolLog.hits];',
 IteratorDoneSkipsValue:'ProtocolLog.hits=0;const /*#value*/o={[Symbol.iterator]:function(){return {next:function(){return new DoneResult();}};}};return [Array.from(o),ProtocolLog.hits];',
 IteratorNoReturn:'const /*#value*/o={[Symbol.iterator]:function(){return {next:function(){return {done:false,value:4};}};}};let result=0;for(const /*#value*/v of o){result=v;break;}return result;',

 FromDisabledIterator:'const /*#value*/a=[1,,3];a[Symbol.iterator]=null;return Array.from(a);',
 FromArrayLike:'return Array.from({0:4,2:6,length:3});',
 IteratorMapKeyNotHook:'const /*#value*/m=new Map();m.set(Symbol.iterator,3);return Array.from(m)[0][1];',
 SplitNullFallback:'const /*#value*/s={[Symbol.split]:null,toString:function(){return ",";}};return "a,b".split(s);',
 SplitZeroSideEffect:'let count=0;const /*#value*/s={toString:function(){count++;return ",";}};const /*#value*/v="a,b".split(s,0);return [v,count];',

 IteratorSpread:'ProtocolLog.nextGets=0;ProtocolLog.returns=0;const /*#value*/a=[...new CustomIterable()];return [a,ProtocolLog.nextGets,ProtocolLog.returns];',
 IteratorFrom:'ProtocolLog.nextGets=0;ProtocolLog.returns=0;const /*#value*/a=Array.from(new CustomIterable());return [a,ProtocolLog.nextGets,ProtocolLog.returns];',
 IteratorBreak:'ProtocolLog.nextGets=0;ProtocolLog.returns=0;let sum=0;for(const /*#value*/v of new CustomIterable()){sum+=v;if(v===4)break;}return [sum,ProtocolLog.nextGets,ProtocolLog.returns];',
 IteratorContinue:'ProtocolLog.returns=0;let sum=0;for(const /*#value*/v of new CustomIterable()){if(v===2)continue;sum+=v;}return [sum,ProtocolLog.returns];',
 IteratorReturn:'ProtocolLog.returns=0;const /*#value*/f=()=>{for(const /*#value*/v of new CustomIterable()){return v;}return 0;};return [f(),ProtocolLog.returns];',
 IteratorBuiltin:'const /*#value*/it=[4,5][Symbol.iterator]();return [it[Symbol.iterator]()===it,it.next().value,Array.from(it)];',
 IteratorOverride:'const /*#value*/a=[8,9];a[Symbol.iterator]=function(){return new CustomCursor();};return [[...a],Array.from(a.values())];',
 IteratorMap:'const /*#value*/m=new Map([[1,2]]);return Array.from(m[Symbol.iterator]());',
 InstanceHook:'ProtocolLog.hits=0;const /*#value*/a={flag:7};return [a instanceof CustomInstance,a instanceof CustomInstanceChild,({flag:2}) instanceof CustomInstance,ProtocolLog.hits];',
 InstanceObjectHook:'const /*#value*/checker={[Symbol.hasInstance]:function(/*#value*/v){return v===4;}};return [4 instanceof checker,2 instanceof checker];',
 StringTag:'ProtocolLog.tags=0;const /*#value*/a=new Tagged();return [Object.prototype.toString.call(a),ProtocolLog.tags,Object.prototype.toString.call([]),Object.prototype.toString.call(new Map()),Object.prototype.toString.call(null),Object.prototype.toString.call(Symbol())];',
 StringTagIgnored:'const /*#value*/a={[Symbol.toStringTag]:4};return Object.prototype.toString.call(a);',
 SpreadableObject:'const /*#value*/o={0:"a",2:"c",length:3,[Symbol.isConcatSpreadable]:true};const /*#value*/a=[1].concat(o);return [a,Object.hasOwn(a,2)];',
 NonSpreadArray:'const /*#value*/a=[1,2];a[Symbol.isConcatSpreadable]=false;const /*#value*/b=[0].concat(a);return [b[1]===a,b.length];',
 NonSpreadReceiver:'const /*#value*/a=[1,2];a[Symbol.isConcatSpreadable]=null;const /*#value*/b=a.concat(3);return [b[0]===a,b.length,b[1]];',
 SplitHook:'return ["abc".split(new Splitter(),2),"abc".split(new Splitter())];',

 KeyChangesDuringCompound:'const /*#value*/k={i:0,[Symbol.toPrimitive]:function(){return ++this.i===1?"a":"b";}};const /*#value*/o={a:2,b:5};const /*#value*/r=(o[k]+=4);return [r,o.a,o.b,k.i];',
 KeySkippedFallback:'const /*#value*/k={toString:0,valueOf:function(){return "v";}};const /*#value*/o={};o[k]=8;return o.v;',

 KeyAssignmentOrder:'Symbols.trace="";const /*#value*/o={};const /*#value*/rhs=()=>{Symbols.trace+="rhs";return 3;};o[new ObjectKey()]=rhs();return [o.coerced,Symbols.trace];',
 KeyUpdateConversions:'Symbols.trace="";const /*#value*/o={coerced:2};let calls=0;const /*#value*/key=()=>{calls++;return new ObjectKey();};const /*#value*/v=o[key()]++;return [v,o.coerced,calls,Symbols.trace];',

 KeyGetterOnce:'const /*#value*/k=new GetterKey();const /*#value*/o={};o[k]=4;return [o.stringKey,k.calls];',
 KeyNullHookFallback:'const /*#value*/k={[Symbol.toPrimitive]:null,toString:function(){return "fallback";}};const /*#value*/o={};o[k]=5;return o.fallback;',
 SymbolMapOwn:'const /*#value*/m=new Map();m.set(Symbols.a,3);return [Object.hasOwn(m,Symbols.a),Object.getOwnPropertySymbols(m).length,m.get(Symbols.a)];',

 SymbolIdentity:'const /*#value*/a=Symbol("x");const /*#value*/b=Symbol("x");return [a===a,a===b,a==="Symbol(x)",typeof a,typeof Symbol,a.description,Symbol().description,Symbol("").description];',
 SymbolRegistry:'const /*#value*/a=Symbol.for("shared");const /*#value*/b=Symbol.for("shared");return [a===b,Symbol.keyFor(a),Symbol.keyFor(Symbol("shared")),Symbol.toPrimitive===Symbol.toPrimitive];',
 SymbolProperties:'const /*#value*/o={};o[Symbols.a]=1;o[Symbols.b]=2;o.x=3;const /*#value*/keys=Object.getOwnPropertySymbols(o);return [o[Symbols.a],o[Symbols.b],keys.length,keys[0]===Symbols.a,keys[1]===Symbols.b,Object.keys(o),Object.values(o),Object.hasOwn(o,Symbols.a)];',
 SymbolClass:'const /*#value*/a=new SymbolChild();return [a[Symbols.a],a[Symbols.b](),SymbolMembers[Symbols.a],a.coerced,Object.keys(a),Object.getOwnPropertySymbols(a)[0]===Symbols.a];',
 SymbolDelete:'const /*#value*/o={};o[Symbols.a]=1;o[Symbols.b]=2;delete o[Symbols.a];o[Symbols.a]=3;return [Object.getOwnPropertySymbols(o)[0]===Symbols.b,Object.getOwnPropertySymbols(o)[1]===Symbols.a,o[Symbols.a]];',
 SymbolAccessors:'SymbolAccess[Symbols.a]=6;const /*#value*/keys=Object.getOwnPropertySymbols(SymbolAccess);return [SymbolAccess[Symbols.a],SymbolAccess[Symbols.b](),keys[0]===Symbols.a,keys[1]===Symbols.b,Object.keys(SymbolAccess)];',
 ObjectKeyEffects:'Symbols.trace="";const /*#value*/o={};const /*#value*/k=new ObjectKey();o[k]=3;const /*#value*/r=(o[k]+=2);return [r,o.coerced,Symbols.trace];',
 ObjectKeyFallback:'Symbols.trace="";const /*#value*/o={};o[new FallbackKey()]=8;return [o[7],Symbols.trace];',
 ObjectKeySymbol:'const /*#value*/k={[Symbol.toPrimitive]:function(){return Symbols.a;}};const /*#value*/o={};o[k]=9;return [o[Symbols.a],Object.keys(o),Object.getOwnPropertySymbols(o)[0]===Symbols.a];',
 ObjectLiteralKeyOrder:'Symbols.trace="";const /*#value*/rhs=()=>{Symbols.trace+="rhs";return 3;};const /*#value*/o={[new ObjectKey()]:rhs()};return [o.coerced,Symbols.trace];',
 SymbolArrayMap:'const /*#value*/a=[];a[Symbols.a]=4;const /*#value*/m=new Map();m.set(Symbols.a,8);return [a.length,a[Symbols.a],Object.keys(a),Object.getOwnPropertySymbols(a).length,m.get(Symbols.a),m.has(Symbols.b)];',

 PrivateClosure:'const /*#value*/a=new FieldsChild();const /*#value*/f=a.Reader();return [f(),f(),a.Own()];',
 TypedFieldsUndefined:'const /*#value*/a=new TypedFields();const /*#value*/before=a.n;a.n=2;return [before,a.n,Object.keys(a)];',
 PrivateTiming:'const /*#value*/a=new PrivateTiming();return [a.before,a.methodReady,a.after,a["quoted-name"],a.false,a[0],Object.keys(a)];',

 FieldsOrder:'const /*#value*/a=new FieldsChild();return [a.before,a.value,a.after,a.end,Object.keys(a),a.absent];',
 FieldsFresh:'const /*#value*/a=new FieldsBase();const /*#value*/b=new FieldsBase();a.list.push(1);return [a.list,b.list,a.list===b.list,Object.hasOwn(a,"absent")];',
 PrivateIsolation:'const /*#value*/a=new FieldsChild();return [a.Own(),a.Read(),a.Write(9),a.Read(),a.Own(),Object.keys(a),a["#n"],a["FieldsBase:n"]];',
 PrivateBrand:'const /*#value*/a=new FieldsChild();return [a.Has(a),a.Has(new FieldsBase()),a.Has({}),PrivateStatic.Has(PrivateStatic),PrivateStatic.Has(PrivateStaticChild)];',
 PrivateIdentity:'const /*#value*/a=new FieldsBase();const /*#value*/b=new FieldsChild();return [a.Method()===b.Method(),a.Peek(b)];',
 ComputedOrder:'const /*#value*/a=new Computed();const /*#value*/b=new Computed();a.pair=12;return [a.method(),b.method(),a[2],Computed.static,KeySource.calls,KeySource.trace,Object.keys(a),Object.keys(Computed)];',
 PrivateStaticClosure:'const /*#value*/f=PrivateStatic.callback;return [f(),f.call({})];',
 PrivateStaticRead:'return PrivateStatic.Read();',
 FieldBypassSetter:'const /*#value*/a=new FieldShadow();return [a.value,a.hit,a.publicValue,Object.keys(a)];',

 SetterBasic:'const /*#value*/a=new Access();const /*#value*/r=(a.value=7);return [r,a.value,a.writes,a.reads,Object.keys(a),Object.hasOwn(a,"value")];',
 SetterUpdate:'const /*#value*/a=new Access();const /*#value*/r=a.value++;const /*#value*/s=(a.value+=4);return [r,s,a.n,a.reads,a.writes];',
 SetterOnce:'const /*#value*/a=new Access();let hits=0;const /*#value*/f=()=>{hits++;return a;};const /*#value*/k=()=>{hits++;return "value";};const /*#value*/r=(f()[k()]+=5);return [r,hits,a.n,a.writes,a.reads];',
 SetterInherited:'const /*#value*/a=new AccessChild();a.value=6;a.only=3;return [a.value,a.only,a.writes,Object.hasOwn(a,"only")];',
 SetterSuper:'const /*#value*/a=new AccessChild();return [a.Write(5),a.n,a.reads,a.writes];',
 SetterStatic:'Access.count=1;delete AccessChild.count;AccessChild.total=5;return [Access.count,AccessChild.count,AccessChild.total,Object.hasOwn(AccessChild,"total"),AccessChild.Write(2)];',
 StaticBlocks:'return [Blocks.trace,Blocks.middle,Blocks.last,Blocks.count,Blocks.saved(),Blocks.hiddenValue,Object.keys(Blocks)];',
 StaticBlocksOnce:'Blocks.count=20;const /*#value*/a=new Blocks();return [Blocks.count,Blocks.trace,a.n];',
 SetterEarlyReturn:'const /*#value*/a=new Access();return [(a.only=0),a.n];',
 SetterReturnIgnored:'const /*#value*/a=new Access();return [(a.only=8),a.only,a.n];',
 SetterStaticOnly:'Access.only=6;return [Access.only,Access.count,Object.hasOwn(Access,"only"),Object.keys(Access)];',
 SetterOnlyRead:'const /*#value*/a=new AccessChild();a.only=4;return [a.only,a.n];',

 InitSelfReference:'return [Init.first,Init.later,Init.after,Init.Read()];',
 InitOrder:'return [Base.trace,Child.init,Base.count,Child.count,Grand.count,Shadow.size];',
 TypedBase:'const /*#Base*/a=new Grand(3);return [a.Value(),a instanceof Base];',
 Inheritance:'const /*#value*/a=new Grand(3);return [a.n,a.child,a.Value(),a.Dispatch(),a instanceof Base,a instanceof Child,a instanceof Grand,({}) instanceof Base,Object.keys(a)];',
 Getters:'const /*#value*/a=new Child(3);return [a.score,a["score"],a.reads,Object.hasOwn(a,"score"),Object.keys(a)];',
 GetterReceiver:'const /*#value*/a=new Child(3);const /*#value*/f=a.ParentReader();a.n=8;return [f(),a.reads];',
 GetterCallbackOnce:'const /*#value*/a=new Base(3);const /*#value*/v=a.callback();return [v,a.reads];',
 InheritedMethodIdentity:'const /*#value*/a=new Base(1);const /*#value*/b=new Child(1);return [a.Dispatch===b.Dispatch,a.Value===b.Value,Object.hasOwn(b,"Dispatch")];',
 StaticShadow:'Base.count=2;delete Child.count;delete Grand.count;const /*#value*/x=Child.Step();const /*#value*/y=Grand.Step();return [x,y,Base.count,Child.count,Grand.count,Object.hasOwn(Base,"count"),Object.hasOwn(Child,"count"),Object.hasOwn(Grand,"count")];',
 StaticGetters:'Base.count=3;delete Child.count;delete Grand.count;return [Base.size,Child.size,Grand.size,Object.hasOwn(Base,"size"),Object.hasOwn(Child,"size"),Object.hasOwn(Grand,"size"),Object.keys(Base),Object.keys(Child)];',
 StaticCallReceiver:'Base.count=2;Child.count=8;const /*#value*/f=Base.Step;return [f.call(Child),Base.count,Child.count];',
 SameNames:'const /*#value*/a=new Child(1);return [a.Same(),Child.Same(),a instanceof Base,typeof Base];',
 GetterMethodShadow:'const /*#value*/a=new Shadow(2);return [a.score(),a.reads,Shadow.size];',
 StaticInitOnce:'Child.count=40;const /*#value*/a=new Child(2);const /*#value*/b=new Child(3);return [Child.count,Child.init,Base.trace,a.n,b.n];',
 GetterDelete:'const /*#value*/a=new Child(1);delete a.score;return [a.score,Object.hasOwn(a,"score")];',
 StaticMethodWrite:'const /*#value*/f=Init.Read;Init.Read=function(){return 9;};const /*#value*/r=[Init.Read(),Object.keys(Init),Object.hasOwn(Init,"Read")];Init.Read=f;return r;',
 GetterReceiverOnce:'let calls=0;const /*#value*/a=new Child(1);const /*#value*/get=()=>{calls++;return a;};return [get().score,calls,a.reads];',
 PrototypeMethods:'const /*#value*/a=new Grand(2);return [a.Dispatch(),a.Dispatch===new Base(1).Dispatch];'
};
export const methods={...Object.fromEntries(Object.entries(bodies).map(([name,body])=>[name,'function()/*#value*/{'+body+'}'])),...regexpMethods,ConstructorBacklinkCallback:'function()/*#value*/{return new HandlerOwner().Run();}'};
export const calls=Object.keys(methods).map(name=>[name,[]]);
export const rejected=['function()/*#value*/{return new Missing();}'];
export const runtimeRejected={...regexpRejected,
RegExpBadMatch:'function()/*#value*/{return "abc".match({[Symbol.match]:3});}',
RegExpBadMatchAll:'function()/*#value*/{return "abc".matchAll({[Symbol.matchAll]:3});}',
RegExpBadReplace:'function()/*#value*/{return "abc".replace({[Symbol.replace]:3});}',
RegExpBadSearch:'function()/*#value*/{return "abc".search({[Symbol.search]:3});}',
RegExpMissingGlobal:'function()/*#value*/{return "x".matchAll({[Symbol.match]:true,flags:"u",[Symbol.matchAll]:3});}',
RegExpMissingFlags:'function()/*#value*/{return "x".matchAll({[Symbol.match]:true,[Symbol.matchAll]:3});}',
RegExpNoEngine:'function()/*#value*/{return new RegExp("(?=x)");}',

 IteratorBadNext:'function()/*#value*/{return [...{[Symbol.iterator]:function(){return {next:4};}}];}',
 DisabledIteratorSpread:'function()/*#value*/{const /*#value*/a=[];a[Symbol.iterator]=null;return [...a];}',

 IteratorBadHook:'function()/*#value*/{return [...{[Symbol.iterator]:3}];}',
 IteratorBadObject:'function()/*#value*/{return [...{[Symbol.iterator]:function(){return 2;}}];}',
 IteratorBadResult:'function()/*#value*/{return [...{[Symbol.iterator]:function(){return {next:function(){return 2;}};}}];}',
 IteratorBadClose:'function()/*#value*/{const /*#value*/o={[Symbol.iterator]:function(){return {next:function(){return {done:false,value:1};},return:function(){return 2;}};}};for(const /*#value*/v of o){break;}return 0;}',
 InstanceBadHook:'function()/*#value*/{return 1 instanceof {[Symbol.hasInstance]:3};}',
 SplitBadHook:'function()/*#value*/{return "abc".split({[Symbol.split]:3});}',

 SymbolTypedValue:'function()/*#value*/{const /*#Dictionary<string,double>*/o={};o[Symbol()]="bad";return 0;}',

 SymbolNumber:'function()/*#value*/{return +Symbol("x");}',
 SymbolString:'function()/*#value*/{return ""+Symbol("x");}',
 ObjectKeyNonPrimitive:'function()/*#value*/{const /*#value*/k={[Symbol.toPrimitive]:function(){return {};}};const /*#value*/o={};return o[k];}',
 ObjectKeyNonCallable:'function()/*#value*/{const /*#value*/o={};return o[{[Symbol.toPrimitive]:2}];}',
 ObjectKeyFailedFallback:'function()/*#value*/{const /*#value*/o={};return o[{toString:function(){return {};},valueOf:function(){return {};}}];}',

 PrivateWrongBrand:'function()/*#value*/{const /*#value*/a=new FieldsBase();return a.Peek({});}',
 PrivateStaticBrand:'function()/*#value*/{return PrivateStaticChild.Read();}',
 PrivateReadEarly:'function()/*#value*/{return new PrivateEarly();}',
 PrivateWriteMethod:'function()/*#value*/{return new PrivateErrors().WriteMethod();}',
 PrivateSetterOnly:'function()/*#value*/{return new PrivateErrors().ReadOnly();}',
 PrivateCycle:'function()/*#value*/{return new PrivateErrors().Cycle();}',

 SetterMasked:'function()/*#value*/{const /*#value*/a=new AccessMask();a.value=4;return a;}',
 GetterWrite:'function()/*#value*/{const /*#value*/a=new Child(1);a.score=2;return a;}',
 StaticGetterWrite:'function()/*#value*/{Child.size=2;return 0;}',
 InheritedFieldType:'function()/*#value*/{const /*#value*/a=new Grand(1);a.n="bad";return a;}',
 StaticCycle:'function()/*#value*/{Base.self=Base;return 0;}'
};
