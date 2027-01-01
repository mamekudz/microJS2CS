import {parse} from 'acorn';
import {ConvertMethodSource, Fail} from '../source.mjs';
import {AnalyzeTypeScript, LinkScalarModules} from './typescript.mjs';
import {posix} from 'node:path';

export const PortableRuntimeSources = Object.freeze({
    python: new URL('../runtime/python/mu_scalar.py', import.meta.url),
    kotlin: new URL('../runtime/kotlin/MuScalar.kt', import.meta.url),
    go: new URL('../runtime/go/mu_scalar.go', import.meta.url)
});
const targets = ['cs','cpp','rust','wasm','java','swift','python','kotlin','go'];

/** Pure API: returns source fragments; never loads or executes the input program. */
export function CompileSource(source, options = {}) {
    return CompileUnit(source, options, []);
}
function CompileUnit(source, options, dependencies) {
    if (typeof source !== 'string' || source.length > 4_000_000) Fail('INVALID_SOURCE');
    const language = options.language ?? 'javascript';
    if (!['javascript','typescript'].includes(language)) Fail('UNSUPPORTED_INPUT_LANGUAGE', language);
    const selected = options.targets ?? ['cs'];
    if (!Array.isArray(selected) || !selected.length || new Set(selected).size !== selected.length || selected.some(t => !targets.includes(t))) Fail('UNSUPPORTED_TARGET', String(selected));
    const analysis = language === 'typescript' ? AnalyzeTypeScript(source, dependencies) : {javascript: source, methods: [], declarations: []};
    let ast;
    const comments=[];
    try { ast = parse(analysis.javascript, {ecmaVersion: 2022, sourceType: 'module', onComment: comments}); }
    catch (error) { Fail('SOURCE_SYNTAX', error.message); }
    for(const comment of comments) {
        if (/^@(?:CS:|UCS:|ONLY_|NEVER_|END)/.test(comment.value) && !ast.body.some(n=>{const d=n.declaration??n;return d.type==='FunctionDeclaration' && comment.start>=d.start && comment.end<=d.end;})) Fail('COMPILER_PROFILE_FILE_DIRECTIVE','File-level directives are pending; method-level directives retain the legacy API contract.');
    }
    const methods = ast.body.flatMap(n => {
        if (n.type === 'ExportNamedDeclaration' && !n.declaration && !n.specifiers.length) return [];
        const node = n.type === 'ExportNamedDeclaration' ? n.declaration : n;
        if (node?.type !== 'FunctionDeclaration' || !node.id) Fail('COMPILER_PROFILE_DECLARATION', node?.type ?? n.type);
        const checked = analysis.methods.find(m => m.name === node.id.name);
        const text = checked
            ? analysis.javascript.slice(node.start, node.body.start) + '/*#' + checked.result.lowered + '*/' + analysis.javascript.slice(node.body.start, node.end)
            : analysis.javascript.slice(node.start, node.end);
        return [{name: node.id.name, source: text,optionalParameters:checked?.optionalParameters??[]}];
    });
    if (!methods.length) Fail('COMPILER_EMPTY_INPUT');
    const Before=node=>comments.findLast(c=>c.end<=node.start&&/^\s*$/.test(analysis.javascript.slice(c.end,node.start)))?.value;
    const portableFunctions=Object.fromEntries(ast.body.map(n=>n.declaration??n).filter(n=>n.type==='FunctionDeclaration').map(node=>{
        const checked=analysis.methods.find(m=>m.name===node.id.name);
        const parameters=checked?.parameters??node.params.map(p=>p.type==='Identifier'||p.type==='AssignmentPattern'&&p.left.type==='Identifier'?Before(p.type==='AssignmentPattern'?p.left:p)?.replace(/^#/, ''):'key');
        const result=checked?.result.lowered??comments.findLast(c=>c.start>analysis.javascript.lastIndexOf(')',node.body.start)&&c.end<=node.body.start&&c.value.startsWith('#'))?.value.slice(1);
        return [node.id.name,{parameters,result,alias:options._moduleAliases?.[node.id.name],advanced:node.params.some(p=>p.type!=='Identifier')||!!checked?.optionalParameters?.length}];
    }));
    const outputs=selected.map(target=>({target,kind:'method-fragments',methods:methods.map(method=>({name:method.name,source:ConvertMethodSource(method.name,method.source,{target,portableGlobalNames:methods.map(m=>m.name),portableOptionalParameters:method.optionalParameters,...(['python','kotlin','go'].includes(target)?{portableFunctions}:{})})}))}));
    return {schemaVersion: 1, sourceId: options.sourceId ?? 'input', language, analysis: {methods: analysis.methods, declarations: analysis.declarations}, outputs};
}

/** Compile one entry with in-memory dependencies; runtime linking is a bounded scalar profile. */
export function CompileTypeScriptProject(entry, files, options = {}) {
    if (typeof entry !== 'string' || entry !== 'source.ts' || !files || typeof files !== 'object' || Array.isArray(files)) Fail('INVALID_PROJECT');
    const entries = Object.entries(files);
    if (!Object.hasOwn(files, entry) || entries.length > 128) Fail('INVALID_PROJECT');
    for (const [name, source] of entries) {
        if (typeof source !== 'string' || source.length > 4_000_000 || !/^[A-Za-z0-9_./-]+\.ts$/.test(name) || name.startsWith('/') || name.split('/').some(part => part === '..' || part === '.' || !part) || posix.normalize(name) !== name) Fail('INVALID_PROJECT_FILE', name);
    }
    const aliases=Object.create(null);
    const bundled=LinkScalarModules(files,aliases);
    if(bundled !== null) {
        if ((options.targets ?? ['cs']).some(target=>!['python','kotlin','go'].includes(target))) Fail('MODULE_TARGET_UNSUPPORTED','Scalar module linking is available only for python, kotlin and go.');
        const result=CompileUnit(bundled, {...options, language:'typescript', sourceId:entry,_moduleAliases:aliases}, []);
        result.analysis.locationBasis='linked-source';
        return result;
    }
    return CompileUnit(files[entry], {...options, language:'typescript', sourceId:entry}, entries.filter(([name])=>name!==entry).map(([name,source])=>['/input/'+name,source]));
}

/** Independent compilation units; module linking is not yet part of this profile. */
export function CompileBatch(inputs, options = {}) {
    if (!Array.isArray(inputs)) Fail('INVALID_BATCH');
    const ids = new Set();
    return inputs.map(input => {
        if (!input || typeof input.sourceId !== 'string' || !input.sourceId || ids.has(input.sourceId)) Fail('INVALID_SOURCE_ID');
        ids.add(input.sourceId);
        return CompileSource(input.source, {...options, language: input.language ?? options.language, sourceId: input.sourceId});
    });
}
