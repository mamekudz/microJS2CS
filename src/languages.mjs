/** Shared vocabulary, not a claim that every language/profile can be compiled. */
const definitions = [
    ['javascript','JavaScript',['js','mjs','cjs','ecmascript'],['.js','.mjs','.cjs'],'JS'],
    ['typescript','TypeScript',['ts','mts','cts'],['.ts','.mts','.cts'],'TS'],
    ['csharp','C#',['cs','c#','c-sharp'],['.cs'],'CS'],
    ['cpp','C++',['c++','cxx','cc','cplusplus'],['.cpp','.cxx','.hpp','.cc','.h'],'CPP'],
    ['rust','Rust',['rs','rustlang'],['.rs'],'RUST'],
    ['java','Java',[],['.java'],'JAVA'],
    ['swift','Swift',['swiftlang'],['.swift'],'SWIFT'],
    ['kotlin','Kotlin',['kt','kts'],['.kt','.kts'],'KOTLIN'],
    ['php','PHP',['php8'],['.php'],'PHP'],
    ['python','Python',['py','py3','python3'],['.py'],'PYTHON'],
    ['go','Go',['golang'],['.go'],'GO']
];
export const LanguageRegistry = Object.freeze(definitions.map(([id,name,aliases,extensions,tag])=>Object.freeze({id,name,aliases:Object.freeze(aliases),extensions:Object.freeze(extensions),tag})));
export function ResolveLanguage(value) {
    const key=typeof value==='string'?value.trim().toLowerCase():'';
    const language=LanguageRegistry.find(l=>l.id===key || l.aliases.includes(key) || (key !== '.h' && l.extensions.includes(key)));
    if(!language)throw Object.assign(new RangeError('Unknown programming language ID: '+String(value)),{code:'UNKNOWN_LANGUAGE_ID'});
    return language;
}
// WebAssembly is an output artifact, never a source language or a synonym for Rust.
const isWasm = value => typeof value === 'string' && ['wasm','webassembly','.wasm'].includes(value.trim().toLowerCase());
export function ResolveTarget(value) {
    if (isWasm(value)) return 'wasm';
    let id;
    try { id = ResolveLanguage(value).id; }
    catch (error) { if (error.code !== 'UNKNOWN_LANGUAGE_ID') throw error; }
    if (!id || id === 'javascript' || id === 'typescript')
        throw Object.assign(new RangeError('Unsupported target: ' + String(value)), {code:'UNSUPPORTED_TARGET'});
    return id === 'csharp' ? 'cs' : id;
}
export function ResolveTargets(values) {
    if (Array.isArray(values) && values.length) {
        const ids = Array.from(values, ResolveTarget);
        if (new Set(ids).size === ids.length) return ids;
    }
    throw Object.assign(new RangeError('Expected unique targets: ' + String(values)), {code:'UNSUPPORTED_TARGET'});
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
        if(isWasm(artifact))result.push('WASM');
        else throw Object.assign(new RangeError('Unknown artifact ID'),{code:'UNKNOWN_ARTIFACT_ID'});
    }
    if(!Array.isArray(tags) || tags.some(tag=>typeof tag!=='string' || !tag.trim() || /[,\r\n]/.test(tag)))throw new TypeError('Expected individual nonempty variant tags');
    return [...new Set([...result,...tags.map(tag=>tag.trim())])];
}

// Published through /languages. Frontends can opt into this contract without
// depending on a compiler implementation or adding a circular package dependency.
export const FrontendLanguages = Object.freeze({
    schemaVersion: 1,
    languages: Object.freeze(LanguageRegistry.filter(l => ['javascript','typescript','csharp'].includes(l.id)))
});
export function ResolveFrontendLanguage(value) {
    const entry = ResolveLanguage(value);
    if (!FrontendLanguages.languages.includes(entry))
        throw Object.assign(new RangeError('Unsupported input language: '+value),{code:'UNSUPPORTED_INPUT_LANGUAGE'});
    return entry.id;
}
