import {EmitPhpAsync} from './php-async.mjs';
import {CallbackAnnotations,CallbackType} from '../ir/portable-keys.mjs';
import { parse } from 'acorn';
import { ConvertMethodSource, Fail, Name } from '../source.mjs';

const PHP_TYPES = Object.freeze({...Object.fromEntries(Object.keys(CallbackAnnotations).map(k=>[k,'Closure'])),double:'float', bool:'bool', string:'string', key:'mixed',
    'double[]':'MuArray', 'bool[]':'MuArray', 'key[]':'MuArray',
    nummap:'MuOrdered', boolmap:'MuOrdered', keymap:'MuOrdered', valuemap:'MuOrdered',
    numset:'MuOrdered', boolset:'MuOrdered', keyset:'MuOrdered'});

function Walk(node, visit, parent = null) {
    if (!node?.type || visit(node,parent) === false) return;
    for (const value of Object.values(node)) {
        if (Array.isArray(value)) value.forEach(child => Walk(child,visit,node));
        else if (value?.type) Walk(value,visit,node);
    }
}

// Resolve constructor and static calls to already checked class descriptors.
function ClassReferences(classes, aliases, signatures, calls, bindings, prefix) {
    let count=0;
    const fail=detail=>Fail('PHP_UNSUPPORTED_PROFILE',detail);
    const resolve=name=>classes.get(aliases?.[name] ?? name);
    function call(target,params,result,args) {
        if (args.length>params.length || params.slice(args.length).some(p=>p.defaultValue==null))
            fail('Argument count for '+target);
        const id=prefix+'Call'+count++;
        signatures[id]={parameters:params.slice(0,args.length).map(p=>p.type),result};
        calls.set(id,target);
        return id;
    }
    function access(descriptor,receiver,key,parent,node) {
        const entry=descriptor?.properties.get(key);
        if (!entry) fail('Unknown or inaccessible class member '+key);
        if (entry.call) {
            if (parent?.type!=='CallExpression' || parent.callee!==node) fail('Unbound class method');
            return call(receiver+entry.call.name,entry.call.params,entry.call.void?'key':entry.call.result,parent.arguments);
        }
        const field=descriptor.fields.get(key), binding={};
        if (field) {
            if (!key.startsWith('static ')) fail('super requires method or accessor');
            const lhs=receiver+'$'+field.id;
            binding.read='MuScalar::read('+lhs+')';
            binding.write=value=>'('+lhs+' = '+value+')';
        } else {
            if (entry.get) binding.read=receiver+entry.get.name+'()';
            if (entry.set) binding.write=value=>'MuScalar::assign('+value+', '+receiver+entry.set.name+'(...))';
        }
        const id=prefix+'Access'+count++;
        signatures[id]={moduleIndex:bindings.length,result:field?.type ?? entry.get?.result ?? entry.set.params[0].type,mutable:!!binding.write};
        bindings.push(binding);
        return id;
    }
    function reference(n,parent,edit) {
        if (n.type==='NewExpression' && n.callee.type==='Identifier') {
            const cls=resolve(n.callee.name);
            if (!cls) return;
            const id=call('new '+cls.outputName,cls.params,'key',n.arguments);
            edit(n.start,n.callee.end,id+(n.end===n.callee.end?'()':''));
        }
        if (n.type==='MemberExpression' && n.object.type==='Identifier') {
            const cls=resolve(n.object.name);
            if (!cls) return;
            if (n.computed || n.optional) fail('Computed static access');
            edit(n.start,n.end,access(cls,cls.outputName+'::','static '+n.property.name,parent,n));
            return false;
        }
    }
    return {call,access,reference};
}

export function PhpClassUses(text,classes,aliases,functions) {
    const signatures=Object.assign(Object.create(null),functions), calls=new Map(), members=[];
    // Numeric indexes belong to module slots, class bindings use disjoint keys.
    const offset=Object.values(functions).filter(f=>f.moduleIndex!==undefined).length;
    members.length=offset;
    let prefix='muLinked';
    while (text.includes(prefix) || Object.keys(functions).some(n=>n.startsWith(prefix))) prefix+='_';
    const refs=ClassReferences(classes,aliases,signatures,calls,members,prefix), edits=[];
    const program=parse('('+text+')',{ecmaVersion:2022});
    Walk(program,(node,parent)=>refs.reference(node,parent,(a,b,id)=>edits.push([a-1,b-1,id])));
    for (const [a,b,id] of edits.sort((x,y)=>y[0]-x[0])) text=text.slice(0,a)+id+text.slice(b);
    return {text,signatures,calls,members};
}

// Class members are lowered to typed bindings, then use the same expression,
// statement and closure lowering as ordinary PHP function fragments.
export function EmitPhpClass(artifact, options) {
    const source = artifact.swiftClass.source, comments = [];
    const fail = detail => Fail('PHP_UNSUPPORTED_PROFILE',detail);
    const program = parse(source,{ecmaVersion:2022,sourceType:'module',onComment:comments});
    const cls = program.body[0]?.declaration ?? program.body[0];
    if (artifact.plan || program.body.length !== 1 || cls?.type !== 'ClassDeclaration' ||
        cls.id?.name !== artifact.metadata.className) fail('Expected a standalone base class');
    const className = Name(cls.id.name), outputName = 'MuClass_' + className;
    const classes = options.phpClasses ?? new Map(), chain = options.chain ?? [];
    const canonical = name=>options.classAliases?.[name] ?? name;
    if (chain.includes(className) || chain.length>=16) fail('Cyclic or excessive inheritance');
    if (Array.from(classes.keys()).some(n=>n.toLowerCase()===className.toLowerCase())) Fail('PHP_NAME_COLLISION',className);
    let base, prelude='';
    if (cls.superClass) {
        if (cls.superClass.type!=='Identifier') fail('Expected named superclass');
        const parent=Name(canonical(cls.superClass.name));
        if (!classes.has(parent)) {
            const parentSource=artifact.swiftClass.bases?.[parent];
            if (typeof parentSource!=='string') fail('Unknown or not yet initialized base '+parent);
            prelude=EmitPhpClass({metadata:{...artifact.metadata,className:parent},
                swiftClass:{...artifact.swiftClass,source:parentSource}}, {...options,phpClasses:classes,chain:[...chain,className]})+'\n';
        }
        base=classes.get(parent);
    }
    const privateMembers=new Set(artifact.metadata.privateMembers ?? []);
    const fieldName = key=> (key.type==='PrivateIdentifier'?'#':'') + Name(key.name);
    const types = {...artifact.metadata.types,...options.types};
    const raw = node => source.slice(node.start,node.end);
    const annotation = at => comments.findLast(c=>c.end<=at && /^\s*$/.test(source.slice(c.end,at)) && c.value.startsWith('#'))?.value.slice(1);
    const keyOf = (isStatic,name) => (isStatic?'static ':'') + name;
    const checked = t => Object.hasOwn(PHP_TYPES,t) ? t : fail('Unsupported member type: ' + t);
    const methods = [], fields = new Map(), properties = new Map(), calls = new Map();
    const signatures = Object.assign(Object.create(null),options.moduleFunctions), bindings = [], methodNames = new Set();
    bindings.length=Object.values(signatures).filter(f=>f.moduleIndex!==undefined).length;
    let prefix = 'muMember', ctor;
    while (source.includes(prefix)) prefix += '_';
    const unique = name => {
        if (methodNames.has(name.toLowerCase())) Fail('PHP_NAME_COLLISION',name);
        methodNames.add(name.toLowerCase());
        return name;
    };
    const infer = (node,params) => {
        if (!node) return undefined;
        if (node.type==='Identifier') return params?.find(p=>p.name===node.name)?.type;
        if (node.type==='Literal') return ({number:'double',boolean:'bool',string:'string'})[typeof node.value];
        if (node.type==='UnaryExpression') return node.operator==='!'?'bool':'double';
        if (node.type==='BinaryExpression') return ['+','-','*','/','%'].includes(node.operator)?'double':'bool';
        if (node.type==='ConditionalExpression') return infer(node.consequent,params);
        if (node.type==='CallExpression' && node.callee.object?.name==='Math') return 'double';
    };
    function literal(node,type) {
        const signed=node.type==='UnaryExpression' && ['+','-'].includes(node.operator);
        const value=signed ? node.argument : node;
        if (value.type!=='Literal' || infer(value)!==type || signed && type!=='double') fail('Expected scalar constructor default');
        if (type==='string') {
            if (!value.value.isWellFormed()) fail('Unpaired surrogate');
            return '"' + Array.from(Buffer.from(value.value),byte=>'\\x'+byte.toString(16).padStart(2,'0')).join('') + '"';
        }
        if (type==='bool') return String(value.value);
        if (!Number.isFinite(value.value)) fail('Nonfinite constructor default');
        const text=String(value.value);
        return (signed?node.operator:'') + text + (/[.eE]/.test(text)?'':'.0');
    }
    const customIterator=cls.body.body.some(m=>m.computed && m.key.object?.name==='Symbol' && m.key.property?.name==='asyncIterator');
    for (const m of cls.body.body) {
        if (m.type==='StaticBlock') continue;
        if (m.computed && m.type==='MethodDefinition' && m.kind==='method' &&
            m.key.type==='MemberExpression' && !m.key.computed && m.key.object.name==='Symbol' &&
            m.key.property.name==='asyncIterator' && !m.static) {
            methods.push({name:unique('muSymbolAsyncIterator'),fn:m.value,protocol:true,static:false});
            continue;
        }
        if (m.computed || m.key.type!=='Identifier' && !((m.type==='PropertyDefinition' || ['method','get','set'].includes(m.kind)) && m.key.type==='PrivateIdentifier')) fail('Unsupported class key');
        const name = fieldName(m.key), key = keyOf(m.static,name);
        if (m.key.type==='PrivateIdentifier') privateMembers.add(key);
        if (m.type==='PropertyDefinition') {
            if (properties.has(key)) fail('Duplicate field '+key);
            const t = types[key] ?? annotation(m.start) ?? annotation(m.key.start) ?? infer(m.value);
            fields.set(key,{type:t,static:m.static});
            properties.set(key,{});
            continue;
        }
        const fn = m.value;
        const protocol=customIterator && ['next','return','throw'].includes(name);
        if (m.type!=='MethodDefinition' || !fn.async && fn.generator) fail('Unsupported member '+key);
        let optional=false;
        const params = fn.params.map(p=>{
            const defaulted=m.kind==='constructor' && p.type==='AssignmentPattern';
            const id=defaulted?p.left:p;
            if (id.type!=='Identifier' || id.name===className || optional && !defaulted) fail('Expected simple parameters and trailing defaults');
            const type=fn.async || protocol?'key':checked(annotation(id.start) ?? types[id.name] ?? (defaulted?infer(p.right):undefined));
            optional=defaulted;
            return {name:Name(id.name),type,defaultValue:defaulted?literal(p.right,type):null};
        });
        const isCtor = m.kind==='constructor', setter=m.kind==='set';
        const result = fn.async || protocol?'key':isCtor || setter ? 'void' : annotation(fn.body.start);
        if (result!=='void') checked(result);
        // PHP shares a method namespace between the class and its instances.
        const twin = m.static && cls.body.body.some(other=>other.type==='MethodDefinition' &&
            !other.static && other.key.name===name && other.kind===m.kind);
        const hidden = privateMembers.has(key);
        const phpName = isCtor ? '__construct' : hidden ?
            (m.static?'muPrivateStaticMethod_':'muPrivateMethod_')+(m.kind==='method'?'':m.kind+'_')+name.replace(/^#/,'') : (twin?'mu_static_':'mu_')+(m.kind==='method'?'':m.kind+'_')+name;
        const method = {protocol,name:unique(phpName),private:hidden,static:m.static,ctor:isCtor,void:result==='void',params,result,fn};
        if (isCtor) { ctor=method; continue; }
        methods.push(method);
        const entry = properties.get(key) ?? {};
        if (fields.has(key) || entry.call || entry[m.kind] || m.kind==='method' && properties.has(key)) fail('Duplicate member '+key);
        if (m.kind==='method') entry.call=method;
        else entry[m.kind]=method;
        properties.set(key,entry);
    }

    // Annotated JS may introduce fields in the constructor without declarations.
    if (ctor) Walk(ctor.fn.body,node=>{
        const target=node.left;
        if (node.type!=='AssignmentExpression' || node.operator!=='=' || target.type!=='MemberExpression' ||
            target.object.type!=='ThisExpression' || target.computed) return;
        const key=fieldName(target.property);
        if (fields.has(key) && !fields.get(key).type) fields.get(key).type=infer(node.right,ctor.params);
        if (!properties.has(key) && !base?.properties.has(key)) {
            fields.set(key,{type:checked(types[key] ?? infer(node.right,ctor.params)),static:false});
            properties.set(key,{});
        }
    });
    const ownKeys=new Set(properties.keys());
    for (const [key,entry] of base?.properties ?? []) {
        if (!ownKeys.has(key)) {
            for (const fn of [entry.call,entry.get,entry.set]) {
                if (fn && methodNames.has(fn.name.toLowerCase())) Fail('PHP_NAME_COLLISION',fn.name);
            }
            properties.set(key,entry);
            if (base.fields.has(key)) fields.set(key,base.fields.get(key));
            continue;
        }
        const own=properties.get(key);
        if (privateMembers.has(key) || base.fields.has(key)!==fields.has(key) || !!entry.call!==!!own.call)
            fail('Incompatible inherited member '+key);
        if (fields.has(key) && fields.get(key).type!==base.fields.get(key).type) fail('Incompatible inherited field '+key);
        for (const kind of ['call','get','set']) {
            const a=entry[kind], b=own[kind];
            if (!!a!==!!b || a && (a.fn.async!==b.fn.async || a.fn.generator!==b.fn.generator || a.name!==b.name || a.result!==b.result || a.params.length!==b.params.length ||
                a.params.some((p,i)=>p.type!==b.params[i].type || p.defaultValue!==null && b.params[i].defaultValue===null)))
                fail('Incompatible override '+key);
        }
    }
    const declarations=[], aliases = new Map();
    const publicOnly=map=>new Map([...map].filter(([key])=>!privateMembers.has(key)));
    const descriptor={outputName,fields:publicOnly(fields),properties:publicOnly(properties),
        params:ctor?.params ?? base?.params ?? [],depth:(base?.depth??0)+1};
    if (descriptor.depth>16) fail('Excessive inheritance');
    classes.set(className,descriptor);
    for (const [key,entry] of properties) {
        const isStatic=key.startsWith('static '), receiver=isStatic?'self::':'$this->';
        const alias=prefix+aliases.size;
        aliases.set(key,alias);
        if (entry.call) {
            const fn=entry.call;
            signatures[alias]={parameters:fn.params.map(p=>p.type),result:fn.void?'key':fn.result};
            calls.set(alias,receiver+fn.name);
            continue;
        }
        const field=fields.get(key);
        const type=field?.type ?? entry.get?.result ?? entry.set.params[0].type;
        checked(type);
        if (entry.set && type!==entry.set.params[0].type) fail('Getter/setter types differ: '+key);
        const binding={};
        if (field) {
            const visibility=privateMembers.has(key)?'Private':'';
            const id=field.id ?? 'mu'+visibility+(isStatic?'Static':'')+'_'+key.replace(/^static /,'').replace(/^#/,'');
            field.id=id;
            const lhs=isStatic?'self::$'+id:'$this->'+id;
            if (ownKeys.has(key)) declarations.push('    '+(privateMembers.has(key)?'private ':'public ')+(isStatic?'static ':'')+PHP_TYPES[type]+' $'+id+';');
            binding.read='MuScalar::read('+lhs+')';
            binding.write=value=>'('+lhs+' = '+value+')';
        } else {
            // Instance hooks expose the checked accessor contract to PHP 8.4 hosts.
            // Static properties instead use the explicit mu_get_/mu_set_ methods.
            if (!isStatic && ownKeys.has(key) && !privateMembers.has(key)) {
                const hooks=[];
                if (entry.get) hooks.push('get => $this->'+entry.get.name+'();');
                if (entry.set) hooks.push('set { $this->'+entry.set.name+'($value); }');
                declarations.push('    public '+PHP_TYPES[type]+' $mu_'+key+' { '+hooks.join(' ')+' }');
            }
            if (entry.get) binding.read=receiver+entry.get.name+'()';
            if (entry.set) binding.write=value=>'MuScalar::assign('+value+', '+receiver+entry.set.name+'(...))';
        }
        signatures[alias]={moduleIndex:bindings.length,result:type,mutable:!!binding.write};
        bindings.push(binding);
    }

    const refs=ClassReferences(classes,options.classAliases,signatures,calls,bindings,prefix);
    const superCall=ctor?.fn.body.body[0]?.expression;
    if (base && ctor && superCall?.callee?.type!=='Super') fail('Derived constructor must start with super()');
    const fieldInit=prefix+'Init';
    signatures[fieldInit]={parameters:[],result:'key'};
    calls.set(fieldInit,'$this->initFields');
    const extracted=new Set();
    const rebound=new Set();
    function callbackAnnotation(fn,offset=0) {
        const types={double:'Number64',string:'String',bool:'Boolean'};
        const callback=CallbackType(fn.params.slice(offset).map(p=>types[p.type]),types[fn.result]);
        const annotation=Object.keys(CallbackAnnotations).find(k=>CallbackAnnotations[k]===callback);
        if (!annotation) fail('Unsupported bound callback signature');
        return annotation;
    }
    function methodValue(fn,bound,guarded) {
        const annotation=callbackAnnotation(fn);
        if (!bound) { extracted.add(fn); rebound.add(fn); }
        const id=prefix+'Ref'+bindings.length;
        const read=bound ? (fn.static?'self::':'$this->')+fn.name+'(...)' : 'self::'+fn.name+'_ref()';
        signatures[id]={moduleIndex:bindings.length,result:annotation,mutable:false};
        bindings.push({read:guarded?guard(read):read});
        return id;
    }
    const guard=code=>"(static::class === self::class ? "+code+" : throw new TypeError('Invalid private static receiver'))";
    function rewrite(node,isStatic,unbound=false) {
        const edits=[];
        const edit=(a,b,id)=>edits.push([a-node.start,b-node.start,id]);
        Walk(node,(n,parent)=>{
            if (n.type==='FunctionExpression' || n.type==='FunctionDeclaration') fail('Nested ordinary function');
            if (n.type==='VariableDeclarator' && n.id.name===className) fail('Shadowed class name');
            if (n.type==='CallExpression' && n.callee.type==='MemberExpression' && !n.callee.computed &&
                n.callee.property.name==='bind' && n.callee.object.type==='MemberExpression') {
                const member=n.callee.object;
                if (!member.computed && !unbound && (member.object.type==='ThisExpression' ||
                    member.object.type==='Identifier' && member.object.name===className)) {
                    const direct=member.object.type==='Identifier';
                    const fn=properties.get(keyOf(direct || isStatic,fieldName(member.property)))?.call;
                    if (!fn || !n.arguments.length) fail('Invalid bind');
                    const [receiver,...fixed]=n.arguments;
                    const same=receiver.type==='ThisExpression' && isStatic===fn.static ||
                        fn.static && receiver.type==='Identifier' && receiver.name===className;
                    const branded=!direct && isStatic && member.property.type==='PrivateIdentifier';
                    if (receiver.type==='SpreadElement') {
                        const ref=methodValue(fn,false,branded);
                        const args=n.arguments.map(a=>a.type==='SpreadElement'?'...('+rewrite(a.argument,isStatic)+')':rewrite(a,isStatic));
                        edit(n.start,n.end,ref+'.bind('+args.join(',')+')');
                        return false;
                    }
                    if (fixed.some(a=>a.type==='SpreadElement')) {
                        const ref=methodValue(fn,same,branded);
                        const args=fixed.map(a=>a.type==='SpreadElement'?'...('+rewrite(a.argument,isStatic)+')':rewrite(a,isStatic));
                        edit(n.start,n.end,ref+'.bind('+(same?'null':rewrite(receiver,isStatic))+','+args.join(',')+')');
                        return false;
                    }
                    if (fixed.length>fn.params.length) fail('Excess bind arguments');
                    if (same && !fixed.length) {
                        edit(n.start,n.end,methodValue(fn,true,branded));
                        return false;
                    }
                    const params=fn.params.slice(0,fixed.length);
                    const args=[...fixed];
                    let target=(fn.static?'self::':'$this->')+fn.name+'(...)';
                    if (!same) {
                        rebound.add(fn);
                        target='self::'+fn.name+'_bound(...)';
                        params.unshift({type:'key'});
                        args.unshift(receiver);
                    }
                    // Capture receiver and prefix arguments once, in source order.
                    const factory='(fn(...$args) => MuScalar::partial('+target+', ...$args))';
                    const id=refs.call(branded?guard(factory):factory,params,callbackAnnotation(fn,fixed.length),args);
                    edit(n.start,n.end,id+'('+args.map(arg=>rewrite(arg,isStatic)).join(',')+')');
                    return false;
                }
            }
            if (n.type==='ThisExpression' && parent?.type==='CallExpression' && parent.arguments[0]===n &&
                parent.callee.property?.name==='bind' && !isStatic) {
                const id=prefix+'This'+bindings.length;
                signatures[id]={moduleIndex:bindings.length,result:'key',mutable:false};
                bindings.push({read:unbound?'$muReceiver':'$this'});
                edit(n.start,n.end,id);
                return false;
            }
            if (n.type==='ThisExpression') fail('Bare this');
            if (n.type==='CallExpression' && n.callee.type==='Super') {
                if (!base || n!==superCall) fail('Expected a single leading super call');
                edit(n.start,n.callee.end,refs.call('parent::__construct',base.params,'key',n.arguments));
                if (instance.length) edit(n.end,n.end,';'+fieldInit+'()');
                return;
            }
            if (n.type==='MemberExpression' && n.object.type==='Super') {
                if (!base || n.computed || unbound) fail('Invalid super access');
                edit(n.start,n.end,refs.access(base,'parent::',keyOf(isStatic,n.property.name),parent,n));
                return false;
            }
            if (n.type!=='MemberExpression' || n.object.type==='Identifier' && n.object.name!==className)
                return refs.reference(n,parent,edit);

            const self=n.object.type==='ThisExpression', direct=n.object.type==='Identifier' && n.object.name===className;
            if (!self && !direct) return;
            if (n.computed || n.optional) fail('Computed class access');
            const key=keyOf(direct || isStatic,fieldName(n.property));
            if (self && unbound==='bound') {
                const entry=properties.get(key), field=fields.get(key);
                if (!entry) fail('Unknown receiver member '+key);
                const privateKey=privateMembers.has(key);
                const receiver="($muReceiver instanceof self ? $muReceiver : throw new TypeError('Invalid private receiver'))";
                const label="hex2bin('"+Buffer.from(n.property.name).toString('hex')+"')";
                if (privateKey && isStatic) {
                    const error="(throw new TypeError('Invalid private static receiver'))";
                    if (entry.call) {
                        if (parent?.type!=='CallExpression' || parent.callee!==n) fail('Nested method extraction');
                        edit(n.start,n.end,refs.call(error,entry.call.params,entry.call.result,parent.arguments));
                    } else {
                        const id=prefix+'StaticBrand'+bindings.length;
                        signatures[id]={moduleIndex:bindings.length,result:field?.type ?? entry.get?.result ?? entry.set.params[0].type,mutable:true};
                        bindings.push({read:error,write:()=>error});
                        edit(n.start,n.end,id);
                    }
                    return false;
                }
                if (entry.call) {
                    if (parent?.type!=='CallExpression' || parent.callee!==n) fail('Nested method extraction');
                    const target=privateKey ? receiver+'->'+entry.call.name : '(MuScalar::get($muReceiver, '+label+'))';
                    edit(n.start,n.end,refs.call(target,entry.call.params,entry.call.result,parent.arguments));
                } else {
                    const result=field?.type ?? entry.get?.result ?? entry.set.params[0].type;
                    const binding={};
                    if (!privateKey) {
                        binding.read="MuScalar::checked(MuScalar::get($muReceiver, "+label+"), '"+PHP_TYPES[result]+"')";
                        binding.write=v=>'MuScalar::putReceiver($muReceiver, '+label+', '+v+')';
                    } else if (field) {
                        binding.read=receiver+'->'+field.id;
                        binding.write=v=>"($muReceiver instanceof self ? ($muReceiver->"+field.id+" = "+v+") : throw new TypeError('Invalid private receiver'))";
                    } else {
                        if (entry.get) binding.read=receiver+'->'+entry.get.name+'()';
                        if (entry.set) binding.write=v=>'MuScalar::assign('+v+', '+receiver+'->'+entry.set.name+'(...))';
                    }
                    const id=prefix+'Receiver'+bindings.length;
                    signatures[id]={moduleIndex:bindings.length,result,mutable:!!binding.write};
                    bindings.push(binding);
                    edit(n.start,n.end,id);
                }
                return false;
            }
            const method=properties.get(key)?.call;
            if (method?.private && !(parent?.type==='CallExpression' && parent.callee===n)) {
                edit(n.start,n.end,methodValue(method,false,self && isStatic && n.property.type==='PrivateIdentifier'));
                return false;
            }
            // Static this uses late binding. An ECMAScript # field is branded
            // by the declaring class, even when a subclass reuses its name.
            if (self && isStatic && !privateMembers.has(key)) {
                edit(n.start,n.end,refs.access(descriptor,'static::',key,parent,n));
                return false;
            }
            if (self && isStatic && n.property.type==='PrivateIdentifier') {
                const fn=properties.get(key)?.call;
                if (fn) {
                    if (parent?.type!=='CallExpression' || parent.callee!==n) fail('Unbound private method');
                    const target="(static::class === self::class ? self::"+fn.name+"(...) : throw new TypeError('Invalid private static receiver'))";
                    edit(n.start,n.end,refs.call(target,fn.params,fn.void?'key':fn.result,parent.arguments));
                    return false;
                }
                const entry=properties.get(key), field=fields.get(key);
                if (!entry) fail('Unknown private static member');
                const id=prefix+'Private'+bindings.length;
                const lhs='self::$'+field?.id;
                const binding={};
                if (field) {
                    binding.read=guard('MuScalar::read('+lhs+')');
                    binding.write=v=>guard('('+lhs+' = '+v+')');
                } else {
                    if (entry.get) binding.read=guard('self::'+entry.get.name+'()');
                    if (entry.set) binding.write=v=>guard('MuScalar::assign('+v+', self::'+entry.set.name+'(...))');
                }
                signatures[id]={moduleIndex:bindings.length,result:field?.type ?? entry.get?.result ?? entry.set.params[0].type,mutable:!!binding.write};
                bindings.push(binding);
                edit(n.start,n.end,id);
                return false;
            }
            const alias=aliases.get(key);
            if (!alias) fail('Unknown member '+key);
            if (calls.has(alias) && !(parent?.type==='CallExpression' && parent.callee===n)) fail('Unbound class method');
            edits.push([n.start-node.start,n.end-node.start,alias]);
            return false;
        });
        let text=raw(node);
        for (const [a,b,name] of edits.sort((x,y)=>y[0]-x[0])) text=text.slice(0,a)+name+text.slice(b);
        return text;
    }
    function render(method,body) {
        const params=method.params.map(p=>'/*#'+p.type+'*/'+p.name).join(',');
        const text='function('+params+')/*#'+(method.void?'bool':method.result)+'*/{\n'+body+
            (method.void?'\nreturn true;':'')+'\n}';
        return ConvertMethodSource(method.name,text,{target:'php',variants:options.variants,
            portableFunctions:signatures,portableGlobalNames:Object.keys(signatures),
            portableClassReceiver:{fields:[],members:bindings,calls,method,graph:options.graph}});
    }
    const instance=[], statics=[];
    for (const m of cls.body.body) {
        if (m.type==='StaticBlock') statics.push('{'+m.body.map(s=>rewrite(s,true)).join('\n')+'}');
        if (m.type==='PropertyDefinition' && m.value) {
            const key=keyOf(m.static,fieldName(m.key));
            (m.static?statics:instance).push(aliases.get(key)+' = '+rewrite(m.value,m.static)+';');
        }
    }
    const lines=['class '+outputName+' extends '+(base?.outputName ?? 'MuInstance')+' {',...declarations];
    if (instance.length) lines.push(render({name:'initFields',private:true,params:[],void:true},instance.join('\n')));
    if (!ctor && base) {
        lines.push('    public function __construct(...$args) { parent::__construct(...$args);'+(instance.length?' $this->initFields();':'')+' }');
    } else if (ctor || instance.length) {
        const fn=ctor ?? {name:'__construct',params:[],ctor:true,void:true};
        if (instance.length && !base) fn.before='        $this->initFields();\n';
        lines.push(render(fn,ctor?rewrite(ctor.fn.body,false).slice(1,-1):''));
    }
    for (const method of methods) {
        if (method.fn.async || method.protocol) lines.push(EmitPhpAsync(method.fn,options.graph,signatures,classes,
            {method,name:className,base,properties,fields}));
        else lines.push(render(method,rewrite(method.fn.body,method.static).slice(1,-1)));
    }
    for (const fn of rebound) {
        const name=unique(fn.name+'_bound');
        lines.push(render({...fn,private:true,static:true,rebound:true,name},rewrite(fn.fn.body,fn.static,'bound').slice(1,-1)));
    }
    for (const fn of extracted) {
        const ref=unique(fn.name+'_ref');
        lines.push('    private static function '+ref+'(): Closure { static $value; return $value ??= MuScalar::extracted(self::'+fn.name+'_bound(...)); }');
    }
    if (statics.length) {
        lines.push('    private static bool $booted = false;');
        lines.push(render({name:'initStatic',static:true,void:true,params:[],
            before:'        if (self::$booted) return;\n        self::$booted = true;\n'},statics.join('\n')));
    }
    lines.push('}');
    if (statics.length) lines.push(outputName+'::initStatic();');
    return prelude+lines.join('\n');
}
