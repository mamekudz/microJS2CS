import {posix} from 'node:path';
import {Fail} from './source.mjs';

export function filesOf(options, language, sourceId) {
    if (options.files === undefined) return options.source === undefined ? {} : {[sourceId]:options.source};
    const files = options.files;
    if (options.source !== undefined || !files || typeof files !== 'object' || Array.isArray(files)) Fail('INVALID_PROJECT');
    const names = Object.keys(files);
    if (!names.length || names.length > 128) Fail('INVALID_PROJECT');
    let size = 0;
    const suffix = {javascript:/\.(?:mjs|js)$/i,typescript:/\.ts$/i,csharp:/\.cs$/i}[language];
    for (const name of names) {
        if (!suffix.test(name) || /[\\:\0]/.test(name) || name.startsWith('/') ||
            posix.normalize(name) !== name || name.startsWith('../') || typeof files[name] !== 'string' ||
            (size += files[name].length) > 4000000) Fail('INVALID_PROJECT_FILE', name);
    }
    return {...files};
}

export function position(files, location) {
    const {sourceId,start,end} = location ?? {};
    if (!Object.hasOwn(files,sourceId) || !Number.isSafeInteger(start) || !Number.isSafeInteger(end) ||
        start < 0 || end <= start || end > files[sourceId].length) Fail('INVALID_PROJECT_LOCATION', sourceId);
    const lines = files[sourceId].slice(0,start).split(/\r\n?|\n/);
    return {sourceId,start,end,line:lines.length,column:lines.at(-1).length+1};
}

// Link named imports only. Never resolve a filename against the host filesystem.
// Keep import lines as whitespace so line numbers stay stable during normalization.
export async function linkScripts(files, language, context) {
    const {API,ScriptTarget,ModuleKind} = await import('typescript/sync');
    const {createFileSystemWithLib} = await import('typescript/fs');
    const {SyntaxKind: K} = await import('typescript/ast');
    const api = new API({runExternalCode:false});
    let snapshot;
    const names = Object.keys(files), prefix = '/input/';
    const owners = new Map(), exports = new Map(), parts = [];
    try {
        snapshot = api.createSnapshot({
            fileSystem:createFileSystemWithLib(names.map(n=>[prefix+n,files[n]])),
            createPrograms:[{rootFiles:names.map(n=>prefix+n),compilerOptions:{
                allowJs:true,noEmit:true,types:[],target:ScriptTarget.ES2022,module:ModuleKind.ESNext
            }}]
        });
        const program = snapshot.operation.createdPrograms[0];
        for (const name of names) {
            const file = program.getSourceFile(prefix+name);
            context.sourceId = name;
            if (!file) Fail('INVALID_PROJECT_FILE',name);
            const [issue] = program.getSyntacticDiagnostics(prefix+name);
            if (issue) {
                if (Number.isSafeInteger(issue.start)) {
                    const lines = files[name].slice(0,issue.start).split(/\r\n?|\n/);
                    Object.assign(context,{line:lines.length,column:lines.at(-1).length+1,locationBasis:'frontend'});
                }
                Fail('INVALID_PROJECT_SYNTAX','TS'+issue.code);
            }
            const imports = [];
            let text = files[name];
            for (const s of file.statements) {
                const start = s.getStart(file);
                if (s.kind === K.ImportDeclaration) {
                    const clause = s.importClause, spec = s.moduleSpecifier.text;
                    if (!(spec?.startsWith('./') || spec?.startsWith('../')) || s.attributes || clause?.name || clause?.isTypeOnly ||
                        clause?.namedBindings?.kind !== K.NamedImports || !clause.namedBindings.elements.length)
                        Fail('UNSUPPORTED_PROJECT_IMPORT',spec);
                    const base = posix.join(posix.dirname(name),spec);
                    const path = [base,base+'.ts',base+'.js',base+'.mjs',base.replace(/\.js$/,'.ts')].find(f=>Object.hasOwn(files,f));
                    if (!path) Fail('MODULE_NOT_FOUND',spec);
                    for (const item of clause.namedBindings.elements) {
                        if (item.isTypeOnly || item.propertyName || imports.some(i=>i.name===item.name.text)) Fail('UNSUPPORTED_PROJECT_IMPORT',item.name.text);
                        imports.push({path, name:item.name.text});
                    }
                    text = text.slice(0,start)+text.slice(start,s.end).replace(/[^\r\n]/g,' ')+text.slice(s.end);
                } else {
                    if (![K.FunctionDeclaration,K.ClassDeclaration].includes(s.kind) || !s.name)
                        Fail('INVALID_XXL2JS_DECLARATION',name);
                    const key = s.name.text;
                    const loc = {sourceId:name,start:s.name.getStart(file),end:s.name.end};
                    if (owners.has(key)) {
                        Object.assign(context,position(files,loc),{locationBasis:'declaration'});
                        Fail('DUPLICATE_PROJECT_SYMBOL',key);
                    }
                    owners.set(key,loc);
                    if (s.modifiers?.some(m=>m.kind === K.DefaultKeyword)) Fail('UNSUPPORTED_PROJECT_EXPORT',key);
                    if (s.modifiers?.some(m=>m.kind === K.ExportKeyword)) exports.set(key,name);
                }
            }
            parts.push({name,text,imports});
        }
        let line = 1;
        for (const part of parts) {
            context.sourceId = part.name;
            for (const item of part.imports)
                if (exports.get(item.name)!==item.path) Fail('PROJECT_EXPORT_NOT_FOUND',item.name);
            part.line = line;
            line += part.text.split(/\r\n?|\n/).length;
        }
        return {code:parts.map(p=>p.text).join('\n'),parts,owners};
    } finally { snapshot?.dispose(); api.close(); }
}

export function orderClasses(classes) {
    const ordered = [], active = new Set(), seen = new Set();
    const byName = new Map(classes.map(c=>[c.name,c]));
    function visit(cls) {
        if (seen.has(cls)) return;
        if (active.has(cls)) Fail('CYCLIC_CLASS_REFERENCE',cls.name);
        active.add(cls);
        for (const ref of cls.references) if (byName.has(ref) && ref !== cls.name) visit(byName.get(ref));
        active.delete(cls);
        seen.add(cls);
        ordered.push(cls);
    }
    for (const c of classes) visit(c);
    return ordered;
}
