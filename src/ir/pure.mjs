// Internal, target-neutral IR for the first pure scalar subset.
import {CollectionEligible,LowerCollection,IsNumberCollection,IsIterator,IsStep,SnapshotIterator,AsPortableIterator,CollectionElement} from './portable-collections.mjs';
import {CallbackAnnotations,CallbackType,CallbackTypes,KeyArrays,KeyFunctions,KeyReferences,ToPortableKey} from './portable-keys.mjs';
import {GetObjectApi} from './portable-object-api.mjs';
const TYPE = Object.freeze({ __proto__: null, double: "Number64", bool: "Boolean", string:'String', key:'Key', 'key[]':'KeyArray', valuemap:'KeyValueMap', keymap:'KeyMap', keyset:'KeySet', geniter:'GeneralIterator', keyiter:'KeyIterator', keystep:'KeyStep', 'double[]': 'NumberArray', 'bool[]':'BooleanArray', ...CallbackAnnotations, boolmap:'BooleanMap', boolset:'BooleanSet', numiter:'NumberIterator', booliter:'BooleanIterator', numstep:'NumberStep', boolstep:'BooleanStep', numset:'NumberSet', nummap:'NumberMap' });
const OUTSIDE = Symbol("outside pure subset");
const ObjectOperation=GetObjectApi;

function _Freeze(_value) {
    if (_value && typeof _value === "object") {
        Object.values(_value).forEach(_Freeze);
        Object.freeze(_value);
    }
    return _value;
}

/** Null means outside this migration slice, never a failed semantic check. */
export function BuildPureIR(_node, _options) {
    const { name, parameters, result, localType, fail } = _options;
    const mutable = !!_options.mutable;
    const collections = !!_options.collections;
    const updates = !!_options.updates;
    const functions = _options.functions ?? Object.create(null);
    let returnType=TYPE[result],thisSymbol=null,homeSymbol=null,defaultParameters=null;
    const ParameterId=p=>p.type==='AssignmentPattern'?p.left:p.type==='RestElement'?p.argument:p;
    const PatternEligible=p=>p.type==='Identifier'?!!TYPE[localType(p)]:p.type==='AssignmentPattern'?PatternEligible(p.left)&&Eligible(p.right):p.type==='RestElement'?p.argument.type==='Identifier'&&['key','key[]','double[]','bool[]'].includes(localType(p.argument))||PatternEligible(p.argument):p.type==='ArrayPattern'?p.elements.every(e=>!e||PatternEligible(e)):p.type==='ObjectPattern'?p.properties.every(v=>v.type==='RestElement'?v.argument.type==='Identifier'&&PatternEligible(v.argument):(!v.computed||Eligible(v.key))&&PatternEligible(v.value)):false;
    const MethodParameter=PatternEligible;
    const advanced=collections&&_node.params.some(p=>p.type!=='Identifier');
    const IteratorSymbol=n=>n?.type==='MemberExpression'&&!n.computed&&n.object.name==='Symbol'&&n.property.name==='iterator';
    if (!TYPE[result] || parameters.some(p => !TYPE[p.type] || !collections&&p.value) || _node.id?.name === "Math" || !collections && ([result,...parameters.map(p=>p.type)].some(t=>!['double','bool'].includes(t)))) return null;
    // Eligibility is checked before binding: unsupported syntax keeps the old path.
    const Eligible = n => {
        if(collections && CollectionEligible(n,Eligible))return true;
        if(collections&&n.type==='LogicalExpression'&&n.operator==='??')return Eligible(n.left)&&Eligible(n.right);
        if(collections&&ObjectOperation(n))return n.arguments.every(Eligible);
        if(collections&&n.type==='CallExpression'&&!n.optional&&n.arguments.every(Eligible)&&n.callee.type==='MemberExpression'&&Eligible(n.callee.object)&&(!n.callee.computed||Eligible(n.callee.property)))return true;
        if(collections && n.type==='CallExpression' && !n.optional && ['CallExpression','ConditionalExpression','AssignmentExpression'].includes(n.callee.type))return Eligible(n.callee)&&n.arguments.every(Eligible);
        switch (n.type) {
        case "SpreadElement": return collections&&Eligible(n.argument);
        case "EmptyStatement": return mutable;
        case "ExpressionStatement": return (mutable || updates && ['UpdateExpression','AssignmentExpression','CallExpression'].includes(n.expression.type)) && Eligible(n.expression);
        case "WhileStatement": case "DoWhileStatement": return mutable && Eligible(n.test) && Eligible(n.body);
        case "ForStatement": return mutable && (!n.init || Eligible(n.init)) && (!n.test || Eligible(n.test)) && (!n.update || Eligible(n.update)) && Eligible(n.body);
        case 'ForOfStatement': return collections && !n.await && n.left.type==='VariableDeclaration' && ['const','let'].includes(n.left.kind) && n.left.declarations.length===1 && (n.left.declarations[0].id.type==='Identifier'&&TYPE[localType(n.left.declarations[0].id)]||n.left.declarations[0].id.type==='ArrayPattern'&&n.left.declarations[0].id.elements.length===2&&n.left.declarations[0].id.elements.every(e=>e?.type==='Identifier'&&TYPE[localType(e)])) && !n.left.declarations[0].init && Eligible(n.right) && Eligible(n.body);
        case "BreakStatement": case "ContinueStatement": return (mutable || collections) && !n.label;
        case "AssignmentExpression": return (mutable || updates && ['=','+=','-=','*=','/='].includes(n.operator)) && (n.left.type === "Identifier" || collections&&n.left.type==='MemberExpression'&&Eligible(n.left.object)&&(!n.left.computed||Eligible(n.left.property))) && ["=", "+=", "-=", "*=", "/=", "%=", "&=", "|=", "^=", "<<=", ">>=", ">>>="].includes(n.operator) && Eligible(n.right);
        case "UpdateExpression": return (mutable || updates) && (n.argument.type === "Identifier"||collections&&n.argument.type==='MemberExpression'&&Eligible(n.argument)) && ["++", "--"].includes(n.operator);
        case "BlockStatement": return n.body.every(Eligible);
        case "ReturnStatement": return n.argument?Eligible(n.argument):collections;
        case "IfStatement": return Eligible(n.test) && Eligible(n.consequent) && (!n.alternate || Eligible(n.alternate));
        case "VariableDeclaration": return ["let", "const"].includes(n.kind) && n.declarations.every(d => d.id.type === "Identifier" && TYPE[localType(d.id)] && d.init && Eligible(d.init));
        case "Identifier": return true;
        case "Literal": return ['number','boolean'].includes(typeof n.value) || collections && (n.value===null || typeof n.value==='string');
        case 'ObjectExpression': return collections && n.properties.every(p=>p.type==='Property'&&['init','get','set'].includes(p.kind)&&(!p.computed||IteratorSymbol(p.key)||Eligible(p.key))&&(p.method||p.kind!=='init'||['ArrowFunctionExpression','FunctionExpression'].includes(p.value.type)?p.value.params.length<=8&&!p.value.id&&!p.value.async&&!p.value.generator&&p.value.params.every(MethodParameter)&&Eligible(p.value.body):Eligible(p.value)));
        case 'Super': return collections;
        case 'ThisExpression': return collections;
        case "ArrayExpression": return collections && (n.elements.length===1 && n.elements[0]?.type==='SpreadElement'?Eligible(n.elements[0].argument):n.elements.every(e=>e && Eligible(e)));
        case 'FunctionExpression': case "ArrowFunctionExpression": return collections && !n.async && !n.generator && !n.id && (n.expression||n.body.type==='BlockStatement'&&n.body.body.length===1&&n.body.body[0].type==='ReturnStatement'&&n.body.body[0].argument) && n.params.length<=3 && n.params.every(p=>p.type==='Identifier' && ['double','bool','string'].includes(localType(p))) && Eligible(n.body);
        case "MemberExpression": return !n.optional && (collections&&Eligible(n.object)&&(!n.computed||Eligible(n.property)) || !mutable && n.computed && n.object.type === "ArrayExpression" && n.object.elements.length > 0 && n.object.elements.every(e => e && Eligible(e)) && n.property.type === "Literal" && Number.isSafeInteger(n.property.value) && n.property.value >= 0 && n.property.value < n.object.elements.length);
        case "UnaryExpression": return (["+", "-", "!"].includes(n.operator) || mutable && n.operator === "~") && Eligible(n.argument);
        case "BinaryExpression": return (["+", "-", "*", "/", "<", "<=", ">", ">=", "===", "!==", "==", "!="].includes(n.operator) || mutable && ["%", "&", "|", "^", "<<", ">>", ">>>"].includes(n.operator)) && Eligible(n.left) && Eligible(n.right);
        case "LogicalExpression": return ["&&", "||"].includes(n.operator) && Eligible(n.left) && Eligible(n.right);
        case "ConditionalExpression": return Eligible(n.test) && Eligible(n.consequent) && Eligible(n.alternate);
        case "CallExpression": return !n.optional && n.arguments.every(Eligible) && (collections && n.callee.type === 'ArrowFunctionExpression' && !n.callee.async && n.arguments.length===n.callee.params.length && n.callee.params.every(p=>p.type==='Identifier' && TYPE[localType(p)]) && n.callee.expression && Eligible(n.callee.body) || collections && n.callee.type==='MemberExpression' && !n.callee.computed && !n.callee.optional && (n.callee.property.name==='slice' && n.arguments.length===0 || n.callee.property.name==='concat' && n.arguments.length===1) && Eligible(n.callee.object) || n.callee.type === "Identifier" && (collections || Object.hasOwn(functions, n.callee.name)) || n.callee.type === "MemberExpression" && !n.callee.computed && !n.callee.optional && n.callee.object.name === "Math" && ["sqrt", "round", "floor", "ceil", "trunc", "abs", "sign", "min", "max"].includes(n.callee.property.name) && (["min", "max"].includes(n.callee.property.name) || n.arguments.length === 1));
        default: return collections&&n.type==='CallExpression'&&!n.optional&&!n.arguments.length&&n.callee.type==='MemberExpression'&&Eligible(n.callee.object)&&(!n.callee.computed||Eligible(n.callee.property));
        }
    };
    if (!Eligible(_node.body)) return null;
    const symbols = [], scopes = [];
    const Span = n => ({ start: n.start - 1, end: n.end - 1 });
    const NewScope = parent => {
        const scope = { id: scopes.length, parent: parent?.id ?? null, bindings: new Map() };
        scopes.push(scope);
        return scope;
    };
    const Declare = (scope, n, type, kind) => {
        if (scope.bindings.has(n.name)) fail("IR_DUPLICATE_BINDING", n.name);
        const symbol = { id: symbols.length, name: n.name, type, kind, scope: scope.id, span: Span(n) };
        symbols.push(symbol);
        scope.bindings.set(n.name, symbol);
        return symbol;
    };
    const Lookup = (scope, name) => {
        for (let current = scope; current; current = scopes[current.parent]) {
            if (current.bindings.has(name)) return current.bindings.get(name);
        }
        return null;
    };
    const Require = (actual, expected, n) => {
        if (actual !== expected) fail("IR_TYPE_MISMATCH", `${n.type} at ${n.start - 1}: expected ${expected}, got ${actual}`);
    };
    const Expr = (n,scope,initialized,expected) => {
        const value=RawExpr(n,scope,initialized,expected);
        if(value.type!==expected&&(KeyArrays.has(value.type)&&KeyArrays.has(expected)||KeyFunctions.has(value.type)&&KeyFunctions.has(expected)))return {kind:'KeyUnbox',type:expected,value:ToPortableKey(value,fail),effect:'call',span:value.span};
        if(value.type==='Key'&&Object.values(TYPE).includes(expected)&&expected!=='Key')return {kind:'KeyUnbox',type:expected,value,effect:'call',span:value.span};
        return expected==='Key'?ToPortableKey(value,fail):value;
    };
    const RawExpr = (n, scope, initialized, expected) => {
        const make = (kind, type, fields) => {
            const effectful=value=>Array.isArray(value)?value.some(effectful):!!value && typeof value==='object' && ['call','write'].includes(value.effect);
            return { kind, type, effect: mutable ? 'local-state' : Object.values(fields).some(effectful) ? 'call' : 'pure', span: Span(n), ...fields };
        };
        const child = (c,type) => Expr(c, scope, initialized,type);
        const property=(node,computed)=>{
            if(computed&&IteratorSymbol(node)){if(Lookup(scope,'Symbol')||_options.shadowedGlobals?.includes('Symbol'))fail('PORTABLE_COLLECTION_SHADOWED','Symbol');return make('IteratorSymbol','Key',{});}
            if(computed&&node.type==='Literal'&&typeof node.value==='number')return ToPortableKey(make('Constant','String',{value:String(node.value)}),fail);
            return computed?child(node,'Key'):ToPortableKey(make('Constant','String',{value:node.name??String(node.value)}),fail);
        };
        if(collections&&ObjectOperation(n)){
            const api=ObjectOperation(n);
            if(Lookup(scope,api.owner)||_options.shadowedGlobals?.includes(api.owner))fail('PORTABLE_COLLECTION_SHADOWED',api.owner);
            if(n.arguments.length<api.minimum)fail('PORTABLE_OBJECT_BUILTIN',api.name);
            const type=api.result==='bool'?'Boolean':api.result==='array'&&expected!=='Key'?'KeyArray':'Key';
            return {...make('ObjectBuiltin',type,{operation:api.id,operands:n.arguments.map(a=>child(a,'Key'))}),effect:'call'};
        }
        if (_options.denseArrayMethods && n.type==='CallExpression' && n.callee.type==='MemberExpression' &&
            !n.callee.computed && !n.callee.optional && !n.optional &&
            ['push','pop','shift','unshift','includes','indexOf','reverse','slice','concat'].includes(n.callee.property.name)) {
            const object=child(n.callee.object);
            if (KeyArrays.has(object.type)) {
                const method=n.callee.property.name, count=n.arguments.length;
                const element=object.type==='KeyArray'?'Key':object.type==='BooleanArray'?'Boolean':'Number64';
                const search=method==='includes'||method==='indexOf';
                if ((search && (count<1 || count>2)) || (method==='slice' && count>2) ||
                    (['reverse','shift','pop'].includes(method) && count) || n.arguments.some(a=>a.type==='SpreadElement'))
                    fail('PORTABLE_ARRAY_SIGNATURE',method);
                const operands=n.arguments.map((arg,i)=>{
                    const type=method==='concat'?object.type:method==='slice'||search&&i===1?'Number64':element;
                    const value=child(arg,type);
                    Require(value.type,type,arg);
                    return value;
                });
                const type=({push:'Number64',unshift:'Number64',pop:'Key',shift:'Key',includes:'Boolean',indexOf:'Number64'})[method]??object.type;
                return {...make('DenseArrayCall',type,{object,method,operands}),effect:'call'};
            }
        }
        if(collections && CollectionEligible(n,Eligible))return LowerCollection(n,{child,make,require:Require,shadowed:name=>!!Lookup(scope,name) || _options.shadowedGlobals?.includes(name),fail,expected:n.type==='NewExpression'&&TYPE[localType(n)]==='KeyValueMap'?'KeyValueMap':expected ?? (n.type==='NewExpression'?TYPE[localType(n)]:undefined)});
        if(n.type==='LogicalExpression'&&n.operator==='??'){
            const value=child(n.left);Require(value.type,'Key',n.left);const fallback=child(n.right,expected);
            return {...make('KeyValueOr',fallback.type,{value,fallback}),effect:'call'};
        }
        if (n.type === "AssignmentExpression" || n.type === "UpdateExpression") {
            const member=n.left??n.argument;
            if(member?.type==='MemberExpression'){
                const isSuper=member.object.type==='Super';if(isSuper&&homeSymbol===null)fail('PORTABLE_SUPER_HOME','super requires an object method home.');
                const object=isSuper?make('Read','Key',{symbol:thisSymbol}):child(member.object,'Key'),key=property(member.property,member.computed),home=isSuper?make('Read','Key',{symbol:homeSymbol}):null;
                const value=n.right?child(n.right,'Key'):ToPortableKey(make('Constant','Number64',{value:'1'}),fail);
                if(n.operator==='=')return {...make('ObjectSet','Key',{object,key,value,home}),effect:'call'};
                const op=({'++':n.prefix?1:5,'--':n.prefix?2:6,'+=':1,'-=':2,'*=':3,'/=':4})[n.operator];
                if(!op)fail('PORTABLE_OBJECT_ASSIGNMENT',n.operator);
                return {...make('ObjectUpdate','Key',{object,key,value,operation:op,home}),effect:'call'};
            }
            const id = n.left ?? n.argument, symbol = Lookup(scope, id.name);
            if (!symbol && functions[id.name]?.moduleIndex!==undefined) {
                const binding=functions[id.name],type=TYPE[binding.result];
                if(!binding.mutable)fail('IR_CONST_ASSIGNMENT',id.name);
                const value=n.right?child(n.right,type):make('Constant','Number64',{value:'1'});
                Require(value.type,type,n);
                if(n.operator!=='=')Require(type,'Number64',n);
                return {...make('ModuleAssign',type,{index:binding.moduleIndex,operator:n.operator,value,prefix:n.prefix??true}),effect:'write'};
            }
            if (!symbol) throw OUTSIDE;
            if (!initialized.has(symbol.id)&&!defaultParameters?.has(symbol.id)) fail("IR_UNINITIALIZED_BINDING", id.name);
            if (symbol.kind === "const") fail("IR_CONST_ASSIGNMENT", id.name);
            if (updates && !mutable && symbol.type !== 'Number64' && n.operator!=='=') throw OUTSIDE;
            const value = n.right ? child(n.right,symbol.type) : make("Constant", "Number64", { value: "1" });
            Require(value.type, symbol.type, n);
            if (n.operator !== "=") Require(symbol.type, "Number64", n);
            symbol.mutable = true;
            if(defaultParameters?.has(symbol.id))return {...make('ParameterAssign',symbol.type,{...defaultParameters.get(symbol.id),operator:n.operator,value,prefix:n.prefix??true}),effect:'write'};
            return { ...make("Assign", symbol.type, { symbol: symbol.id, operator: n.operator, value, prefix: n.prefix ?? true }), effect: "write" };
        }
        if(n.type==='ThisExpression'){if(thisSymbol===null)fail('PORTABLE_OBJECT_THIS','this is only supported inside object methods.');return make('Read','Key',{symbol:thisSymbol});}
        if(n.type==='ObjectExpression'){
            const pairs=[];
            for(const p of n.properties){
                let mode=!p.computed&&!p.method&&p.kind==='init'&&(p.key.name??p.key.value)==='__proto__'?3:p.kind==='get'?1:p.kind==='set'?2:0;
                if(p.method||p.kind!=='init')mode+=4;
                pairs.push(ToPortableKey(make('Constant','Number64',{value:String(mode)}),fail));
                pairs.push(property(p.key,p.computed));
                if(p.kind==='init'&&!p.method&&!['ArrowFunctionExpression','FunctionExpression'].includes(p.value.type)){pairs.push(child(p.value,'Key'));continue;}
                const inner=NewScope(scope),receiver=Declare(inner,{name:'this',start:p.start,end:p.start},'Key','parameter'),home=Declare(inner,{name:'<home>',start:p.start,end:p.start},'Key','parameter'),ready=new Set(initialized);
                const savedReturn=returnType,savedThis=thisSymbol,savedHome=homeSymbol,savedDefaults=defaultParameters,savedLoop=loopDepth;
                returnType='Key';thisSymbol=p.value.type==='ArrowFunctionExpression'?savedThis:receiver.id;homeSymbol=p.value.type==='ArrowFunctionExpression'?savedHome:(p.method||p.kind!=='init'?home.id:null);loopDepth=0;
                ready.add(receiver.id);ready.add(home.id);
                const binding=BindParameters(p.value.params,inner,ready),params=binding.params;
                const initializers=binding.initializers;
                for(const param of params)ready.add(param.id);
                const body=p.value.body.type==='BlockStatement'?Block(p.value.body,inner,ready,true):{statements:[{kind:'Return',value:Expr(p.value.body,inner,ready,'Key'),span:Span(p.value.body)}],returns:true};returnType=savedReturn;thisSymbol=savedThis;homeSymbol=savedHome;defaultParameters=savedDefaults;loopDepth=savedLoop;
                if(!body.returns)body.statements.push({kind:'Return',value:make('KeyUndefined','Key',{}),span:Span(p.value)});
                pairs.push(make('ObjectMethod','Key',{receiver:receiver.id,home:home.id,parameters:params.map(p=>p.id),parameterScope:binding.scope,initializers,body}));
            }
            return make('ObjectNew','Key',{pairs});
        }
        if (n.type === "Literal") {
            if(n.value===null)return make('KeyNull','Key',{});
            return make('Constant',typeof n.value==='string'?'String':typeof n.value==='boolean'?'Boolean':'Number64',{value:String(n.value)});
        }
        if (n.type === 'ArrowFunctionExpression'||n.type==='FunctionExpression') {
            const inner=NewScope(scope), ready=new Set(initialized);
            const params=n.params.map(p=>Declare(inner,p,TYPE[localType(p)],'parameter'));
            for(const symbol of params)ready.add(symbol.id);
            const savedThis=thisSymbol,savedHome=homeSymbol;if(n.type==='FunctionExpression'){thisSymbol=null;homeSymbol=null;}
            const expression=n.body.type==='BlockStatement'?n.body.body[0].argument:n.body;
            const body=Expr(expression,inner,ready,CallbackTypes[expected]?.result ?? 'Number64');
            thisSymbol=savedThis;homeSymbol=savedHome;
            const type=CallbackType(params.map(p=>p.type),body.type);
            if(!type)throw OUTSIDE;
            return make('Closure',type,{parameters:params.map(symbol=>symbol.id),body});
        }
        if (n.type === "ArrayExpression") {
            if(n.elements.length===1 && n.elements[0]?.type==='SpreadElement')return SnapshotIterator(child(n.elements[0].argument),make,fail,expected);
            if(expected==='Key')return make('ArrayObject','Key',{elements:n.elements.map(c=>child(c,'Key'))});
            const elements = n.elements.map(c=>child(c,expected==='KeyArray'?'Key':undefined));
            if(expected==='KeyArray'||elements.some(e=>['Key','String'].includes(e.type))){return make('NumberArray','KeyArray',{elements:elements.map(e=>ToPortableKey(e,fail))});}
            const boolean=collections && (expected==='BooleanArray'||elements[0]?.type==='Boolean');
            elements.forEach((element,i)=>Require(element.type,boolean?'Boolean':'Number64',n.elements[i]));
            return make('NumberArray', boolean?'BooleanArray':'NumberArray', {elements});
        }
        if (n.type === "MemberExpression") {
            if(!n.computed&&n.object.name==='Symbol'&&n.property.name==='iterator'){
                if(Lookup(scope,'Symbol')||_options.shadowedGlobals?.includes('Symbol'))fail('PORTABLE_COLLECTION_SHADOWED','Symbol');
                return make('IteratorSymbol','Key',{});
            }
            if(n.object.type==='Super'){
                if(homeSymbol===null)fail('PORTABLE_SUPER_HOME','super requires a method home.');
                return {...make('SuperGet','Key',{home:make('Read','Key',{symbol:homeSymbol}),receiver:make('Read','Key',{symbol:thisSymbol}),key:property(n.property,n.computed)}),effect:'call'};
            }
            if(!n.computed&&n.object.name==='Object'&&n.property.name==='prototype'){
                if(Lookup(scope,'Object')||_options.shadowedGlobals?.includes('Object'))fail('PORTABLE_COLLECTION_SHADOWED','Object');
                return make('ObjectPrototype','Key',{});
            }
            const object=child(n.object);
            if(KeyArrays.has(object.type)&&n.computed&&n.object.type==='ArrayExpression'&&n.property.type==='Literal'&&typeof n.property.value==='number'&&(!Number.isSafeInteger(n.property.value)||n.property.value<0||n.property.value>=n.object.elements.length))throw OUTSIDE;
            if(KeyArrays.has(object.type)&&n.computed)return {...make('ObjectGet','Key',{object:ToPortableKey(object,fail),key:property(n.property,true)}),effect:'call'};
            if(object.type==='Key')return {...make('ObjectGet','Key',{object,key:property(n.property,n.computed)}),effect:'call'};
            if(n.computed&&(n.object.type!=='ArrayExpression'||n.property.type!=='Literal'||!Number.isSafeInteger(n.property.value)||n.property.value<0||n.property.value>=n.object.elements.length))throw OUTSIDE;
            if (!n.computed) {
                const array=object;
                if(n.property.name==='done') {
                    if(!IsStep(array.type))fail('PORTABLE_ITERATOR_STEP',array.type);
                    return make('IteratorDone','Boolean',{object:array});
                }
                if(n.property.name==='size') {
                    if(!IsNumberCollection(array.type))fail('PORTABLE_COLLECTION_TYPE',array.type);
                    return {...make('CollectionCall','Number64',{object:array,method:'Size',operands:[]}),effect:'call'};
                }
                if(n.property.name!=='length')throw OUTSIDE;
                if(array.type==='String')return make('StringLength','Number64',{object:array});
                if(!['BooleanArray','KeyArray'].includes(array.type))Require(array.type,'NumberArray',n.object);
                return make('ArrayLength','Number64',{array});
            }
            // Every element is checked: this optimization is valid only for the pure
            // IR, where evaluating an unused element cannot produce side effects.
            const elements = n.object.elements.map(child);
            // User functions can fail to terminate; dropping a call would change behavior.
            const containsCall = node => node && typeof node === 'object' && (['call','write','local-state'].includes(node.effect) || ['FunctionCall','InvokeValue','Assign'].includes(node.kind) || Object.values(node).some(value => Array.isArray(value) ? value.some(containsCall) : containsCall(value)));
            if (elements.some(containsCall)) throw OUTSIDE;
            return elements[n.property.value];
        }
        if (n.type === "Identifier") {
            const symbol = Lookup(scope, n.name);
            if(collections && !symbol && n.name==='undefined' && !_options.shadowedGlobals?.includes('undefined'))return make('KeyUndefined','Key',{});
            if(!symbol&&functions[n.name]?.moduleIndex!==undefined)return {...make('ModuleRead',TYPE[functions[n.name].result],{index:functions[n.name].moduleIndex}),effect:'call'};
            if(!symbol&&collections&&functions[n.name]){let target=n.name;const seen=new Set();while(functions[target]?.alias&&!seen.has(target)){seen.add(target);target=functions[target].alias;}const signature=functions[target];const type=!signature.advanced&&CallbackType(signature.parameters.map(t=>TYPE[t]),TYPE[signature.result]);if(type)return make('FunctionReference',type,{name:target});}
            if (!symbol) throw OUTSIDE;
            if(defaultParameters?.has(symbol.id))return {...make('ParameterRead',symbol.type,{...defaultParameters.get(symbol.id)}),effect:'call'};
            if (!initialized.has(symbol.id)) fail("IR_UNINITIALIZED_BINDING", n.name);
            return make("Read", symbol.type, { symbol: symbol.id });
        }
        if (n.type === "UnaryExpression") {
            const type = n.operator === "!" ? "Boolean" : "Number64",operand=child(n.argument,type);
            Require(operand.type, type, n);
            return make("Unary", type, { operator: n.operator, operand });
        }
        if (n.type === "CallExpression") {
            if(n.callee.type==='MemberExpression'&&n.callee.object.type==='Super'){
                if(homeSymbol===null)fail('PORTABLE_SUPER_HOME','super requires a method home.');
                return {...make('ObjectCall','Key',{object:make('Read','Key',{symbol:thisSymbol}),home:make('Read','Key',{symbol:homeSymbol}),key:property(n.callee.property,n.callee.computed),operands:n.arguments.map(a=>child(a,'Key'))}),effect:'call'};
            }
            if(n.callee.type==='MemberExpression'&&n.callee.object.name!=='Math'&&(!n.callee.computed||!IteratorSymbol(n.callee.property))){
                const object=child(n.callee.object);
                if (_options.partialApplication && CallbackTypes[object.type] && !n.callee.computed && n.callee.property.name==='bind') {
                    const {parameters,result}=CallbackTypes[object.type];
                    const [receiver,...fixed]=n.arguments;
                    if (n.arguments.some(a=>a.type==='SpreadElement')) {
                        const spreads=n.arguments.map(a=>a.type==='SpreadElement');
                        const width=n.arguments.reduce((n,a)=>n+(a.type==='SpreadElement' ? a.argument.elements?.length??1 : 1),-1);
                        const count=CallbackTypes[expected] ? parameters.length-CallbackTypes[expected].parameters.length : width;
                        const type=CallbackType(parameters.slice(count),result);
                        if (!type || count<0 || count>parameters.length) throw OUTSIDE;
                        const operands=n.arguments.map((a,i)=>child(spreads[i]?a.argument:a,'Key'));
                        return {...make('BindSpread',type,{object,operands,spreads,count}),effect:'call'};
                    }
                    if (!receiver || fixed.length>parameters.length) throw OUTSIDE;
                    const type=CallbackType(parameters.slice(fixed.length),result);
                    if (!type) throw OUTSIDE;
                    const operands=fixed.map((arg,i)=>child(arg,parameters[i]));
                    operands.forEach((value,i)=>Require(value.type,parameters[i],fixed[i]));
                    return {...make('BindValue',type,{object,receiver:child(receiver,'Key'),operands}),effect:'call'};
                }

                if(object.type==='Key'){
                    return {...make('ObjectCall','Key',{object,key:property(n.callee.property,n.callee.computed),operands:n.arguments.map(a=>child(a,'Key'))}),effect:'call'};
                }
            }
            if(['CallExpression','ConditionalExpression','AssignmentExpression'].includes(n.callee.type)) {
                const callable=child(n.callee),signature=CallbackTypes[callable.type];
                if(!signature||n.arguments.length!==signature.parameters.length)throw OUTSIDE;
                const operands=n.arguments.map((c,i)=>child(c,signature.parameters[i]));operands.forEach((v,i)=>Require(v.type,signature.parameters[i],n.arguments[i]));
                return {...make('InvokeExpression',signature.result,{callable,operands}),effect:'call'};
            }
            if (n.callee.type==='MemberExpression' && n.callee.property.name==='slice' && n.arguments.length===0) {
                const array=child(n.callee.object);Require(array.type,'NumberArray',n.callee.object);
                return make('ArrayCopy','NumberArray',{array});
            }
            if (n.callee.type==='MemberExpression' && n.callee.property.name==='concat' && n.arguments.length===1) {
                const left=child(n.callee.object),right=child(n.arguments[0]);Require(left.type,'NumberArray',n.callee.object);Require(right.type,'NumberArray',n.arguments[0]);
                return make('ArrayConcat','NumberArray',{left,right});
            }
            if (n.callee.type === 'ArrowFunctionExpression') {
                const operands=n.arguments.map((arg,i)=>child(arg,TYPE[localType(n.callee.params[i])])), inner=NewScope(scope), ready=new Set(initialized);
                const params=n.callee.params.map((p,i)=>{const symbol=Declare(inner,p,TYPE[localType(p)],'parameter'); Require(operands[i].type,symbol.type,p); ready.add(symbol.id); return symbol.id;});
                const body=Expr(n.callee.body,inner,ready);
                if(body.type==='Void')throw OUTSIDE;
                return make('InlineCall',body.type,{params,operands,body});
            }
            if (n.callee.type === 'Identifier') {
                const local=Lookup(scope, n.callee.name);
                if(!local && functions[n.callee.name]?.moduleIndex!==undefined) {
                    const callable=child(n.callee), signature=CallbackTypes[callable.type];
                    if(!signature||n.arguments.length!==signature.parameters.length)throw OUTSIDE;
                    const operands=n.arguments.map((arg,i)=>child(arg,signature.parameters[i]));
                    operands.forEach((v,i)=>Require(v.type,signature.parameters[i],n.arguments[i]));
                    return {...make('InvokeExpression',signature.result,{callable,operands}),effect:'call'};
                }
                if(local) {
                    const signature=CallbackTypes[local.type];
                    if(!signature || !initialized.has(local.id)&&!defaultParameters?.has(local.id) || n.arguments.length!==signature.parameters.length) throw OUTSIDE;
                    const operands=n.arguments.map((c,i)=>child(c,signature.parameters[i]));operands.forEach((v,i)=>Require(v.type,signature.parameters[i],n.arguments[i]));
                    if(defaultParameters?.has(local.id))return {...make('InvokeExpression',signature.result,{callable:child(n.callee),operands}),effect:'call'};
                    return {...make('InvokeValue',signature.result,{symbol:local.id,operands}),effect:'call'};
                }
                const signature=functions[n.callee.name];if(!signature||!TYPE[signature.result])throw OUTSIDE;
                const operands=n.arguments.map((arg,i)=>child(arg.type==='SpreadElement'?arg.argument:arg,signature.advanced?(arg.type==='ArrayExpression'&&KeyArrays.has(TYPE[signature.parameters[i]])||['ArrowFunctionExpression','FunctionExpression'].includes(arg.type)&&KeyFunctions.has(TYPE[signature.parameters[i]])?TYPE[signature.parameters[i]]:'Key'):TYPE[signature.parameters[i]]));
                if(signature.advanced)for(let i=0;i<operands.length;i++)operands[i]=ToPortableKey(operands[i],fail);
                if(!signature.advanced&&(signature.parameters.length!==operands.length||n.arguments.some(a=>a.type==='SpreadElement')))throw OUTSIDE;
                if(!signature.advanced)operands.forEach((operand,i)=>Require(operand.type,TYPE[signature.parameters[i]],n.arguments[i]));
                return {...make('FunctionCall',TYPE[signature.result],{name:n.callee.name,operands,signature,advanced:signature.advanced,spreads:n.arguments.map(a=>a.type==='SpreadElement')}),effect:'call'};
            }
            if(n.callee.type!=='MemberExpression'||n.callee.object.name!=='Math'||!["sqrt","round","floor","ceil","trunc","abs","sign","min","max"].includes(n.callee.property.name))throw OUTSIDE;
            if (Lookup(scope, "Math")) throw OUTSIDE;
            const operands = n.arguments.map(child);
            operands.forEach(operand => Require(operand.type, "Number64", n));
            return make("Intrinsic", "Number64", { operation: "number." + n.callee.property.name, ...(["min", "max"].includes(n.callee.property.name) ? { operands } : { operand: operands[0] }) });
        }
        if (n.type === "ConditionalExpression") {
            const condition = child(n.test,'Boolean'), consequent = child(n.consequent,expected), alternate = child(n.alternate,expected);
            Require(condition.type, "Boolean", n.test);
            Require(alternate.type, consequent.type, n);
            return make("Select", consequent.type, { condition, consequent, alternate });
        }
        const operandType=['&&','||'].includes(n.operator)?'Boolean':['+','-','*','/','<','<=','>','>='].includes(n.operator)?'Number64':undefined;
        const left = child(n.left,operandType), right = child(n.right,operandType);
        if(left.type==='Void' || right.type==='Void')throw OUTSIDE;
        const logical = n.type === "LogicalExpression", equality = ["===", "!==", "==", "!="].includes(n.operator);
        if(equality && [left.type,right.type].some(t=>['Key','String','KeyObject'].includes(t))) {
            if(!['===','!=='].includes(n.operator))throw OUTSIDE;
            return make('KeyEqual','Boolean',{left:ToPortableKey(left,fail),right:ToPortableKey(right,fail),negated:n.operator==='!=='});
        }
        if(equality && [left.type,right.type].some(t=>IsNumberCollection(t)||IsIterator(t)||IsStep(t))) {
            Require(right.type,left.type,n);if(!['===','!=='].includes(n.operator))throw OUTSIDE;
            return make('CollectionIdentity','Boolean',{left,right,negated:n.operator==='!=='});
        }
        if(equality&&[left.type,right.type].some(t=>KeyArrays.has(t)||KeyFunctions.has(t))){if(!['===','!=='].includes(n.operator))throw OUTSIDE;return make('KeyEqual','Boolean',{left:ToPortableKey(left,fail),right:ToPortableKey(right,fail),negated:n.operator==='!=='});}
        Require(left.type, logical ? "Boolean" : equality ? right.type : "Number64", n);
        Require(right.type, left.type, n);
        const type = logical || equality || ["<", "<=", ">", ">="].includes(n.operator) ? "Boolean" : "Number64";
        return make(logical ? "ShortCircuit" : "Binary", type, { operator: n.operator, left, right });
    };
    const BindParameters=(nodes,scope,ready)=>{
        const params=[];
        const DeclarePattern=(n,rest=false)=>{
            if(n.type==='AssignmentPattern')return DeclarePattern(n.left,rest);
            if(n.type==='RestElement')return DeclarePattern(n.argument,true);
            if(n.type==='Identifier'){const type=rest?'Key':TYPE[localType(n)];if(!Object.values(TYPE).includes(type))fail('PORTABLE_PARAMETER_TYPE',n.name);params.push(Declare(scope,n,type,'parameter'));return;}
            if(n.type==='ArrayPattern'){n.elements.forEach(e=>{if(e)DeclarePattern(e);});return;}
            if(n.type==='ObjectPattern'){n.properties.forEach(p=>DeclarePattern(p.type==='RestElement'?p:p.value));return;}
            fail('PORTABLE_PARAMETER_PATTERN',n.type);
        };
        nodes.forEach(n=>{if(!PatternEligible(n))fail('PORTABLE_PARAMETER_PATTERN',name+':'+n.type+':'+(ParameterId(n).name??'pattern')+':'+localType(ParameterId(n)));DeclarePattern(n);});
        const parameterScope=Declare(scope,{name:'<parameters>',start:nodes[0]?.start??_node.start,end:nodes[0]?.start??_node.start},'ParameterScope','parameter');
        defaultParameters=new Map(defaultParameters??[]);params.forEach((p,i)=>defaultParameters.set(p.id,{index:i,scope:parameterScope.id}));
        const Plan=n=>{
            if(n.type==='Identifier')return {binding:0,index:defaultParameters.get(Lookup(scope,n.name).id).index,children:[]};
            if(n.type==='AssignmentPattern'){const expected=n.left.type==='Identifier'?Lookup(scope,n.left.name).type:'Key';return {binding:1,value:ToPortableKey(Expr(n.right,scope,ready,expected),fail),children:[Plan(n.left)]};}
            if(n.type==='RestElement')return {binding:7,children:[Plan(n.argument)]};
            if(n.type==='ArrayPattern')return {binding:5,children:n.elements.map(e=>e?Plan(e):{binding:6,children:[]})};
            return {binding:2,children:n.properties.map(p=>p.type==='RestElement'?{binding:4,children:[Plan(p.argument)]}:{binding:3,value:p.computed?Expr(p.key,scope,ready,'Key'):{kind:'KeyBox',type:'Key',conversion:'String',value:{kind:'Constant',type:'String',value:String(p.key.name??p.key.value)}},children:[Plan(p.value)]})};
        };
        const initializers=nodes.map(n=>({rest:n.type==='RestElement',plan:Plan(n.type==='RestElement'?n.argument:n)}));
        return {params,initializers,scope:parameterScope.id};
    };
    const root = NewScope(null), initialized = new Set();
    let initializers=null,parameterScope=null;
    let params = advanced?[]:parameters.map((p, i) => {
        const symbol = Declare(root, _node.params[i], TYPE[p.type], "parameter");
        initialized.add(symbol.id);return symbol.id;
    });
    const Block = (n, parent, incoming, reuse = false) => {
        const scope = reuse ? parent : NewScope(parent), ready = new Set(incoming);
        for (const statement of n.body) if (statement.type === "VariableDeclaration") {
            for (const d of statement.declarations) Declare(scope, d.id, TYPE[localType(d.id)], statement.kind);
        }
        let returns = false;
        const statements = n.body.flatMap(statement => {
            const lowered = Statement(statement, scope, ready);
            returns ||= lowered.returns;
            return lowered.nodes;
        });
        return { kind: "Block", scope: scope.id, span: Span(n), statements, returns };
    };
    let loopDepth = 0;
    const Statement = (n, scope, ready) => {
        if (n.type === "EmptyStatement") return { nodes: [], returns: false };
        if(n.type==='ForOfStatement') {
            const loopScope=NewScope(scope),decl=n.left.declarations[0],patterns=decl.id.type==='ArrayPattern'?decl.id.elements:[decl.id],symbols=patterns.map(p=>Declare(loopScope,p,TYPE[localType(p)],n.left.kind)),loopReady=new Set(ready);
            const value=Expr(n.right,loopScope,loopReady);
            const create=(kind,type,fields)=>({kind,type,effect:'call',span:Span(n.right),...fields});
            const iterator=AsPortableIterator(value,create,fail);
            if(symbols.length===2&&iterator.type!=='GeneralIterator')fail('PORTABLE_ITERATOR_DESTRUCTURE','Pair destructuring requires entries or a custom iterator.');
            if(symbols.length===1&&!['GeneralIterator','KeyIterator'].includes(iterator.type))Require(symbols[0].type,CollectionElement(iterator.type),decl);
            for(const symbol of symbols)loopReady.add(symbol.id);loopDepth++;
            const body=Statement(n.body,loopScope,loopReady).nodes;loopDepth--;
            return {nodes:[{kind:'IteratorLoop',iterator,bindings:symbols.map((s,i)=>({symbol:s.id,index:symbols.length===1?null:i})),scope:loopScope.id,body,span:Span(n)}],returns:false};
        }
        if (n.type === "ExpressionStatement") return { nodes: [{ kind: "Evaluate", value: Expr(n.expression, scope, ready), span: Span(n) }], returns: false };
        if (["BreakStatement", "ContinueStatement"].includes(n.type)) {
            if (!loopDepth) fail("IR_LOOP_CONTROL", n.type);
            return { nodes: [{ kind: n.type === "BreakStatement" ? "Break" : "Continue", span: Span(n) }], returns: false };
        }
        if (["WhileStatement", "DoWhileStatement", "ForStatement"].includes(n.type)) {
            const loopScope = n.type === "ForStatement" ? NewScope(scope) : scope;
            const loopReady = new Set(ready);
            let init = [];
            if (n.init?.type === "VariableDeclaration") {
                for (const d of n.init.declarations) Declare(loopScope, d.id, TYPE[localType(d.id)], n.init.kind);
                init = Statement(n.init, loopScope, loopReady).nodes;
            } else if (n.init) init = [{ kind: "Evaluate", value: Expr(n.init, loopScope, loopReady), span: Span(n.init) }];
            const condition = n.test ? Expr(n.test, loopScope, loopReady) : { kind: "Constant", type: "Boolean", effect: "pure", value: "true", span: Span(n) };
            Require(condition.type, "Boolean", n.test ?? n);
            const update = n.update ? Expr(n.update, loopScope, loopReady) : null;
            loopDepth++;
            const body = Statement(n.body, loopScope, loopReady).nodes;
            loopDepth--;
            return { nodes: [{ kind: "Loop", mode: n.type, init, condition, update, body, span: Span(n) }], returns: false };
        }
        if (n.type === "BlockStatement") {
            const block = Block(n, scope, ready);
            return { nodes: [block], returns: block.returns };
        }
        if (n.type === "VariableDeclaration") return { returns: false, nodes: n.declarations.map(d => {
            const symbol = scope.bindings.get(d.id.name), value = Expr(d.init, scope, ready, symbol.type);
            // The same TS iterator type can use a native or boxed cursor.
            // Keep the producer's representation through local aliases and next().
            if(value.type==='KeyIterator' && ['BooleanIterator','NumberIterator'].includes(symbol.type) ||
               value.type==='KeyStep' && ['BooleanStep','NumberStep'].includes(symbol.type))symbol.type=value.type;
            Require(value.type, symbol.type, d);
            ready.add(symbol.id);
            return { kind: "Initialize", symbol: symbol.id, value, span: Span(d) };
        }) };
        if (n.type === "ReturnStatement") {
            if(!n.argument){if(returnType!=='Key')throw OUTSIDE;return {nodes:[{kind:'Return',value:{kind:'KeyUndefined',type:'Key',effect:'pure',span:Span(n)},span:Span(n)}],returns:true};}
            const value = Expr(n.argument, scope, ready, returnType);
            Require(value.type, returnType, n);
            return { nodes: [{ kind: "Return", value, span: Span(n) }], returns: true };
        }
        const condition = Expr(n.test, scope, ready,'Boolean');
        Require(condition.type, "Boolean", n.test);
        const consequent = Statement(n.consequent, scope, new Set(ready));
        const alternate = n.alternate ? Statement(n.alternate, scope, new Set(ready)) : null;
        return { nodes: [{ kind: "If", condition, consequent: consequent.nodes, alternate: alternate?.nodes ?? null, span: Span(n) }], returns: consequent.returns && !!alternate?.returns };
    };
    try {
        if(advanced){const binding=BindParameters(_node.params,root,initialized);initializers=binding.initializers;parameterScope=binding.scope;params=binding.params.map(p=>p.id);params.forEach(id=>initialized.add(id));}
        const body = Block(_node.body, root, initialized, true);
        if (!body.returns) fail("IR_MISSING_RETURN", name);
        return _Freeze({ kind: "Function", ...(functions[name]?.factory?{moduleFactory:true}:{}), version: mutable ? 2 : 1, name, result: TYPE[result], parameters: params, parameterScope, initializers, advanced, symbols, scopes: scopes.map(s => ({ id: s.id, parent: s.parent })), body, effect: mutable ? "local-state" : "pure", span: Span(_node) });
    } catch (error) {
        if (error === OUTSIDE) return null;
        throw error;
    }
}
