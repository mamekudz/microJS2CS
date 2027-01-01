import {parse} from 'acorn';
import {ConvertMethodSource, Fail, Name} from '../source.mjs';

/** Direct, bounded native class profile over an explicitly prepared ES class. */
export function EmitPortableClass(artifact, options, internal = null) {
    const source=artifact?.swiftClass?.source, metadata=artifact?.metadata;
    if(typeof source!=='string' || !metadata || artifact.plan || artifact.preparedTarget || Object.keys(metadata.getters ?? {}).length) Fail('PORTABLE_CLASS_PROFILE','A prepared class without composition or getters is required.');
    const comments=[];let program;
    try {program=parse(source,{ecmaVersion:2022,sourceType:'module',onComment:comments});}
    catch(error) {Fail('SOURCE_SYNTAX',error.message);}
    const declaration=program.body.length===1 ? (program.body[0].declaration ?? program.body[0]) : null;
    if(declaration?.type!=='ClassDeclaration' || !declaration.id || declaration.id.name!==metadata.className) Fail('PORTABLE_CLASS_PROFILE','Expected one matching class.');
    const className=Name(declaration.id.name), typeMap={...metadata.types,...options.types};
    let base=null;
    if(declaration.superClass) {
        const name=declaration.superClass.name, bases=artifact.swiftClass?.bases ?? {};
        const chain=internal?.chain ?? [className];
        if(declaration.superClass.type!=='Identifier' || typeof bases[name]!=='string' || chain.includes(name) || chain.length>=16) Fail('PORTABLE_CLASS_PROFILE','Acyclic explicit base classes are required (maximum depth 16).');
        base=EmitPortableClass({metadata:{className:name,types:typeMap},swiftClass:{source:bases[name],bases}},options,{chain:[...chain,name]});
    }
    const Before=node=>comments.findLast(c=>c.end<=node.start && /^\s*$/.test(source.slice(c.end,node.start)))?.value;
    const Scalar=type=>{if(!['double','bool'].includes(type))Fail('PORTABLE_CLASS_TYPE',String(type));return type;};
    const Params=fn=>fn.params.map(p=>{if(p.type!=='Identifier')Fail('PORTABLE_CLASS_PROFILE','Defaults and destructuring are not supported.');const annotation=Before(p);return {name:Name(p.name),type:Scalar((annotation?.startsWith('#')?annotation.slice(1):undefined) ?? typeMap[p.name])};});
    const members=declaration.body.body;
    for(const member of members) if(member.type!=='MethodDefinition' || member.static || member.computed || member.key.type!=='Identifier' || !['constructor','method'].includes(member.kind) || member.value.async || member.value.generator) Fail('PORTABLE_CLASS_PROFILE','Static, computed, inherited and accessor members are not supported.');
    const ctor=members.find(m=>m.kind==='constructor'), ctorParams=ctor?Params(ctor.value):[];
    const ctorStatements=[...(ctor?.value.body.body ?? [])];
    let superParams=[];
    if(base) {
        const call=ctorStatements.shift()?.expression;
        if(!ctor || call?.type!=='CallExpression' || call.callee.type!=='Super' || call.arguments.length!==base.ctorParams.length) Fail('PORTABLE_CLASS_PROFILE','A derived constructor must start with an explicit super call.');
        superParams=call.arguments.map((arg,i)=>{
            const index=arg.type==='Identifier'?ctorParams.findIndex(p=>p.name===arg.name):-1;
            if(index<0 || ctorParams[index].type!==base.ctorParams[i].type) Fail('PORTABLE_CLASS_PROFILE','Super arguments must be matching scalar parameters.');
            return index;
        });
    }
    const fields=base?base.fields.map(f=>({...f})):[], inheritedFieldCount=fields.length, seen=new Set(fields.map(f=>f.name));
    for(const statement of ctorStatements) {
        const expr=statement.type==='ExpressionStatement' && statement.expression;
        const left=expr?.type==='AssignmentExpression' && expr.operator==='=' && expr.left;
        if(!left || left.type!=='MemberExpression' || left.computed || left.object.type!=='ThisExpression' || left.property.type!=='Identifier' || expr.right.type!=='Identifier') Fail('PORTABLE_CLASS_PROFILE','Constructors may only assign fields from parameters.');
        const field=Name(left.property.name), param=ctorParams.findIndex(p=>p.name===expr.right.name);
        if(['__proto__','prototype','constructor'].includes(field) || seen.has(field) || param<0) Fail('PORTABLE_CLASS_PROFILE','Invalid or duplicate constructor field.');
        const type=Scalar(typeMap[field]);
        if(type!==ctorParams[param].type) Fail('PORTABLE_CLASS_TYPE','Constructor parameter and field types differ: '+field);
        seen.add(field);fields.push({name:field,type,param});
    }
    for(const field of metadata.fields ?? [])if(!seen.has(field))Fail('PORTABLE_CLASS_PROFILE','Declared fields must be initialized unconditionally: '+field);
    const methodNames=new Set(base?.methodNames ?? []), ownNames=new Set(), signatures=new Map(base?.signatures ?? []), owners=new Map();
    if(base && fields.slice(inheritedFieldCount).some(f=>methodNames.has(f.name))) Fail('PORTABLE_CLASS_PROFILE','A derived field cannot shadow an inherited method.');
    for(const member of members.filter(m=>m.kind==='method')) {
        if(ownNames.has(member.key.name) || seen.has(member.key.name)) Fail('PORTABLE_CLASS_PROFILE','Duplicate or shadowed method: '+member.key.name);
        ownNames.add(member.key.name);
        methodNames.add(member.key.name);
    }
    const target=options.target, python=target==='python', go=target==='go';
    const types=python?{double:'float',bool:'bool'}:go?{double:'float64',bool:'bool'}:{double:'Double',bool:'Boolean'};
    const fieldName=i=>(go?'MuField':'muField')+i, cls='MuClass_'+className;
    const constructors=ctorParams.map((p,i)=>go?'muArg'+i+' '+types[p.type]:'muArg'+i+': '+types[p.type]).join(', ');
    const superArgs=superParams.map(i=>'muArg'+i).join(', '), ownFields=fields.slice(inheritedFieldCount);
    const helpers=[], rendered=[], implementations=new Map(Array.from(base?.implementations ?? [],([name,impl])=>[name,{...impl,path:base.className+'.'+impl.path}]));
    for(const member of members.filter(m=>m.kind==='method')) {
        const method=Name(member.key.name), fn=member.value, params=Params(fn);
        if(comments.some(c=>c.start>=fn.start && c.end<=fn.end && /^@(CS|UCS):/.test(c.value.trim()))) Fail('PORTABLE_CLASS_PROFILE','Method metadata directives are not supported in this class profile.');
        const signatureEnd=source.lastIndexOf(')',fn.body.start);
        const annotation=comments.find(c=>c.start>signatureEnd && c.end<=fn.body.start && c.value.startsWith('#'));
        const result=Scalar(annotation?.value.slice(1));
        const signature={params:params.map(p=>p.type),result};
        const inherited=base?.signatures.get(method);
        if(inherited && (inherited.result!==result || inherited.params.length!==signature.params.length || inherited.params.some((p,i)=>p!==signature.params[i]))) Fail('PORTABLE_CLASS_PROFILE','Override signature must match the base: '+method);
        signatures.set(method,signature);
        const identifiers=new Set();
        const collect=n=>{if(n.type==='Identifier')identifiers.add(n.name);for(const v of Object.values(n))for(const c of Array.isArray(v)?v:[v])if(c?.type)collect(c);};collect(fn);
        let prefix='muFieldParam';while(fields.some((_,i)=>identifiers.has(prefix+i) || Object.hasOwn(typeMap,prefix+i)))prefix='_'+prefix;
        const replacements=[], superCalls=[];
        const Walk=(node,parent,writeTarget=false)=>{
            if(node.type==='CallExpression' && node.callee.type==='MemberExpression' && node.callee.object.type==='Super') {
                const callee=node.callee, inheritedImpl=base?.implementations.get(callee.property.name), impl=inheritedImpl?{...inheritedImpl,path:base.className+'.'+inheritedImpl.path}:null;
                if(callee.computed || callee.optional || node.optional || !base || !impl || impl.signature.result!=='double' || impl.signature.params.length>3 || impl.signature.params.some(t=>t!=='double')) Fail('PORTABLE_CLASS_PROFILE','Super calls require an existing numeric signature with at most three arguments.');
                let name=prefix+'Super'+superCalls.length;while(identifiers.has(name))name='_'+name;
                superCalls.push({name,impl});replacements.push({start:callee.start-fn.start,end:callee.end-fn.start,text:name});
                for(const arg of node.arguments)Walk(arg,node);return;
            }
            if(node.type==='ThisExpression') {
                if(parent?.type!=='MemberExpression' || parent.object!==node || parent.computed || parent.property.type!=='Identifier') Fail('PORTABLE_CLASS_PROFILE','Only direct field reads are supported.');
                return;
            }
            if(node.type==='MemberExpression' && node.object.type==='ThisExpression') {
                const index=fields.findIndex(f=>f.name===node.property.name);
                const directWrite=parent?.type==='AssignmentExpression' && parent.left===node || parent?.type==='UpdateExpression' && parent.argument===node;
                if(node.computed || index<0 || writeTarget && !directWrite || parent?.type==='UnaryExpression' && parent.operator==='delete') Fail('PORTABLE_CLASS_PROFILE','Only direct reads and scalar writes of initialized fields are supported.');
                replacements.push({start:node.start-fn.start,end:node.end-fn.start,text:prefix+index});return;
            }
            for(const [key,v] of Object.entries(node))for(const c of Array.isArray(v)?v:[v])if(c?.type)Walk(c,node,writeTarget || node.type==='AssignmentExpression' && key==='left' || node.type==='UpdateExpression' && key==='argument' || (node.type==='ForInStatement' || node.type==='ForOfStatement') && key==='left');
        };Walk(fn.body,null);
        let text=source.slice(fn.start,fn.end);
        for(const edit of replacements.sort((a,b)=>b.start-a.start))text=text.slice(0,edit.start)+edit.text+text.slice(edit.end);
        const injected=[...fields.map((f,i)=>'/*#'+f.type+'*/'+prefix+i),...superCalls.map(({name,impl})=>'/*#'+(['numfn0','numfn','numfn2','numfn3'][impl.signature.params.length])+'*/'+name)].join(',');
        text='function('+injected+(injected && fn.params.length?',':'')+text.slice(1);
        const helperName='pcls_'+className.length+'_'+className+'_'+method;
        helpers.push(ConvertMethodSource(helperName,text,{target,variants:options.variants,portableClassReceiver:{name:cls,fields:fields.map((_,i)=>fieldName(i)),cell:'MuCell_'+className}}));
        const callbacks=superCalls.map(({impl})=>{
            const args=impl.signature.params.map((_,i)=>'muSuperArg'+i), receiver=go?'self.'+impl.path.slice(0,-1):'self';
            const direct=(go?'Mu_':'mu_')+impl.helper+'('+[receiver,...args].join(', ')+')';
            return python?'(lambda '+args.join(', ')+': '+direct+')':go?'func('+args.map(a=>a+' float64').join(', ')+') float64 { return '+direct+' }':'{ '+(args.length?args.map(a=>a+': Double').join(', ')+' -> ':'')+direct+' }';
        });
        const args=params.map((p,i)=>go?'muArg'+i+' '+types[p.type]:'muArg'+i+': '+types[p.type]).join(', ');
        const directName='direct_'+helperName, directCall=(go?'Mu_':'mu_')+helperName+'('+['self',...callbacks,...params.map((_,i)=>'muArg'+i)].join(', ')+')';
        helpers.push(python?'def mu_'+directName+'(self'+(args?', '+args:'')+'):\n    return '+directCall:go?'func Mu_'+directName+'(self *'+cls+(args?', '+args:'')+') '+types[result]+' { return '+directCall+' }':'fun mu_'+directName+'(self: '+cls+(args?', '+args:'')+'): '+types[result]+' = '+directCall);
        const call=(go?'Mu_':'mu_')+directName+'('+[python||go?'self':'this',...params.map((_,i)=>'muArg'+i)].join(', ')+')';
        implementations.set(method,{helper:directName,path:'',signature});
        if(python)rendered.push('    def mu_'+method+'(self'+(args?', '+args:'')+') -> '+types[result]+':\n        return '+call);
        else if(go)rendered.push('func (self *'+cls+') Mu_'+method+'('+args+') '+types[result]+' { if self.muVirtual_'+method+' != nil { return self.muVirtual_'+method+'('+params.map((_,i)=>'muArg'+i).join(', ')+') }; return '+call+' }');
        else rendered.push('    '+(inherited?'override ':'open ')+'fun mu_'+method+'('+args+'): '+types[result]+' = '+call);
    }
    if(python) {
        const initLines=[...(base?['        super().__init__('+superArgs+')']:[]),...ownFields.map((f,i)=>'        self.'+fieldName(i+inheritedFieldCount)+' = '+(f.type==='double'?'float(muArg'+f.param+')':'muArg'+f.param))];
        const init='    def __init__(self'+(constructors?', '+constructors:'')+'):\n'+(initLines.length?initLines.join('\n'):'        pass');
        const cell='class MuCell_'+className+':\n    def __init__(self, owner, name):\n        self.owner = owner\n        self.name = name\n    def __getitem__(self, index):\n        return getattr(self.owner, self.name)\n    def __setitem__(self, index, value):\n        setattr(self.owner, self.name, value)';
        const output=(base?base.source+'\n':'')+cell+'\n\n'+helpers.join('\n\n')+'\n\nclass '+cls+(base?'('+base.className+')':'')+':\n'+[init,...rendered].join('\n\n')+'\n';
        return internal?{source:output,fields,ctorParams,methodNames,signatures,implementations,className:cls}:output;
    }
    if(go) {
        for(const [method,paths] of base?.owners ?? []) owners.set(method,paths.map(path=>base.className+'.'+path));
        for(const method of ownNames) owners.set(method,[...(owners.get(method) ?? []),'']);
        const defs=[...(base?['    *'+base.className]:[]),...ownFields.map((f,i)=>'    '+fieldName(i+inheritedFieldCount)+' '+types[f.type]),...Array.from(ownNames,method=>'    muVirtual_'+method+' func('+signatures.get(method).params.map(p=>types[p]).join(', ')+') '+types[signatures.get(method).result])].join('\n');
        const values=[...(base?[base.className+': New'+base.className+'('+superArgs+')']:[]),...ownFields.map((f,i)=>fieldName(i+inheritedFieldCount)+': muArg'+f.param)].join(', ');
        const dispatch=Array.from(ownNames).flatMap(method=>(owners.get(method) ?? []).filter(Boolean).map(path=>'self.'+path+'muVirtual_'+method+' = self.Mu_'+method+'; ')).join('');
        const output=(base?base.source+'\n':'')+helpers.join('\n\n')+'\n\ntype '+cls+' struct {\n'+defs+'\n}\nfunc New'+cls+'('+constructors+') *'+cls+' { self := &'+cls+'{'+values+'}; '+dispatch+'return self }\n'+rendered.join('\n\n')+'\n';
        return internal?{source:output,fields,ctorParams,methodNames,signatures,owners,implementations,className:cls}:output;
    }
    const declarations=ownFields.map((f,i)=>'    var '+fieldName(i+inheritedFieldCount)+': '+types[f.type]+' = muArg'+f.param).join('\n');
    const output=(base?base.source+'\n':'')+helpers.join('\n\n')+'\n\nopen class '+cls+'('+constructors+')'+(base?' : '+base.className+'('+superArgs+')':'')+' {\n'+[declarations,...rendered].filter(Boolean).join('\n\n')+'\n}\n';
    return internal?{source:output,fields,ctorParams,methodNames,signatures,implementations,className:cls}:output;
}
