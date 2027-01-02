import { ResolveTarget } from './languages.mjs';
import {parse} from 'acorn';
import {Fail,Name,Type} from './source.mjs';

/** Prepare one base ES class without evaluating it. The original remains runnable JS.
 * Field and constructor parameter types are explicit; method annotations stay intact.
 * This adapter is for the Rust/Wasm/Java class contract, not general ESM evaluation.
 */
export function PrepareClassArtifact(_source, {types = {}, fields = [], bases = {}, _chain = [], target} = {}) {
    if (target !== undefined) target = ResolveTarget(target);
    if(typeof _source !== 'string')Fail('INVALID_CLASS_SOURCE');
    const program=parse(_source,{ecmaVersion:2022,sourceType:'module'});
    const declarations=program.body.map(n=>n.type.startsWith('Export')?n.declaration:n);
    if(declarations.length!==1||declarations[0]?.type!=='ClassDeclaration')Fail('SINGLE_CLASS_REQUIRED');
    const cls=declarations[0];
    if(!cls.id)Fail('UNSUPPORTED_CLASS_INHERITANCE');
    if(target === 'php') {
        const className=Name(cls.id.name);
        return {preparedTarget:'php',annotatedSource:_source,metadata:{className,types:{...types},fields:[...fields],signatures:{},getters:{}},swiftClass:{source:_source,bases:{...bases}}};
    }
    if(target === 'swift') {
        const className=Name(cls.id.name);
        for(const [name,type] of Object.entries(types)){Name(name);Type(type);}
        if(fields.length)Fail('SWIFT_EXPLICIT_FIELDS_UNSUPPORTED');
        return {preparedTarget:'swift',annotatedSource:'export default function CreateClass(){function '+className+'(){}return '+className+';}',metadata:{className,types:{...types},fields:[],signatures:{},getters:{}},swiftClass:{source:_source,bases:{...bases}}};
    }

    if(cls.superClass){
        if(cls.superClass.type!=='Identifier'||!bases[cls.superClass.name])Fail('CLASS_BASE_SOURCE_REQUIRED');
        const parent=cls.superClass.name;if(_chain.includes(parent))Fail('CYCLIC_CLASS_INHERITANCE');
        const base=PrepareClassArtifact(bases[parent],{types,fields,bases,_chain:[..._chain,parent]});
        const baseClass=base.metadata.className;if(baseClass!==parent)Fail('CLASS_BASE_NAME_MISMATCH');
        // Compose AST-selected members. Super dispatch names the base implementation;
        // ordinary this calls remain virtual and reach derived overrides.
        const parentProgram=parse(base.annotatedSource,{ecmaVersion:2022,sourceType:'module'});
        const statements=parentProgram.body[0].declaration.body.body;
        const ctor=statements.find(n=>n.type==='FunctionDeclaration');
        const baseCtor=base.annotatedSource.slice(ctor.start,ctor.end);
        const inheritedFields=new Set(base.metadata.fields);
        const findFields=n=>{if(n.type==='AssignmentExpression'&&n.left.type==='MemberExpression'&&n.left.object.type==='ThisExpression'&&!n.left.computed)inheritedFields.add(n.left.property.name);for(const v of Object.values(n))for(const c of Array.isArray(v)?v:[v])if(c?.type)findFields(c);};findFields(ctor.body);
        const inherited=statements.filter(n=>n.type==='ExpressionStatement'&&n.expression.type==='AssignmentExpression');
        const derivedCtor=cls.body.body.find(n=>n.kind==='constructor');
        if(derivedCtor){
            const statements=derivedCtor.value.body.body;
            const superIndex=statements.findIndex(n=>n.type==='ExpressionStatement'&&n.expression.type==='CallExpression'&&n.expression.callee.type==='Super');
            if(superIndex<0)Fail('UNSUPPORTED_DERIVED_CONSTRUCTOR');
            const inspect=n=>{if(['ThisExpression','Super','ReturnStatement','ThrowStatement'].includes(n.type))Fail('UNSUPPORTED_DERIVED_CONSTRUCTOR');for(const v of Object.values(n))for(const child of Array.isArray(v)?v:[v])if(child?.type)inspect(child);};
            for(const statement of statements.slice(0,superIndex))inspect(statement);
        }
        const read=n=>_source.slice(n.start,n.end),replacements=[];let superCalls=0;
        const walk=(n,parentNode)=>{if(n.type==='CallExpression'&&n.callee.type==='Super'){superCalls++;replacements.push([n.callee.start,n.callee.end,'this.__base_'+parent+'_constructor']);}
            if(n.type==='MemberExpression'&&n.object.type==='Super'){if(n.computed||n.property.type!=='Identifier'||parentNode?.type!=='CallExpression'||parentNode.callee!==n)Fail('UNSUPPORTED_SUPER_ACCESS');replacements.push([n.start,n.end,'this.__base_'+parent+'_'+n.property.name]);}
            for(const v of Object.values(n))for(const c of Array.isArray(v)?v:[v])if(c?.type)walk(c,n);};walk(cls);if(derivedCtor&&superCalls!==1)Fail('UNSUPPORTED_DERIVED_CONSTRUCTOR');
        let derived=read(cls);for(const [a,b,text] of replacements.sort((a,b)=>b[0]-a[0]))derived=derived.slice(0,a-cls.start)+text+derived.slice(b-cls.start);
        const superStart=cls.id.end-cls.start,bodyStart=cls.body.start-cls.start;derived=derived.slice(0,superStart)+' '+derived.slice(bodyStart);
        const prepared=PrepareClassArtifact(derived,{types,fields,bases,_chain});
        let own=prepared.annotatedSource;
        const ownNames=new Set(cls.body.body.filter(n=>n.kind==='method').map(n=>n.key.name));
        const additions=[];
        additions.push(cls.id.name+'.prototype.__base_'+parent+'_constructor=function'+baseCtor.slice(baseCtor.indexOf('('))+';');
        for(const n of inherited){const e=n.expression,name=e.left.property.name,value=base.annotatedSource.slice(e.right.start,e.right.end);additions.push(cls.id.name+'.prototype.__base_'+parent+'_'+name+'='+value+';');if(!ownNames.has(name))additions.push(cls.id.name+'.prototype.'+name+'='+value+';');}
        if(!cls.body.body.some(n=>n.kind==='constructor')){
            if(ctor.params.some(p=>(p.left??p).type!=='Identifier'))Fail('UNSUPPORTED_PARAMETER');
            const signature=baseCtor.slice(baseCtor.indexOf('('),baseCtor.indexOf('{'));
            own=own.replace('function '+cls.id.name+'() {}','function '+cls.id.name+signature+'{this.__base_'+parent+'_constructor('+ctor.params.map(p=>(p.left??p).name).join(',')+');}');
        }
        const ownFactory=parse(own,{ecmaVersion:2022,sourceType:'module'}).body[0].declaration;const finish=ownFactory.body.body.findLast(n=>n.type==='ReturnStatement');own=own.slice(0,finish.start)+additions.join('\n')+'\n'+own.slice(finish.start);
        return {...prepared,swiftClass:{source:_source,bases:{...bases}},annotatedSource:own,metadata:{...prepared.metadata,baseClasses:[parent,...(base.metadata.baseClasses??[])],fields:[...new Set([...inheritedFields,...prepared.metadata.fields])],getters:{...base.metadata.getters,...prepared.metadata.getters}}};
    }
    const className=Name(cls.id.name),methods=[],getters={},names=new Set();let constructor='() {}';
    for(const member of cls.body.body){
        if(member.type!=='MethodDefinition'||member.static||member.computed||member.key.type!=='Identifier'||!['method','constructor','get'].includes(member.kind)||member.value.async||member.value.generator)Fail('UNSUPPORTED_CLASS_MEMBER');
        const name=Name(member.key.name);if(name.startsWith('__base_')||name.startsWith('__get_'))Fail('RESERVED_PREPARED_MEMBER',name);
        if(names.has(name))Fail('DUPLICATE_CLASS_MEMBER',name);names.add(name);
        // Slicing from the function node preserves inline parameter and return types.
        const body=_source.slice(member.value.start,member.value.end);
        if(member.kind==='constructor')constructor=body;
        else if(member.kind==='get'){if(member.value.params.length)Fail('UNSUPPORTED_CLASS_MEMBER');getters[name]='__get_'+name;const open=body.indexOf('{'),typed=/\/\*#[^*]+\*\//.test(body.slice(body.lastIndexOf(')',open),open));methods.push(className+'.prototype.__get_'+name+'=function'+(typed?body:body.slice(0,open)+'/*#value*/'+body.slice(open))+';');}
        else methods.push(className+'.prototype.'+name+'=function'+body+';');
    }
    for(const [name,type] of Object.entries(types)){Name(name);Type(type);}
    for(const field of fields){Name(field);if(!types[field])Fail('MISSING_FIELD_TYPE',field);}
    return {annotatedSource:'export default function CreateClass(){\nfunction '+className+constructor+'\n'+methods.join('\n')+'\nreturn '+className+';\n}',metadata:{className,types:{...types},fields:[...fields],signatures:{},getters},swiftClass:{source:_source,bases:{...bases}}};
}
