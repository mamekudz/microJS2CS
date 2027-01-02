import { parse } from 'acorn';
import { ConvertClass } from './class.mjs';
import { PrepareClassArtifact } from './prepare-class.mjs';
import { filesOf, linkScripts, orderClasses, position } from './project-files.mjs';
import { DescribeDeclaration } from './native-types.mjs';
import { ResolveFrontendLanguage, FrontendLanguages, ResolveTargets } from './languages.mjs';
import { Fail } from './source.mjs';

const paths = ['javascript', 'typescript'];
const languages = ['csharp', ...paths];
const extensions = { csharp: '.cs', javascript: '.mjs', typescript: '.ts' };

export class ProjectDiagnostic extends SyntaxError {
    toJSON() { return {...this,message:this.message}; }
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
        const refs = new Set();
        function visit(n) {
            if ((n.type==='NewExpression' || n.type==='CallExpression') && n.callee.type==='Identifier')
                refs.add(n.callee.name);
            for (const child of Object.values(n)) {
                if (Array.isArray(child)) { for (const item of child) if (item?.type) visit(item); }
                else if (child?.type) visit(child);
            }
        }
        visit(node);
        const base = { references:[...refs], name, start: node.start, end: node.end, original: locate(name) };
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
        return DescribeDeclaration(original,input.project?.enums);
    });
    if (declarations.length !== input.declarations.length) Fail('XXL2JS_TYPE_MISMATCH', 'declaration count');
    return { javascript: normalized.outputs[0].code, declarations };
}

async function prepare(options, supplied, context) {
    const raw = supplied === undefined ? options.language ?? 'csharp' : supplied?.inputLanguage;
    let via = options.via ?? (supplied?.outputs?.[0]?.target ?? 'javascript');
    if (supplied === null) Fail('INVALID_XXL2JS_RESULT');
    let language;
    try { language = ResolveFrontendLanguage(raw); }
    catch { Fail('UNSUPPORTED_INPUT_LANGUAGE', String(raw)); }
    try { via = ResolveFrontendLanguage(via); }
    catch { Fail('UNSUPPORTED_INPUT_LANGUAGE', String(via)); }
    if (!paths.includes(via)) Fail('UNSUPPORTED_INPUT_LANGUAGE', via);
    context.via = via;
    const sourceId = options.sourceId ?? (options.files ? 'project' : 'input') + extensions[language];
    context.sourceId = sourceId;
    if (typeof sourceId !== 'string' || !sourceId.trim() || options.source !== undefined &&
        (typeof options.source !== 'string' || options.source.length > 4000000)) Fail('INVALID_SOURCE');
    const files = filesOf(options,language,sourceId);
    if (!supplied && !Object.keys(files).length) Fail('INVALID_SOURCE');
    const compile = await frontend(options);
    const symbols = [], declarations = [], names = new Set();
    let javascript = '';
    function append(input, id, owners) {
        context.stage = 'handoff';
        context.sourceId = id;
        if (input?.inputLanguage !== language) Fail('INVALID_XXL2JS_RESULT');
        const normalized = normalize(input,via,compile);
        const code = normalized.javascript;
        const unit = describe(code,anchors(files[id] ?? '',language));
        const meta = input.project;
        if (meta && (meta.schemaVersion !== 1 || !Array.isArray(meta.symbols) ||
            meta.symbols.length !== unit.length || meta.symbols.some(s=>!s?.name) || new Set(meta.symbols.map(s=>s.name)).size !== unit.length))
            Fail('INVALID_PROJECT_METADATA');
        for (const symbol of unit) {
            const info = meta?.symbols.find(s=>s.name===symbol.name);
            if (meta && (!info?.location || typeof info.id !== 'string' || !info.id ||
                (info.mappings !== undefined && !Array.isArray(info.mappings)))) Fail('INVALID_PROJECT_METADATA',symbol.name);
            const location = info?.location ?? owners?.get(symbol.name);
            if (location) symbol.original = position(files,location);
            symbol.sourceId = symbol.original?.sourceId ?? id;
            symbol.id = info?.id ?? symbol.sourceId+'#'+symbol.name;
            if (typeof symbol.id !== 'string' || !symbol.id || symbols.some(s=>s.id===symbol.id) || names.has(symbol.name))
                Fail('DUPLICATE_PROJECT_SYMBOL',symbol.name);
            names.add(symbol.name);
            symbol.mappings = (info?.mappings ?? []).map(m=>{
                if (!Number.isSafeInteger(m.offset) || m.offset < 0 || m.offset >= symbol.end-symbol.start)
                    Fail('INVALID_PROJECT_LOCATION',symbol.name);
                return {offset:m.offset,...position(files,m)};
            });
            if (new Set(symbol.mappings.map(m=>m.offset)).size !== symbol.mappings.length)
                Fail('INVALID_PROJECT_LOCATION',symbol.name);
            symbol.start += javascript.length;
            symbol.end += javascript.length;
            symbols.push(symbol);
        }
        javascript += code+'\n';
        if (javascript.length > 4000000) Fail('INVALID_SOURCE');
        declarations.push(...normalized.declarations);
    }
    context.stage = 'frontend';
    if (supplied) append(supplied,sourceId);
    else if (options.files && options.projectFrontend) {
        append(await options.projectFrontend({files:{...files},language,targets:[via],registry:FrontendLanguages}),sourceId);
    } else if (options.files && language !== 'csharp') {
        context.stage = 'link';
        const linked = await linkScripts(files,language,context);
        context.stage = 'frontend';
        context.sourceId = sourceId;
        let input;
        try { input = compile(linked.code,{language,fileName:sourceId,targets:[via]}); }
        catch (error) {
            const part = linked.parts.findLast(p=>p.line<=error.line);
            if (part) Object.assign(context,{sourceId:part.name,line:error.line-part.line+1,column:error.column,locationBasis:'frontend'});
            throw error;
        }
        append(input,sourceId,linked.owners);
        const parts = new Map(linked.parts.map(p=>[p.name,p]));
        for (const s of symbols) {
            const part = parts.get(s.sourceId);
            for (const name of s.references) {
                const owner = linked.owners.get(name);
                if (owner && owner.sourceId !== s.sourceId && !part?.imports.some(i=>i.name===name)) {
                    Object.assign(context,{stage:'link',sourceId:s.sourceId,symbol:s.name});
                    Fail('PROJECT_IMPORT_REQUIRED',name);
                }
            }
        }
    } else {
        for (const [fileName,source] of Object.entries(files)) {
            Object.assign(context,{stage:'frontend',sourceId:fileName});
            append(compile(source,{language,fileName,targets:[via]}),fileName);
        }
    }
    if (!symbols.length) Fail('COMPILER_EMPTY_INPUT');
    const ids = new Map(symbols.map(s=>[s.name,s.id]));
    for (const symbol of symbols) {
        symbol.references = symbol.references.filter(name=>ids.has(name));
        symbol.dependencies = symbol.references.map(name=>ids.get(name));
    }
    return { kind:'mu.xxl2js',schemaVersion:1,sourceId,language,via,javascript,declarations,symbols };
}

function diagnostic(error, context, symbols = []) {
    if (context.stage === 'frontend' && error.line && error.column && !context.line) {
        Object.assign(context,{sourceId:error.fileName ?? context.sourceId,line:error.line,column:error.column,locationBasis:'frontend'});
    }
    context.symbol ??= error.compilerSymbol ?? (symbols.length===1 ? symbols[0].name : undefined);
    const symbol = symbols.find(s=>s.name===context.symbol);
    if (symbol) {
        context.sourceId = symbol.sourceId;
        const precise = symbol.mappings.find(m=>m.offset===error.methodOffset);
        const position = precise ?? symbol.original;
        if (position) Object.assign(context,position,{locationBasis:precise?'expression':'declaration'});
    }
    return new ProjectDiagnostic(error,context);
}

async function emit(contract, target) {
    const {sourceId, via, javascript, symbols} = contract;
    const context = {sourceId,via,stage:'backend',target};
    try {
        const {CompileSource} = await import('./compiler/index.mjs');
        const classes = orderClasses(symbols.filter(s=>s.kind==='class'));
        const functions = symbols.filter(s=>s.kind==='function');
        const methods = target === 'cpp' ? orderClasses(functions) : functions;
        const text = s=>javascript.slice(s.start,s.end);
        const group = target==='php' ? [...classes,...methods] : methods;
        const fragments = group.length ? CompileSource(group.map(text).join('\n'),
            {sourceId,targets:[target]}).outputs[0].methods : [];
        const converted = target==='php' ? fragments.filter(f=>classes.some(c=>c.name===f.name))
            : classes.map(cls=>{
                context.symbol = cls.name;
                const options = {target,swiftInstanceTypes:classes.map(c=>c.name)};
                const artifact = PrepareClassArtifact(text(cls),{target});
                return {name:cls.name,source:ConvertClass(artifact,options)};
            });
        return {target,methods:fragments.filter(f=>methods.some(m=>m.name===f.name)),classes:converted};
    } catch (error) { throw diagnostic(error,context,symbols); }
}

async function convert(options, supplied, analyze = false) {
    const context = {stage:'input', sourceId:options.sourceId ?? 'input',via:options.via ?? 'javascript'};
    let selected, contract;
    try {
        selected = ResolveTargets(options.targets ?? ['cs']);
        contract = await prepare(options,supplied,context);
    } catch (error) {
        const failure = diagnostic(error,context);
        if (!analyze || !selected) throw failure;
        return {compatible:false,targets:selected.map(target=>({target,compatible:false,diagnostics:[failure]}))};
    }
    const outputs = [], reports = [];
    for (const target of selected) {
        try {
            const output = await emit(contract,target);
            if (!analyze) outputs.push(output);
            else reports.push({target,compatible:true,diagnostics:[]});
        } catch (error) {
            if (!analyze) throw error;
            reports.push({target,compatible:false,diagnostics:[error]});
        }
    }
    return analyze ? {contract,compatible:reports.every(t=>t.compatible),targets:reports} : {contract,outputs};
}

/** Run the actual generators in memory. This does not invoke target toolchains. */
export function AnalyzeProject(options = {}) { return convert(options,undefined,true); }

/** Convert a source unit in memory. No input module is imported or evaluated. */
export function ConvertProject(options = {}) { return convert(options); }

/** Consume an existing compileSource result, including a TS-only result. */
export function CompileXXL2JS(input, options = {}) { return convert(options, input ?? null); }
