import { errorConstructors } from './swift.mjs';
import { parse } from 'acorn';
/** Prepared instance classes use Swift factories and explicit dynamic receivers. */
export function EmitSwiftClass({className, constructor, fields, methods, types, context, read, convert, fail}) {
    if (context.preparedBases.length || context.staticMembers.length || Object.keys(context.preparedGetters).length) fail('SWIFT_CLASS_SHAPE_UNSUPPORTED');
    const output = [], members = [];
    const quote = value => 'MuScalar.text([' + Array.from(value, c => c.charCodeAt(0)).join(',') + '])';
    for (const [field, value] of fields) if (value.static || value.value !== null || value.declaration) fail('SWIFT_CLASS_FIELD_UNSUPPORTED', field);
    for (const [name, method] of methods) {
        const helper = '__mu_' + className + '_' + name;
        output.push(convert(helper, method.source, {...context, swiftInternal: true, swiftReceiver: true}));
        members.push('(' + quote(name) + ', MuScalar.function([]) { _, receiver, args in ' + helper + '(receiver,args) })');
    }
    const ctor = '__mu_' + className + '_constructor';
    const source = 'function' + read(constructor).slice(read(constructor).indexOf('('));
    output.push(convert(ctor, source, {...context, swiftInternal: true, swiftReceiver: true}));
    output.push('public enum Mu_' + className + ' {\nnonisolated(unsafe) private static let methods: [(MuScalar,MuScalar)] = [' + members.join(',') + ']\npublic static func New(_ args: [MuScalar] = []) -> MuScalar {\nlet object = MuScalar.instance(' + JSON.stringify(className) + ', methods, [' + ([...fields.keys()].filter(k => types[k]).map(k => JSON.stringify(k) + ':' + JSON.stringify(types[k])).join(',') || ':') + '])\n_ = ' + ctor + '(object,args)\nreturn object\n}\n}');
    return output.join('\n') + '\n';
}


/** Preserve lexical super and separate constructor/prototype property chains. */
export function EmitPreparedSwiftClass(artifact, options, convert, fail) {
    const {source,bases={}}=artifact.swiftClass;
    const parseClass=text=>{
        const body=parse(text,{ecmaVersion:2022,sourceType:'module'}).body;
        const node=body.length===1?(body[0].type.startsWith('Export')?body[0].declaration:body[0]):null;
        if(node?.type!=='ClassDeclaration'||!node.id)fail('SINGLE_CLASS_REQUIRED');return node;
    };
    const cls=parseClass(source),name=cls.id.name,chain=[name];
    if(name!==artifact.metadata?.className)fail('INVALID_CLASS_ARTIFACT');
    let ancestor=cls, errorBase;
    while(ancestor.superClass){
        if(ancestor.superClass.type!=='Identifier')fail('SWIFT_CLASS_BASE_REQUIRED');
        const parent=ancestor.superClass.name;if(chain.includes(parent))fail('CYCLIC_CLASS_INHERITANCE');
        if (errorConstructors.has(parent) && typeof bases[parent] !== 'string') {
            errorBase = parent;
            break;
        }
        if(typeof bases[parent]!=='string')fail('CLASS_BASE_SOURCE_REQUIRED');
        ancestor=parseClass(bases[parent]);if(ancestor.id.name!==parent)fail('CLASS_BASE_NAME_MISMATCH');chain.push(parent);
    }
    const nativeParent = errorBase && chain.length === 1;
    const parent=nativeParent ? name + '_IntrinsicBase' : chain[1],types={...artifact.metadata.types,...options.types};
    const context={...options,target:'swift',className:name,types,swiftInternal:true,swiftReceiver:true,swiftBase:parent,swiftInstanceTypes:[...new Set([...chain,...Object.keys(bases),...(options.swiftInstanceTypes??[])])]};
    const text=value=>'MuScalar.text(['+Array.from({length:value.length},(_,i)=>value.charCodeAt(i)).join(',')+'])';
    const typeMap='['+(Object.entries(types).map(([k,v])=>JSON.stringify(k)+':'+JSON.stringify(v)).join(',')||':')+']';
    const privateNames = Object.fromEntries(cls.body.body.filter(m=>m.key?.type==='PrivateIdentifier').map(m=>['__mu_private_'+m.key.name,name+':'+m.key.name]));
    context.swiftPrivateNames=privateNames;
    const walkAll=(n,visit)=>{if(!n||typeof n!=='object')return;visit(n);for(const v of Object.values(n))for(const c of Array.isArray(v)?v:[v])if(c?.type)walkAll(c,visit);};
    const privateNodes=[];
    walkAll(cls,n=>{if(n.type==='PrivateIdentifier')privateNodes.push(n);if(n.type==='Identifier'&&n.name.startsWith('__mu_private_'))fail('RESERVED_PREPARED_MEMBER');});
    const read=(start,end)=>{
        let value=source.slice(start,end);
        for(const n of privateNodes.filter(n=>n.start>=start&&n.end<=end).sort((a,b)=>b.start-a.start))value=value.slice(0,n.start-start)+'__mu_private_'+n.name+value.slice(n.end-start);
        return value;
    };
    const output=[],functionStorage=[],instanceMembers=[],staticMembers=[],privateInstance=[],privateStatic=[],initializers=[],instanceFields=[],keys=[],seen=new Map();let constructor;
    let serial=0;
    for(const member of cls.body.body){
        const index=serial++;
        if(member.type==='StaticBlock'){
            const helper='__mu_'+name+'_static_block_'+index;
            output.push(convert(helper,'function()'+read(member.start+6,member.end),{...context,swiftStaticMember:true,swiftStaticInitialization:true}));
            initializers.push('_ = '+helper+'(mu_this,[])');continue;
        }
        if(member.value?.async||member.value?.generator)fail('SWIFT_CLASS_MEMBER_UNSUPPORTED');
        const isPrivate=member.key.type==='PrivateIdentifier';
        let property;
        if(member.computed){
            walkAll(member.key,n=>{if(n.type==='ThisExpression'||n.type==='Super'||n.type==='PrivateIdentifier'||n.type==='Identifier'&&n.name===name)fail('SWIFT_COMPUTED_KEY_SCOPE');});
            const helper='__mu_'+name+'_key_'+index;
            output.push(convert(helper,'function()/*#value*/{return '+read(member.key.start,member.key.end)+';}',{...context,swiftReceiver:false,swiftPrivateNames:{}}));
            property='Keys['+keys.length+']';keys.push(helper+'(.undefined,[]).propertyKey()');
        }else{
            const key=member.key.name??String(member.key.value);
            property=text(isPrivate?name+':'+key:key);
            const scope=(member.static?'static:':'instance:')+(isPrivate?'private:':'')+key,prior=seen.get(scope);
            if(prior&&!((prior==='get'&&member.kind==='set')||(prior==='set'&&member.kind==='get')))fail('DUPLICATE_CLASS_MEMBER',key);
            seen.set(scope,prior?'accessor':member.kind??'field');
        }
        if(member.type==='PropertyDefinition'){
            let value='MuScalar.undefined';
            if(member.value){
                const helper='__mu_'+name+'_field_'+index;
                output.push(convert(helper,'function()/*#value*/{return '+read(member.value.start,member.value.end)+';}',{...context,swiftStaticMember:member.static,swiftStaticInitialization:member.static}));
                value=helper+'(mu_this,[])';
            }
            (member.static?initializers:instanceFields).push('_ = mu_this.'+(isPrivate?'privateDefine':'defineField')+'('+property+','+value+')');continue;
        }
        if(member.type!=='MethodDefinition'||!['method','constructor','get','set'].includes(member.kind))fail('SWIFT_CLASS_MEMBER_UNSUPPORTED');
        if(member.kind==='constructor'){constructor=member;continue;}
        let body=read(member.value.start,member.value.end);
        if(member.kind==='get'){
            const open=body.indexOf('{');if(!/\/\*#[^*]+\*\//.test(body.slice(body.lastIndexOf(')',open),open)))body=body.slice(0,open)+'/*#value*/'+body.slice(open);
        }
        const helper='__mu_'+name+'_member_'+index;
        output.push(convert(helper,'function'+body,{...context,swiftStaticMember:member.static}));
        const binding='Member_'+index;
        functionStorage.push('nonisolated(unsafe) private static let '+binding+' = MuScalar.function([]) { _, receiver, args in '+helper+'(receiver,args) }');
        const instruction='_ = mu_this.'+(isPrivate?'privateMember':'defineClassMember')+'('+property+','+binding+','+JSON.stringify(member.kind)+')';
        (isPrivate?(member.static?privateStatic:privateInstance):(member.static?staticMembers:instanceMembers)).push(instruction);
    }
    const ctor='__mu_'+name+'_constructor';
    if(constructor){
        const nodes=constructor.value.body.body;
        const walk=(n,visit)=>{if(!n||typeof n!=='object')return;if(['FunctionExpression','ArrowFunctionExpression','FunctionDeclaration'].includes(n.type))return;visit(n);for(const v of Object.values(n))for(const c of Array.isArray(v)?v:[v])if(c?.type)walk(c,visit);};
        let supers=0;walk(constructor.value.body,n=>{if(n.type==='ReturnStatement'&&n.argument)fail('SWIFT_CONSTRUCTOR_RETURN');if(n.type==='CallExpression'&&n.callee.type==='Super')supers++;});
        if(parent){
            const index=nodes.findIndex(n=>n.type==='ExpressionStatement'&&n.expression.type==='CallExpression'&&n.expression.callee.type==='Super');
            if(index<0||supers!==1)fail('UNSUPPORTED_DERIVED_CONSTRUCTOR');
            for(const n of nodes.slice(0,index))walk(n,c=>{if(['ThisExpression','Super','ReturnStatement'].includes(c.type))fail('UNSUPPORTED_DERIVED_CONSTRUCTOR');});
        }
        let ctorBody=source.slice(constructor.value.start,constructor.value.end);
        const replacements=[];walk(constructor.value.body,n=>{if(n.type==='Identifier'&&n.name==='__mu_swift_super_init')fail('RESERVED_PREPARED_MEMBER');if(n.type==='CallExpression'&&n.callee.type==='Super')replacements.push(n.callee);});
        for(const node of [...replacements,...privateNodes.filter(n=>n.start>=constructor.value.start&&n.end<=constructor.value.end)].sort((a,b)=>b.start-a.start))ctorBody=ctorBody.slice(0,node.start-constructor.value.start)+(node.type==='PrivateIdentifier'?'__mu_private_'+node.name:'__mu_swift_super_init')+ctorBody.slice(node.end-constructor.value.start);
        output.push(convert(ctor,'function'+ctorBody,{...context,swiftConstructor:true}));
    }
    const base=parent?'Mu_'+parent:null;
    if (nativeParent) output.push(`private enum ${base} {
    static var Statics: MuScalar { MuScalar.intrinsic("${errorBase}") }
    static var Prototype: MuScalar { MuScalar.intrinsic("${errorBase}.prototype") }
    static func Initialize(_ object: MuScalar, _ args: [MuScalar]) -> MuScalar {
        object.initializeError("${errorBase}",args)
    }
}
`);
    staticMembers.unshift('mu_this.linkClassPrototype(Prototype)');
    output.push('public enum Mu_'+name+' {\n'+functionStorage.join('\n')+'\n'+
        'nonisolated(unsafe) private static let Keys: [MuScalar] = ['+keys.join(',')+']\n'+
        'nonisolated(unsafe) public static let Prototype: MuScalar = {\nlet mu_this = MuScalar.classStorage('+JSON.stringify(name)+','+(base?base+'.Prototype':'nil')+',[],[],'+typeMap+')\n'+instanceMembers.join('\n')+'\nreturn mu_this\n}()\n'+
        'nonisolated(unsafe) private static var cachedStatics: MuScalar?\nnonisolated(unsafe) private static var initializationError: MuJSException?\n'+
        'public static var Statics: MuScalar {\nif let error = initializationError { MuJS.restore(error); return .undefined }\ndefer { if MuJS.hasException { initializationError = MuJS.currentException; cachedStatics = nil } }\nif let value = cachedStatics { return value }\n'+(base?'_ = '+base+'.Statics\n':'')+'_ = Keys\n'+
        'let mu_this = MuScalar.classStorage('+JSON.stringify(name)+','+(base?base+'.Statics':'nil')+',[],[],'+typeMap+',constructor:true)\ncachedStatics = mu_this\n'+staticMembers.join('\n')+'\n'+privateStatic.join('\n')+'\n'+initializers.join('\n')+'\nreturn mu_this\n}\n'+
        'public static func Fields(_ mu_this: MuScalar) {\n'+privateInstance.join('\n')+'\n'+instanceFields.join('\n')+'\n}\n'+
        'public static func Initialize(_ object: MuScalar, _ args: [MuScalar]) -> MuScalar {\n'+(!base?'Fields(object)\n':'')+(constructor?'_ = '+ctor+'(object,args)':base?'_ = '+base+'.Initialize(object,args)\nFields(object)':'')+'\nreturn MuScalar.undefined\n}\n'+
        'public static func New(_ args: [MuScalar] = []) -> MuScalar {\n_ = Statics\nlet object = MuScalar.derivedInstance('+JSON.stringify(chain)+',Prototype,'+typeMap+')\n_ = Initialize(object,args)\nreturn object\n}\n}\n');
    return output.join('\n');
}
