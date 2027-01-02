import { parse } from 'acorn';
import { ConvertClass } from './class.mjs';
import { PrepareClassArtifact } from './prepare-class.mjs';
import { ResolveLanguage, ResolveTargets } from './languages.mjs';
import { Fail } from './source.mjs';

const paths = ['javascript', 'typescript'];
const languages = ['csharp', ...paths];
const extensions = { csharp: '.cs', javascript: '.mjs', typescript: '.ts' };

export class ProjectDiagnostic extends SyntaxError {
    constructor(cause, context) {
        const { sourceId, line, column, stage, target } = context;
        super(sourceId + (line ? ':' + line + ':' + column : '') +
            ' [' + stage + (target ? '/' + target : '') + '] ' + cause.message, { cause });
        Object.assign(this, context, { name: 'ProjectDiagnostic', code: cause.code ?? 'PROJECT_CONVERSION_FAILED' });
    }
}

// Declaration anchors only. Roslyn positions from frontend diagnostics take precedence.
// Never present offsets in the intermediate program as exact C# locations.
function anchors(source, language) {
    const found = new Map();
    const tokens = source.matchAll(/\/\/[^\r\n]*|\/\*[\s\S]*?\*\/|@"(?:""|[^"])*"|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|[A-Za-z_$][\w$]*|[^\s]/g);
    let prev, before, line = 1, start = 0, last = 0;
    for (const token of tokens) {
        const value = token[0];
        for (let i = last; i < token.index; i++) {
            if (source[i] === '\n' || source[i] === '\r' && source[i + 1] !== '\n') {
                line++;
                start = i + 1;
            }
        }
        last = token.index;
        if (value.startsWith('//') || value.startsWith('/*')) continue;
        if (prev && (before === 'class' || value === '(' &&
            (language === 'csharp' ? /^[a-zA-Z_\]]/.test(before ?? '') && before !== 'return' : before === 'function'))) {
            if (!found.has(prev[0])) found.set(prev[0], prev.position);
        }
        before = prev?.[0];
        prev = token;
        prev.position = { line, column: token.index - start + 1 };
    }
    return name => found.get(name);
}

function describe(code, locate) {
    const comments = [];
    const ast = parse(code, { ecmaVersion: 2022, sourceType: 'module', onComment: comments });
    // Visit signatures in source order so each comment is scanned once.
    let cursor = 0;
    const typeBefore = node => {
        while (cursor < comments.length && comments[cursor].end <= node.start) cursor++;
        const hint = comments[cursor - 1];
        if (hint?.value.startsWith('#') && !code.slice(hint.end, node.start).trim()) return hint.value.slice(1);
    };
    const signature = fn => ({
        parameters: fn.params.map(p => ({ name: p.name, type: typeBefore(p) })),
        result: typeBefore(fn.body)
    });
    return ast.body.map(statement => {
        const node = statement.type === 'ExportNamedDeclaration' ? statement.declaration : statement;
        if (!node?.id || !['ClassDeclaration','FunctionDeclaration'].includes(node.type)) Fail('INVALID_XXL2JS_DECLARATION');
        const name = node.id.name;
        const base = { name, start: node.start, end: node.end, original: locate(name) };
        if (node.type === 'FunctionDeclaration') return { ...base, kind: 'function', ...signature(node) };
        const members = node.body.body.map(m => {
            const key = (m.key.type === 'PrivateIdentifier' ? '#' : '') + m.key.name;
            return m.type === 'PropertyDefinition'
                ? { name: key, kind: 'field', type: typeBefore(m.key) }
                : { name: key, kind: m.kind, ...signature(m.value) };
        });
        return { ...base, kind: 'class', members };
    });
}

async function frontend(options) {
    if (options.frontend) return options.frontend;
    try { return (await import('gulp-mu-xxl2js')).compileSource; }
    catch (error) {
        if (error.code !== 'ERR_MODULE_NOT_FOUND' || !error.message.includes("'gulp-mu-xxl2js'")) throw error;
        Fail('XXL2JS_NOT_INSTALLED', 'npm install gulp-mu-xxl2js');
    }
}

function normalize(input, via, compile) {
    if (!languages.includes(input?.inputLanguage) || !Array.isArray(input.outputs) ||
        !Array.isArray(input.declarations)) Fail('INVALID_XXL2JS_RESULT');
    const selected = input.outputs.filter(o => o?.target === via);
    if (selected.length !== 1 || typeof selected[0].code !== 'string' || selected[0].code.length > 4_000_000)
        Fail('INVALID_XXL2JS_OUTPUT', via);
    // Let the producer validate the TS/native type pairs before stripping TS syntax.
    const normalized = compile(selected[0].code, {
        language: via, fileName: 'intermediate' + extensions[via], targets: ['javascript']
    });
    const declarations = normalized.declarations.map(({ name, type }, i) => {
        const original = input.declarations[i];
        if (!name || !type || original?.name !== name || original.type !== type)
            Fail('XXL2JS_TYPE_MISMATCH', name + ' at declaration ' + i);
        return { name, type };
    });
    if (declarations.length !== input.declarations.length) Fail('XXL2JS_TYPE_MISMATCH', 'declaration count');
    return { javascript: normalized.outputs[0].code, declarations };
}

async function convert(options, supplied) {
    const { source, targets: requested = ['cs'] } = options;
    const raw = supplied === undefined ? options.language ?? 'csharp' : supplied?.inputLanguage;
    let via = options.via ?? (supplied?.outputs?.[0]?.target ?? 'javascript');
    const context = { sourceId: options.sourceId ?? 'input', via, stage: 'input' };
    let symbols = [];
    try {
        if (supplied === null) Fail('INVALID_XXL2JS_RESULT');
        let language;
        try { language = ResolveLanguage(raw).id; }
        catch { Fail('UNSUPPORTED_INPUT_LANGUAGE', String(raw)); }
        try { via = ResolveLanguage(via).id; }
        catch { Fail('UNSUPPORTED_INPUT_LANGUAGE', String(via)); }
        context.via = via;
        if (!languages.includes(language) || !paths.includes(via)) Fail('UNSUPPORTED_INPUT_LANGUAGE', String(raw));
        const sourceId = options.sourceId ?? 'input' + extensions[language];
        context.sourceId = sourceId;
        if (typeof sourceId !== 'string' || !sourceId.trim() || (!supplied || source !== undefined) &&
            (typeof source !== 'string' || source.length > 4_000_000)) Fail('INVALID_SOURCE');
        const selected = ResolveTargets(requested);
        const compile = await frontend(options);
        context.stage = 'frontend';
        const input = supplied ?? compile(source, { language, fileName: sourceId, targets: [via] });
        context.stage = 'handoff';
        const { javascript, declarations } = normalize(input, via, compile);
        symbols = describe(javascript, anchors(source ?? '', language));
        if (!symbols.length) Fail('COMPILER_EMPTY_INPUT');
        const contract = { kind: 'mu.xxl2js', schemaVersion: 1, sourceId, language, via,
            javascript, declarations, symbols };
        const classes = symbols.filter(s => s.kind === 'class');
        const methods = symbols.filter(s => s.kind === 'function');
        const text = s => javascript.slice(s.start, s.end);
        const { CompileSource } = await import('./compiler/index.mjs');
        const outputs = selected.map(target => {
            context.stage = 'backend';
            context.target = target;
            context.symbol = undefined;
            // Keep PHP's module-level class registry and the scalar call graph intact.
            const group = target === 'php' ? symbols : methods;
            const fragments = group.length ? CompileSource(group.map(text).join('\n'),
                { sourceId, targets: [target] }).outputs[0].methods : [];
            const converted = target === 'php' ? fragments.filter(f => classes.some(c => c.name === f.name))
                : classes.map(cls => {
                    context.symbol = cls.name;
                    const options = { target, swiftInstanceTypes: classes.map(c => c.name) };
                    const artifact = PrepareClassArtifact(text(cls), { target });
                    return { name: cls.name, source: ConvertClass(artifact, options) };
                });
            return { target, methods: fragments.filter(f => methods.some(m => m.name === f.name)), classes: converted };
        });
        return { contract, outputs };
    } catch (error) {
        if (context.stage === 'frontend' && error.line && error.column) {
            Object.assign(context, { line: error.line, column: error.column, locationBasis: 'frontend' });
        } else if (context.stage === 'backend') {
            context.symbol ??= error.compilerSymbol ?? (symbols.length === 1 ? symbols[0].name : undefined);
            const location = symbols.find(s => s.name === context.symbol)?.original;
            if (location) Object.assign(context, location, { locationBasis: 'declaration' });
        }
        throw new ProjectDiagnostic(error, context);
    }
}

/** Convert a source unit in memory. No input module is imported or evaluated. */
export function ConvertProject(options = {}) { return convert(options); }

/** Consume an existing compileSource result, including a TS-only result. */
export function CompileXXL2JS(input, options = {}) { return convert(options, input ?? null); }
