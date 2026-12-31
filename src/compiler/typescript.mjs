import {API, ScriptTarget, ModuleKind} from 'typescript/sync';
import {createFileSystemWithLib} from 'typescript/fs';
import {SyntaxKind} from 'typescript/ast';
import {Fail} from '../source.mjs';

/** Analyze before lowering; preserve checked types and source positions in the result. */
export function AnalyzeTypeScript(source) {
    const api = new API({runExternalCode: false});
    let snapshot;
    const path = '/input/source.ts';
    const options = {strict: true, target: ScriptTarget.ES2022, module: ModuleKind.ESNext, types: [], removeComments: false};
    const Create = text => api.createSnapshot({fileSystem: createFileSystemWithLib([[path, text]]), createPrograms: [{rootFiles: [path], compilerOptions: options}]});
    try {
        snapshot = Create(source);
        const program = snapshot.operation.createdPrograms[0];
        const diagnostics = [...program.getSyntacticDiagnostics(), ...program.getSemanticDiagnostics()];
        if (diagnostics.length) throw Object.assign(new SyntaxError('TypeScript input failed type checking'), {code: 'TYPESCRIPT_DIAGNOSTICS', diagnostics});
        const file = program.getSourceFile(path), checker = program.getProject().checker;
        const edits = [], declarations = [], methods = [];
        const Type = (node, type = checker.getTypeAtLocation(node)) => {
            const text = checker.typeToString(type);
            const lowered = text === 'number' || /^-?\d+(?:\.\d+)?(?:e[+-]?\d+)?$/i.test(text) ? 'double' : ['boolean', 'true', 'false'].includes(text) ? 'bool' : null;
            if (!lowered) Fail('TYPESCRIPT_PROFILE_TYPE', text + ' at ' + node.getStart());
            return {text, lowered};
        };
        const Bind = node => {
            if (node.name?.kind !== SyntaxKind.Identifier || node.dotDotDotToken || node.questionToken || (node.kind === SyntaxKind.Parameter && node.initializer)) Fail('TYPESCRIPT_PROFILE_BINDING', node.getText());
            const type = Type(node);
            edits.push({at: node.name.getStart(), text: '/*#' + type.lowered + '*/'});
            declarations.push({name: node.name.text, ...type, start: node.getStart(), end: node.end});
        };
        for (const statement of file.statements) {
            if ([SyntaxKind.InterfaceDeclaration, SyntaxKind.TypeAliasDeclaration].includes(statement.kind)) {
                declarations.push({name: statement.name.text, text: statement.getText(), kind: SyntaxKind[statement.kind], start: statement.getStart(), end: statement.end});
                continue;
            }
            if (statement.kind !== SyntaxKind.FunctionDeclaration || !statement.name || !statement.body || statement.typeParameters?.length || statement.asteriskToken || statement.modifiers?.some(m => ![SyntaxKind.ExportKeyword].includes(m.kind))) Fail('TYPESCRIPT_PROFILE_DECLARATION', statement.getText());
            const signature = checker.getSignatureFromDeclaration(statement);
            const result = Type(statement, checker.getReturnTypeOfSignature(signature));
            edits.push({at: statement.body.getStart(), text: '/*#' + result.lowered + '*/'});
            statement.parameters.forEach(Bind);
            const Visit = node => {
                if (node.kind === SyntaxKind.VariableDeclaration) Bind(node);
                if ([SyntaxKind.FunctionExpression, SyntaxKind.ArrowFunction, SyntaxKind.FunctionDeclaration, SyntaxKind.ClassExpression, SyntaxKind.ClassDeclaration].includes(node.kind)) Fail('TYPESCRIPT_PROFILE_NESTED_DECLARATION', node.getText());
                node.forEachChild(Visit);
            };
            statement.body.forEachChild(Visit);
            methods.push({name: statement.name.text, result, start: statement.getStart(), end: statement.end});
        }
        // Existing comments are preserved. Conflicting metadata must never override checked TS types.
        if (/\/\*[#]|\/\/@(?:CS|UCS):/.test(source)) Fail('TYPESCRIPT_PROFILE_TYPE_DIRECTIVE', 'Type overrides in typed input require explicit reconciliation; use TypeScript types in this profile.');
        let annotated = source;
        for (const edit of edits.sort((a,b) => b.at - a.at)) annotated = annotated.slice(0, edit.at) + edit.text + annotated.slice(edit.at);
        snapshot.dispose(); snapshot = Create(annotated);
        const emitted = snapshot.operation.createdPrograms[0].getJavaScriptEmit([path]).outputFiles;
        const javascript = emitted.get('/input/source.js')?.text;
        if (!javascript) Fail('TYPESCRIPT_EMIT', path);
        return {javascript, methods, declarations};
    } finally { snapshot?.dispose(); api.close(); }
}
