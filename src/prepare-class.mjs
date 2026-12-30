import {parse} from 'acorn';
import {Fail,Name,Type} from './source.mjs';

/** Prepare one base ES class without evaluating it. The original remains runnable JS.
 * Field and constructor parameter types are explicit; method annotations stay intact.
 * This adapter is for the Rust/Wasm/Java class contract, not general ESM evaluation.
 */
export function PrepareClassArtifact(_source, {types = {}, fields = []} = {}) {
    if(typeof _source !== 'string')Fail('INVALID_CLASS_SOURCE');
    const program=parse(_source,{ecmaVersion:2022,sourceType:'module'});
    const declarations=program.body.map(n=>n.type.startsWith('Export')?n.declaration:n);
    if(declarations.length!==1||declarations[0]?.type!=='ClassDeclaration')Fail('SINGLE_CLASS_REQUIRED');
    const cls=declarations[0];
    if(!cls.id||cls.superClass)Fail('UNSUPPORTED_CLASS_INHERITANCE');
    const className=Name(cls.id.name),methods=[],names=new Set();let constructor='() {}';
    for(const member of cls.body.body){
        if(member.type!=='MethodDefinition'||member.static||member.computed||member.key.type!=='Identifier'||!['method','constructor'].includes(member.kind)||member.value.async||member.value.generator)Fail('UNSUPPORTED_CLASS_MEMBER');
        const name=Name(member.key.name);
        if(names.has(name))Fail('DUPLICATE_CLASS_MEMBER',name);names.add(name);
        // Slicing from the function node preserves inline parameter and return types.
        const body=_source.slice(member.value.start,member.value.end);
        if(member.kind==='constructor')constructor=body;
        else methods.push(className+'.prototype.'+name+'=function'+body+';');
    }
    for(const [name,type] of Object.entries(types)){Name(name);Type(type);}
    for(const field of fields){Name(field);if(!types[field])Fail('MISSING_FIELD_TYPE',field);}
    return {annotatedSource:'export default function CreateClass(){\nfunction '+className+constructor+'\n'+methods.join('\n')+'\nreturn '+className+';\n}',metadata:{className,types:{...types},fields:[...fields],signatures:{}}};
}
