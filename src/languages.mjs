/** Shared vocabulary, not a claim that every language/profile can be compiled. */
const definitions = [
    ['javascript','JavaScript',['js'],['.js','.mjs','.cjs'],'JS'],
    ['typescript','TypeScript',['ts'],['.ts','.mts','.cts'],'TS'],
    ['csharp','C#',['cs','c#'],['.cs'],'CS'],
    ['cpp','C++',['c++'],['.cpp','.hpp','.cc','.h'],'CPP'],
    ['rust','Rust',[],['.rs'],'RUST'],
    ['java','Java',[],['.java'],'JAVA'],
    ['swift','Swift',[],['.swift'],'SWIFT'],
    ['kotlin','Kotlin',['kt'],['.kt','.kts'],'KOTLIN'],
    ['php','PHP',[],['.php'],'PHP'],
    ['python','Python',['py'],['.py'],'PYTHON'],
    ['go','Go',['golang'],['.go'],'GO']
];
export const LanguageRegistry = Object.freeze(definitions.map(([id,name,aliases,extensions,tag])=>Object.freeze({id,name,aliases:Object.freeze(aliases),extensions:Object.freeze(extensions),tag})));
export function ResolveLanguage(value) {
    const key=typeof value==='string'?value.trim().toLowerCase():'';
    const language=LanguageRegistry.find(l=>l.id===key || l.aliases.includes(key));
    if(!language)throw Object.assign(new RangeError('Unknown programming language ID: '+String(value)),{code:'UNKNOWN_LANGUAGE_ID'});
    return language;
}
/** Explicit opt-in bridge to existing ANY/ALL tag syntax. Custom build tags stay opaque. */
export function LanguageVariants({language,profile,artifact,tags=[]}) {
    const entry=ResolveLanguage(language);
    const result=[entry.tag];
    if(profile!==undefined) {
        if(profile==='browser' && entry.id==='javascript')result.push('WJS');
        else if(profile==='unity' && entry.id==='csharp')result.push('UCS');
        else throw Object.assign(new RangeError('Unsupported language profile'),{code:'UNKNOWN_LANGUAGE_PROFILE'});
    }
    if(artifact!==undefined) {
        if(artifact==='webassembly' || artifact==='wasm')result.push('WASM');
        else throw Object.assign(new RangeError('Unknown artifact ID'),{code:'UNKNOWN_ARTIFACT_ID'});
    }
    if(!Array.isArray(tags) || tags.some(tag=>typeof tag!=='string' || !tag.trim() || /[,\r\n]/.test(tag)))throw new TypeError('Expected individual nonempty variant tags');
    return [...new Set([...result,...tags.map(tag=>tag.trim())])];
}
