import {parse} from 'acorn';
import {ConvertMethodSource, Fail} from '../source.mjs';
import {AnalyzeTypeScript} from './typescript.mjs';

export const PortableRuntimeSources = Object.freeze({
    python: new URL('../runtime/python/mu_scalar.py', import.meta.url),
    kotlin: new URL('../runtime/kotlin/MuScalar.kt', import.meta.url),
    go: new URL('../runtime/go/mu_scalar.go', import.meta.url)
});
const targets = ['cs','cpp','rust','wasm','java','swift','python','kotlin','go'];

/** Pure API: returns source fragments; never loads or executes the input program. */
export function CompileSource(source, options = {}) {
    if (typeof source !== 'string' || source.length > 4_000_000) Fail('INVALID_SOURCE');
    const language = options.language ?? 'javascript';
    if (!['javascript','typescript'].includes(language)) Fail('UNSUPPORTED_INPUT_LANGUAGE', language);
    const selected = options.targets ?? ['cs'];
    if (!Array.isArray(selected) || !selected.length || new Set(selected).size !== selected.length || selected.some(t => !targets.includes(t))) Fail('UNSUPPORTED_TARGET', String(selected));
    const analysis = language === 'typescript' ? AnalyzeTypeScript(source) : {javascript: source, methods: [], declarations: []};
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
        return [{name: node.id.name, source: text}];
    });
    if (!methods.length) Fail('COMPILER_EMPTY_INPUT');
    const outputs = selected.map(target => ({target, kind: 'method-fragments', methods: methods.map(method => ({name: method.name, source: ConvertMethodSource(method.name, method.source, {target})}))}));
    return {schemaVersion: 1, sourceId: options.sourceId ?? 'input', language, analysis: {methods: analysis.methods, declarations: analysis.declarations}, outputs};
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
