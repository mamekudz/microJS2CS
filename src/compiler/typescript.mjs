import {UsesPhpRuntime} from '../backends/php-async.mjs';
import {parse as ParseJavaScript} from 'acorn';
import {API, ScriptTarget, ModuleKind, isUnionType} from 'typescript/sync';
import {createFileSystemWithLib} from 'typescript/fs';
import {SyntaxKind} from 'typescript/ast';
import {LinkPhpModules} from './php-modules.mjs';
import {Fail} from '../source.mjs';
import {posix} from 'node:path';
import {PortableObjectApis} from '../ir/portable-object-api.mjs';

const KeyTypeText=text=>text.split('|').every(t=>['number','boolean','string','object','{}','unknown','null','undefined'].includes(t.trim()) || t.trim().startsWith('{')&&t.trim().endsWith('}'));
const KeyTypeNode=t=>!!t && (t.kind===SyntaxKind.TypeLiteral || [SyntaxKind.NumberKeyword,SyntaxKind.BooleanKeyword,SyntaxKind.StringKeyword,SyntaxKind.ObjectKeyword,SyntaxKind.UnknownKeyword,SyntaxKind.UndefinedKeyword].includes(t.kind) || t.kind===SyntaxKind.TypeReference && t.typeName?.text==='undefined' || t.kind===SyntaxKind.LiteralType && t.literal?.kind===SyntaxKind.NullKeyword || t.kind===SyntaxKind.UnionType && t.types.every(KeyTypeNode));

/** Link the bounded module profile after checking the original graph. */
export function LinkScalarModules(files, aliases=Object.create(null), allowState=false, allowClasses=false,guards,plan) {
    const api = new API({runExternalCode:false});
    let snapshot;
    try {
        const sourceFiles=Object.entries(files).map(([name, text])=>['/input/'+name,text]);
        snapshot=api.createSnapshot({fileSystem:createFileSystemWithLib(sourceFiles),createPrograms:[{rootFiles:allowClasses && sourceFiles.some(([,s])=>/\bimport\s*\(/.test(s)) ? sourceFiles.map(([p])=>p) : ['/input/source.ts'],compilerOptions:{strict:true,target:ScriptTarget.ES2022,module:ModuleKind.ESNext,types:[]}}]});
        const program=snapshot.operation.createdPrograms[0];
        const diagnostics=[...program.getSyntacticDiagnostics(),...program.getSemanticDiagnostics()];
        if(diagnostics.length)throw Object.assign(new SyntaxError('TypeScript project failed type checking'),{code:'TYPESCRIPT_DIAGNOSTICS',diagnostics});
        const entry=program.getSourceFile('/input/source.ts');
        if (allowClasses && (/\bimport\s*\(/.test(files['source.ts']) || entry.statements.some(s=>[SyntaxKind.ImportDeclaration,SyntaxKind.ExportDeclaration,SyntaxKind.ExportAssignment].includes(s.kind) ||
            s.modifiers?.some(m=>m.kind===SyntaxKind.DefaultKeyword || m.kind===SyntaxKind.AsyncKeyword)))) return LinkPhpModules(program,files,guards,plan);
        const entryHasValues=entry.statements.some(statement => statement.kind===SyntaxKind.ImportDeclaration && (!statement.importClause || !statement.importClause.isTypeOnly && (statement.importClause.name || statement.importClause.namedBindings?.kind!==SyntaxKind.NamedImports || statement.importClause.namedBindings.elements.some(e=>!e.isTypeOnly))));
        if(!entryHasValues && !(allowState && entry.statements.some(s=>s.kind===SyntaxKind.VariableStatement))) return null;
        const seen=new Set(), active=new Set(), ordered=[];
        const typeOnlyFiles=new Set();
        let valueImport=false;
        const Visit = (name, typesOnly=false) => {
            // Functions are hoisted. State reads use checked slots until their initializer completes.
            if(active.has(name)) return;
            if(seen.has(name)) return;
            active.add(name);
            const file=program.getSourceFile('/input/'+name);
            if(!file)Fail('MODULE_NOT_FOUND',name);
            const text=files[name], edits=[], wrappers=[];
            for(const statement of file.statements) {
                if(statement.kind===SyntaxKind.ImportDeclaration) {
                    const clause=statement.importClause, spec=statement.moduleSpecifier?.text;
                    if((!clause ? !allowState : clause.name || clause.namedBindings?.kind!==SyntaxKind.NamedImports) || typeof spec!=='string' || !spec.startsWith('.')) Fail('MODULE_IMPORT_UNSUPPORTED',statement.getText());
                    if(!typesOnly && (!clause || !clause.isTypeOnly && clause.namedBindings.elements.some(e=>!e.isTypeOnly)))valueImport=true;
                    const base=posix.normalize(posix.join(posix.dirname(name),spec));
                    const candidates=base.endsWith('.js')?[base.slice(0,-3)+'.ts']:base.endsWith('.ts')?[base]:[base+'.ts',base+'/index.ts'];
                    const resolved=candidates.find(p=>Object.hasOwn(files,p));
                    if(!resolved)Fail('MODULE_NOT_FOUND',spec);
                    const erased=typesOnly || clause?.isTypeOnly || clause?.namedBindings.elements.every(e=>e.isTypeOnly);
                    if(erased)typeOnlyFiles.add(resolved);
                    else Visit(resolved);
                    for(const element of clause?.namedBindings.elements??[]) if(element.propertyName) {
                        const imported=element.propertyName.text, alias=element.name.text;
                        const dependency=program.getSourceFile('/input/'+resolved);
                        if(clause.isTypeOnly || element.isTypeOnly) {
                            const declarations=dependency.statements.filter(s=>[SyntaxKind.InterfaceDeclaration,SyntaxKind.TypeAliasDeclaration].includes(s.kind) && s.name?.text===imported && s.modifiers?.some(m=>m.kind===SyntaxKind.ExportKeyword));
                            if(declarations.length!==1 || declarations[0].typeParameters?.length) Fail('MODULE_IMPORT_ALIAS_UNSUPPORTED',element.getText());
                            wrappers.push('type '+alias+' = '+imported+';');
                            continue;
                        }
                        if(typesOnly)continue;
                        aliases[alias]=imported;
                        if(dependency.statements.some(s=>s.kind===SyntaxKind.VariableStatement && s.declarationList.declarations.some(d=>d.name.text===imported))){
                            wrappers.push('declare const '+alias+': typeof '+imported+';');
                            continue;
                        }
                        const declarations=dependency.statements.filter(s=>s.kind===SyntaxKind.FunctionDeclaration && s.name?.text===imported && s.modifiers?.some(m=>m.kind===SyntaxKind.ExportKeyword));
                        const fn=declarations.length===1 ? declarations[0] : null;
                        const portable=t=> {
                            if(t?.kind===SyntaxKind.TypeLiteral||t?.kind===SyntaxKind.TupleType)return t.getText();
                            if(t?.kind===SyntaxKind.TypeReference&&['Iterable','Iterator','IterableIterator','IteratorResult'].includes(t.typeName?.text))return t.getText();
                            if(t?.kind===SyntaxKind.TypeReference&&['MapIterator','SetIterator'].includes(t.typeName?.text)&&t.typeArguments?.[0]?.kind===SyntaxKind.TupleType)return t.getText();
                            if(t?.kind===SyntaxKind.TypeReference&&!t.typeArguments?.length&&dependency.statements.some(s=>s.name?.text===t.typeName?.text&&(s.kind===SyntaxKind.InterfaceDeclaration||s.kind===SyntaxKind.TypeAliasDeclaration&&s.type?.kind===SyntaxKind.TypeLiteral)))return t.getText();
                            if(t?.kind===SyntaxKind.NumberKeyword)return 'number';
                            if(t?.kind===SyntaxKind.BooleanKeyword)return 'boolean';
                            if(t?.kind===SyntaxKind.StringKeyword)return 'string';
                            if(t?.kind===SyntaxKind.UnknownKeyword)return 'unknown';
                            if(t?.kind===SyntaxKind.ObjectKeyword)return 'object';
                            if(t?.kind===SyntaxKind.TypeOperator && t.operator===SyntaxKind.ReadonlyKeyword && t.type.kind===SyntaxKind.ArrayType && KeyTypeNode(t.type.elementType))return t.getText();
                            if(t?.kind===SyntaxKind.TypeReference && t.typeName?.text==='ReadonlyArray' && t.typeArguments?.length===1 && KeyTypeNode(t.typeArguments[0]))return t.getText();
                            if(t?.kind===SyntaxKind.ArrayType && t.elementType?.kind===SyntaxKind.NumberKeyword)return 'number[]';
                            if(t?.kind===SyntaxKind.ArrayType && t.elementType?.kind===SyntaxKind.BooleanKeyword)return 'boolean[]';
                            if(t?.kind===SyntaxKind.ArrayType && KeyTypeNode(t.elementType))return t.getText();
                            const scalarKinds=[SyntaxKind.NumberKeyword,SyntaxKind.StringKeyword,SyntaxKind.BooleanKeyword];
                            if(t?.kind===SyntaxKind.FunctionType && !t.typeParameters?.length && t.parameters.length===1 && scalarKinds.includes(t.type?.kind) && t.parameters.every(p=>p.name?.kind===SyntaxKind.Identifier && scalarKinds.includes(p.type?.kind) && !p.initializer && !p.questionToken && !p.dotDotDotToken))return t.getText();
                            if(t?.kind===SyntaxKind.FunctionType && !t.typeParameters?.length && t.type?.kind===SyntaxKind.BooleanKeyword && t.parameters.length<=3 && t.parameters.every(p=>p.name?.kind===SyntaxKind.Identifier && p.type?.kind===SyntaxKind.NumberKeyword && !p.initializer && !p.questionToken && !p.dotDotDotToken))return t.getText();
                            if(t?.kind===SyntaxKind.TypeReference && ['Map','Set','ReadonlyMap','ReadonlySet','MapIterator','SetIterator'].includes(t.typeName?.text)) {
                                const args=t.typeArguments ?? [],count=['Map','ReadonlyMap'].includes(t.typeName.text)?2:1;
                                if(count===2 && args.length===2 && args.every(KeyTypeNode))return t.getText();
                                if(args.length===count && [SyntaxKind.NumberKeyword,SyntaxKind.BooleanKeyword].includes(args[0]?.kind) && (count===1 || args[1]?.kind===SyntaxKind.NumberKeyword))return t.typeName.text+'<'+(args[0].kind===SyntaxKind.NumberKeyword?'number':'boolean')+(count===2?', number':'')+'>';
                                if(args.length===count && KeyTypeNode(args[0]) && (count===1 || args[1]?.kind===SyntaxKind.NumberKeyword))return t.typeName.text+'<'+args[0].getText()+(count===2?', number':'')+'>';
                            }
                            if(t?.kind===SyntaxKind.TypeReference && ['Map','Set'].includes(t.typeName?.text) && t.typeArguments?.length===(t.typeName.text==='Map'?2:1) && t.typeArguments.every(a=>a.kind===SyntaxKind.NumberKeyword))return t.typeName.text==='Map'?'Map<number, number>':'Set<number>';
                            if(t?.kind===SyntaxKind.FunctionType && !t.typeParameters?.length && t.type?.kind===SyntaxKind.NumberKeyword && t.parameters.length<=3 && t.parameters.every(p=>p.name?.kind===SyntaxKind.Identifier && p.type?.kind===SyntaxKind.NumberKeyword && !p.initializer && !p.questionToken && !p.dotDotDotToken)) return '('+t.parameters.map((_,i)=>'p'+i+': number').join(', ')+') => number';
                            return null;
                        };
                        if(!fn?.body||fn.typeParameters?.length||!portable(fn.type)||fn.parameters.some(p=>!portable(p.type)))Fail('MODULE_IMPORT_ALIAS_UNSUPPORTED',element.getText());
                        const parameters=fn.parameters.map((p,i)=>(p.dotDotDotToken?'...':'')+'muArg'+i+(p.initializer||p.questionToken?'?':'')+': '+portable(p.type));
                        const argumentsText=fn.parameters.map((p,i)=>(p.dotDotDotToken?'...':'')+'muArg'+i).join(', ');
                        wrappers.push('function '+alias+'('+parameters.join(', ')+'): '+portable(fn.type)+' { return '+imported+'('+argumentsText+'); }');
                    }
                    edits.push([statement.getStart(file),statement.end]);
                } else if(typesOnly && ![SyntaxKind.InterfaceDeclaration,SyntaxKind.TypeAliasDeclaration].includes(statement.kind)){
                    edits.push([statement.getStart(file),statement.end]);
                } else if(allowState && statement.kind===SyntaxKind.VariableStatement){
                    valueImport=true;
                    if(!/^(?:export\s+)?(?:let|const)\s/.test(statement.getText()) ||
                        statement.declarationList.declarations.some(d=>!d.initializer || d.name.kind!==SyntaxKind.Identifier))
                        Fail('MODULE_INITIALIZATION_UNSUPPORTED',statement.getText());
                } else if(![SyntaxKind.FunctionDeclaration,SyntaxKind.InterfaceDeclaration,SyntaxKind.TypeAliasDeclaration].includes(statement.kind)) {
                    Fail('MODULE_INITIALIZATION_UNSUPPORTED',statement.getText());
                }
            }
            let body=text;
            for(const [start,end] of edits.reverse()) body=body.slice(0,start)+body.slice(end);
            active.delete(name);seen.add(name);ordered.push(wrappers.join('\n')+'\n'+body);
        };
        Visit('source.ts');
        for(const dependency of typeOnlyFiles)Visit(dependency,true);
        return valueImport ? ordered.join('\n') : null;
    } finally {snapshot?.dispose();api.close();}
}

/** Analyze before lowering; preserve checked types and source positions in the result. */
export function AnalyzeTypeScript(source, dependencies = [], moduleBindings = null, phpClasses = null) {
    const api = new API({runExternalCode: false});
    let snapshot;
    const path = '/input/source.ts';
    const options = {strict: true, target: ScriptTarget.ES2022, module: ModuleKind.ESNext, types: [], removeComments: false};
    const Create = text => api.createSnapshot({fileSystem: createFileSystemWithLib([[path, text], ...dependencies]), createPrograms: [{rootFiles: [path], compilerOptions: options}]});
    try {
        snapshot = Create(source);
        const program = snapshot.operation.createdPrograms[0];
        const diagnostics = [...program.getSyntacticDiagnostics(), ...program.getSemanticDiagnostics()];
        if (diagnostics.length) throw Object.assign(new SyntaxError('TypeScript input failed type checking'), {code: 'TYPESCRIPT_DIAGNOSTICS', diagnostics});
        const file = program.getSourceFile(path), checker = program.getProject().checker;
        const edits = [], declarations = [], methods = [], parameterGroups=[];
        const Type = (node, type = checker.getTypeAtLocation(node)) => {
            const text = checker.typeToString(type).replace(/^Readonly(Map|Set)</,'$1<').replace(/^readonly (?=.+\[\]$)/,'');
            if(node.kind===SyntaxKind.Parameter&&node.questionToken&&node.type){Type(node.type);return {text,lowered:'key'};}
            const names=new Set(file.statements.filter(s=>s.kind===SyntaxKind.InterfaceDeclaration||s.kind===SyntaxKind.TypeAliasDeclaration&&s.type?.kind===SyntaxKind.TypeLiteral).map(s=>s.name.text));
            const keyText=value=>value.split('|').every(part=>KeyTypeText(part)||names.has(part.trim()));
            // Literal unions have the same runtime representation as their primitive.
            // Mixed unions and nullish types remain rejected rather than being coerced.
            const constraint = checker.getBaseConstraintOfType(type);
            const effective = constraint ?? type;
            const parts = isUnionType(effective) ? effective.getTypes().map(part => checker.typeToString(part)) : [checker.typeToString(effective)];
            const numberPart = part => part === 'number' || /^-?\d+(?:\.\d+)?(?:e[+-]?\d+)?$/i.test(part);
            const booleanPart = part => ['boolean', 'true', 'false'].includes(part);
            const lowered = parts.every(numberPart) ? 'double' : parts.every(booleanPart) ? 'bool' : text === 'number[]' ? 'double[]' : text === '() => number' ? 'numfn0' : /^\([A-Za-z_$][\w$]*: number\) => number$/.test(text) ? 'numfn' : /^\([A-Za-z_$][\w$]*: number, [A-Za-z_$][\w$]*: number\) => number$/.test(text) ? 'numfn2' : /^\([A-Za-z_$][\w$]*: number, [A-Za-z_$][\w$]*: number, [A-Za-z_$][\w$]*: number\) => number$/.test(text) ? 'numfn3' : null;
            const collection=({'Map<number, number>':'nummap','Set<number>':'numset','Map<boolean, number>':'boolmap','Set<boolean>':'boolset','boolean[]':'bool[]','MapIterator<number>':'numiter','SetIterator<number>':'numiter','MapIterator<boolean>':'booliter','SetIterator<boolean>':'booliter','IteratorResult<number, undefined>':'numstep','IteratorResult<boolean, undefined>':'boolstep'})[text] ?? null;
            const predicate=/^\((?:[A-Za-z_$][\w$]*: number(?:, [A-Za-z_$][\w$]*: number){0,2})?\) => boolean$/.test(text);
            const unary=/^\([A-Za-z_$][\w$]*: (number|string|boolean)\) => (number|string|boolean)$/.exec(text);
            const tag={number:'num',boolean:'bool',string:'str'};
            const closure=unary && (unary[1]!=='number'||unary[2]==='string') ? tag[unary[1]]+tag[unary[2]]+'fn' : predicate?'boolfn'+(text.match(/: number/g)?.length??0):null;
            let keyType=null;
            if(node.kind===SyntaxKind.VariableDeclaration&&node.parent?.parent?.kind===SyntaxKind.ForOfStatement&&parts.every(p=>p==='string'||p==='symbol'))keyType='key';
            const initializer=node.initializer;
            const api=initializer?.kind===SyntaxKind.CallExpression&&initializer.expression?.kind===SyntaxKind.PropertyAccessExpression?PortableObjectApis.find(a=>a.owner===initializer.expression.expression?.text&&a.name===initializer.expression.name.text):null;
            if(api)keyType=api.result==='array'?'key[]':api.result==='key'?'key':null;
            if(initializer?.kind===SyntaxKind.CallExpression&&initializer.expression?.kind===SyntaxKind.PropertyAccessExpression&&initializer.expression.expression?.text==='Object'&&['create','getPrototypeOf','setPrototypeOf'].includes(initializer.expression.name.text))keyType='key';
            if(initializer?.kind===SyntaxKind.PropertyAccessExpression&&initializer.expression?.text==='Object'&&initializer.name.text==='prototype')keyType='key';
            if(initializer?.kind===SyntaxKind.PropertyAccessExpression&&initializer.expression?.text==='Symbol'&&initializer.name.text==='iterator')keyType='key';
            if(text.startsWith('{')&&text.endsWith('}')||/^(?:Iterable|Iterator|IterableIterator)<.+>$/.test(text))keyType='key';
            if(file.statements.some(s=>s.name?.text===text&&(s.kind===SyntaxKind.InterfaceDeclaration||s.kind===SyntaxKind.TypeAliasDeclaration&&s.type?.kind===SyntaxKind.TypeLiteral)))keyType='key';
            if(/^(?:MapIterator|SetIterator)<\[.+\]>$/.test(text))keyType='geniter';
            if(/^IteratorResult<\[.+\], undefined>$/.test(text))keyType='keystep';
            if(/^\[.+\]\[\]$/.test(text))keyType='key[]';
            if(parts.some(part=>part.startsWith('['))&&parts.every(part=>part.startsWith('[')||['null','undefined'].includes(part)))keyType='key';
            if(parts.every(part=>part==='string'||part.startsWith('"')))keyType='string';
            if(['unknown','object','{}','null','undefined'].includes(text))keyType='key';
            if(node.kind===SyntaxKind.Parameter&&node.questionToken&&parts.every(p=>p==='undefined'||numberPart(p)||booleanPart(p)||p==='string'||p.startsWith('{')&&p.endsWith('}')||keyText(p)))keyType='key';
            if(parts.some(part=>['object','{}','unknown'].includes(part)) && parts.every(keyText))keyType='key';
            const set=/^Set<(.+)>$/.exec(text),iterator=/^(?:MapIterator|SetIterator)<(.+)>$/.exec(text),step=/^IteratorResult<(.+), undefined>$/.exec(text),array=/^(?:\((.+)\)|([^()[\]]+))\[\]$/.exec(text);
            if(initializer?.kind===SyntaxKind.CallExpression && initializer.expression?.kind===SyntaxKind.PropertyAccessExpression &&
                initializer.expression.name.text==='get' && parts.includes('undefined') && parts.every(keyText))keyType='key';
            const valueMap=/^Map<(.+), (.+)>$/.exec(text);
            if(valueMap && keyText(valueMap[1]) && keyText(valueMap[2]))keyType=valueMap[2]==='number'?'keymap':'valuemap';
            if(set&&keyText(set[1]))keyType='keyset';
            if(iterator&&keyText(iterator[1]))keyType='keyiter';
            if(step&&keyText(step[1]))keyType='keystep';
            if(array&&keyText(array[1]??array[2]))keyType='key[]';
            if(/^\(?\[.+\]\)?\[\]$/.test(text))keyType='key[]';
            if (phpClasses && /^(?:readonly )?\[.*\]$/.test(text)) {
                const items=text.slice(text.indexOf('[')+1,-1).split(', ');
                keyType=items.every(numberPart)?'double[]':items.every(booleanPart)?'bool[]':'key[]';
            }
            if (phpClasses && file.statements.some(s=>s.kind===SyntaxKind.ClassDeclaration && s.name?.text===text)) keyType='key';
            if (!lowered && !collection && !closure && !keyType) Fail('TYPESCRIPT_PROFILE_TYPE', text + ' at ' + node.getStart());
            return {text, lowered:keyType==='key'&&node.questionToken?keyType:lowered ?? collection ?? closure ?? keyType};
        };
        const Bind = (node,method=false) => {
            if([SyntaxKind.ObjectBindingPattern,SyntaxKind.ArrayBindingPattern].includes(node.name?.kind)){node.name.elements.filter(e=>e.name).forEach(e=>Bind(e,true));return;}
            if(node.name?.kind!==SyntaxKind.Identifier)Fail('TYPESCRIPT_PROFILE_BINDING',String(node.kind)+':'+String(node.getText()));
            const type = Type(node);
            if(node.dotDotDotToken){if(!['double[]','bool[]','key[]','key'].includes(type.lowered))Fail('TYPESCRIPT_PROFILE_BINDING',String(node.kind)+':'+String(node.getText()));type.lowered='key';}
            edits.push({at: node.name.getStart(), text: '/*#' + type.lowered + '*/'});
            declarations.push({name: node.name.text, ...type, start: node.getStart(), end: node.end});
        };
        const BindGroup=parameters=>{const start=declarations.length;parameters.forEach(p=>Bind(p,true));if(parameters.length)parameterGroups.push({start:parameters[0].getStart(),bindings:declarations.slice(start).map(d=>({name:d.name,type:d.lowered}))});};
        const Visit = node => {
            if([SyntaxKind.MethodDeclaration,SyntaxKind.GetAccessor,SyntaxKind.SetAccessor].includes(node.kind)||[SyntaxKind.ArrowFunction,SyntaxKind.FunctionExpression].includes(node.kind)&&node.parent?.kind===SyntaxKind.PropertyAssignment){
                if(node.parameters.length>8||node.asteriskToken||node.name&&node.kind===SyntaxKind.FunctionExpression||node.modifiers?.some(m=>m.kind===SyntaxKind.AsyncKeyword))Fail('TYPESCRIPT_PROFILE_OBJECT_METHOD',node.getText());
                BindGroup(node.parameters);node.parameters.forEach(p=>{if(p.initializer)Visit(p.initializer);});if(node.name?.kind===SyntaxKind.ComputedPropertyName)Visit(node.name.expression);Visit(node.body);return;
            }
            if([SyntaxKind.AsExpression,SyntaxKind.TypeAssertionExpression].includes(node.kind)){
                Visit(node.expression);
                if(Type(node.expression).lowered!==Type(node).lowered)Fail('TYPESCRIPT_PROFILE_ASSERTION','Assertions cannot change the portable runtime representation.');
                return;
            }
            if(node.kind===SyntaxKind.NewExpression && node.expression?.kind===SyntaxKind.Identifier && ['Map','Set'].includes(node.expression.text)) {
                const type=Type(node);
                edits.push({at:node.getStart(),text:'/*#'+type.lowered+'*/'});
            }
            if (node.kind === SyntaxKind.CallExpression && !node.questionDotToken) {
                const callee=node.expression.kind===SyntaxKind.ParenthesizedExpression ? node.expression.expression : node.expression;
                if (callee.kind===SyntaxKind.ArrowFunction && callee.parameters.length===node.arguments.length && callee.body.kind!==SyntaxKind.Block && !callee.modifiers?.some(m=>m.kind===SyntaxKind.AsyncKeyword)) { BindGroup(callee.parameters); node.arguments.forEach(Visit); Visit(callee.body); return; }
            }
            if ([SyntaxKind.ArrowFunction,SyntaxKind.FunctionExpression].includes(node.kind) && !node.name && node.parameters.length<=3 && (node.body.kind!==SyntaxKind.Block||node.body.statements.length===1&&node.body.statements[0].kind===SyntaxKind.ReturnStatement&&node.body.statements[0].expression) && !node.modifiers?.some(m=>m.kind===SyntaxKind.AsyncKeyword)) { BindGroup(node.parameters); Visit(node.body); return; }
            if (node.kind === SyntaxKind.VariableDeclaration) {
                if(node.name?.kind===SyntaxKind.ArrayBindingPattern&&node.parent?.parent?.kind===SyntaxKind.ForOfStatement){node.name.elements.forEach(p=>Bind(p));return;}
                Bind(node);
            }
            if ([SyntaxKind.FunctionExpression, SyntaxKind.ArrowFunction, SyntaxKind.FunctionDeclaration, SyntaxKind.ClassExpression, SyntaxKind.ClassDeclaration].includes(node.kind)) Fail('TYPESCRIPT_PROFILE_NESTED_DECLARATION', node.getText());
            node.forEachChild(Visit);
        };
        for (const statement of file.statements) {
            if (phpClasses && statement.kind===SyntaxKind.FunctionDeclaration && statement.name && statement.body &&
                (statement.modifiers?.some(m=>m.kind===SyntaxKind.AsyncKeyword) ||
                /^Promise</.test(checker.typeToString(checker.getReturnTypeOfSignature(checker.getSignatureFromDeclaration(statement)))) ||
                UsesPhpRuntime(statement.getText()))) {
                methods.push({name:statement.name.text,phpAsync:true,parameters:statement.parameters.map(()=> 'key'),
                    result:{text:checker.typeToString(checker.getReturnTypeOfSignature(checker.getSignatureFromDeclaration(statement))),lowered:'key'},start:statement.getStart(),end:statement.end});
                continue;
            }
            if (phpClasses && statement.kind === SyntaxKind.ClassDeclaration) {
                if (!statement.name || statement.heritageClauses?.some(h=>h.token===SyntaxKind.ImplementsKeyword ? h.types.some(t=>!['AsyncIterable','AsyncIterator','AsyncIterableIterator'].includes(t.getText().split('<')[0].trim())) : h.token!==SyntaxKind.ExtendsKeyword ||
                    h.types.length!==1 || h.types[0].expression.kind!==SyntaxKind.Identifier) || statement.typeParameters?.length ||
                    statement.modifiers?.some(m=>m.kind!==SyntaxKind.ExportKeyword)) Fail('PHP_UNSUPPORTED_PROFILE','Expected a concrete named class');
                const phpClass={types:Object.create(null),results:Object.create(null),privateMembers:[]};
                phpClasses.set(statement.name.text,phpClass);
                const customIterator=statement.members.some(m=>m.name?.expression?.expression?.text==='Symbol' && m.name.expression.name?.text==='asyncIterator');
                for (const member of statement.members) {
                    if (member.kind===SyntaxKind.ClassStaticBlockDeclaration) {
                        member.body.forEachChild(Visit);
                        continue;
                    }
                    if (member.kind===SyntaxKind.MethodDeclaration && member.name.kind===SyntaxKind.ComputedPropertyName &&
                        member.name.expression.kind===SyntaxKind.PropertyAccessExpression && member.name.expression.expression.text==='Symbol' &&
                        member.name.expression.name.text==='asyncIterator') continue;
                    const ctor=member.kind===SyntaxKind.Constructor;
                    const supportsPrivate=[SyntaxKind.PropertyDeclaration,SyntaxKind.MethodDeclaration,SyntaxKind.GetAccessor,SyntaxKind.SetAccessor].includes(member.kind);
                    if ((!ctor && member.name?.kind!==SyntaxKind.Identifier && !(supportsPrivate && member.name?.kind===SyntaxKind.PrivateIdentifier)) || member.questionToken ||
                        member.modifiers?.some(m=>![SyntaxKind.PublicKeyword,SyntaxKind.ReadonlyKeyword,SyntaxKind.StaticKeyword,SyntaxKind.OverrideKeyword,SyntaxKind.AsyncKeyword].includes(m.kind) && !(supportsPrivate && m.kind===SyntaxKind.PrivateKeyword)))
                        Fail('PHP_UNSUPPORTED_PROFILE',member.getText());
                    const asyncMethod=member.kind===SyntaxKind.MethodDeclaration && member.modifiers?.some(m=>m.kind===SyntaxKind.AsyncKeyword);
                    const key=(member.modifiers?.some(m=>m.kind===SyntaxKind.StaticKeyword)?'static ':'')+(member.name?.getText()??'');
                    if(member.modifiers?.some(m=>m.kind===SyntaxKind.PrivateKeyword)) phpClass.privateMembers.push(key);
                    if (asyncMethod || customIterator && ['next','throw','return'].includes(key)) { phpClass.results[key]='key'; continue; }
                    if (member.kind===SyntaxKind.PropertyDeclaration) {
                        phpClass.types[key]=Type(member).lowered;
                        if(member.initializer)Visit(member.initializer);
                        continue;
                    }
                    if ((!ctor && ![SyntaxKind.MethodDeclaration,SyntaxKind.GetAccessor,SyntaxKind.SetAccessor].includes(member.kind)) ||
                        !member.body || member.asteriskToken || member.typeParameters?.length ||
                        member.parameters.some(p=>p.modifiers?.some(m=>!ctor || ![SyntaxKind.PublicKeyword,SyntaxKind.PrivateKeyword,SyntaxKind.ReadonlyKeyword].includes(m.kind)) ||
                            p.questionToken || !ctor && p.initializer || p.dotDotDotToken))
                        Fail('PHP_UNSUPPORTED_PROFILE',member.getText());
                    if (ctor) for (const p of member.parameters) {
                        if (p.modifiers?.some(m=>m.kind===SyntaxKind.PrivateKeyword)) phpClass.privateMembers.push(p.name.text);
                        if (p.modifiers?.length) phpClass.types[p.name.text]=Type(p).lowered;
                    }
                    if (!ctor && member.kind!==SyntaxKind.SetAccessor) {
                        const result=checker.getReturnTypeOfSignature(checker.getSignatureFromDeclaration(member));
                        phpClass.results[key]=checker.typeToString(result)==='void'?'void':Type(member,result).lowered;
                    }
                    BindGroup(member.parameters);
                    member.body.forEachChild(Visit);
                }
                continue;
            }
            if(moduleBindings && statement.kind===SyntaxKind.VariableStatement) {
                if(statement.modifiers?.some(m=>m.kind===SyntaxKind.DeclareKeyword))continue;
                if(!/^(?:export\s+)?(?:let|const)\s/.test(statement.getText()) ||
                    statement.declarationList.declarations.some(d=>!d.initializer || d.name.kind!==SyntaxKind.Identifier))
                    Fail('MODULE_INITIALIZATION_UNSUPPORTED',statement.getText());
                for(const d of statement.declarationList.declarations) {
                    const type=Type(d);
                    moduleBindings.push({name:d.name.text, result:type.lowered, mutable:/^(?:export\s+)?let\s/.test(statement.getText())});
                    Visit(d.initializer);
                }
                continue;
            }
            if (statement.kind === SyntaxKind.ImportDeclaration && statement.importClause?.isTypeOnly) continue;
            if ([SyntaxKind.InterfaceDeclaration, SyntaxKind.TypeAliasDeclaration].includes(statement.kind)) {
                declarations.push({name: statement.name.text, text: statement.getText(), kind: SyntaxKind[statement.kind], start: statement.getStart(), end: statement.end});
                continue;
            }
            if (statement.kind !== SyntaxKind.FunctionDeclaration || !statement.name || !statement.body || statement.asteriskToken || statement.modifiers?.some(m => ![SyntaxKind.ExportKeyword].includes(m.kind))) Fail('TYPESCRIPT_PROFILE_DECLARATION', statement.getText());
            for (const parameter of statement.typeParameters ?? []) {
                if (!parameter.constraint) Fail('TYPESCRIPT_PROFILE_TYPE', 'Unconstrained type parameter ' + parameter.name.text);
                Type(parameter, checker.getTypeAtLocation(parameter));
            }
            const signature = checker.getSignatureFromDeclaration(statement);
            const result = Type(statement, checker.getReturnTypeOfSignature(signature));
            edits.push({at: statement.body.getStart(), text: '/*#' + result.lowered + '*/'});
            BindGroup(statement.parameters);
            const parameters = statement.parameters.map(p=>p.name.kind!==SyntaxKind.Identifier||p.dotDotDotToken?'key':Type(p).lowered);
            const VisitParameter=p=>{if(p.initializer)Visit(p.initializer);if([SyntaxKind.ObjectBindingPattern,SyntaxKind.ArrayBindingPattern].includes(p.name?.kind))p.name.elements.filter(e=>e.name).forEach(VisitParameter);};
            statement.parameters.forEach(VisitParameter);
            statement.body.forEachChild(Visit);
            methods.push({name: statement.name.text, result, parameters, optionalParameters:statement.parameters.flatMap((p,i)=>p.questionToken?[i]:[]), start: statement.getStart(), end: statement.end});
        }
        // Existing comments are preserved. Conflicting metadata must never override checked TS types.
        if (/\/\*[#]|\/\/@(?:CS|UCS):/.test(source)) Fail('TYPESCRIPT_PROFILE_TYPE_DIRECTIVE', 'Type overrides in typed input require explicit reconciliation; use TypeScript types in this profile.');
        let annotated = source;
        for (const edit of edits.sort((a,b) => b.at - a.at)) annotated = annotated.slice(0, edit.at) + edit.text + annotated.slice(edit.at);
        snapshot.dispose(); snapshot = Create(annotated);
        const emitted = snapshot.operation.createdPrograms[0].getJavaScriptEmit([path]).outputFiles;
        let javascript = emitted.get('/input/source.js')?.text;
        if (!javascript) Fail('TYPESCRIPT_EMIT', path);
        // TypeScript emit may discard comments on renamed object bindings. Restore checked
        // leaf types by source-ordered parameter groups after emission, never by global names.
        const groups=[],protocolMethods=new Set();
        const leaves=n=>n.type==='Identifier'?[n]:n.type==='AssignmentPattern'?leaves(n.left):n.type==='RestElement'?leaves(n.argument):n.type==='ArrayPattern'?n.elements.flatMap(e=>e?leaves(e):[]):n.type==='ObjectPattern'?n.properties.flatMap(p=>leaves(p.type==='RestElement'?p:p.value)):[];
        const visit=n=>{
            if (!n || typeof n!=='object') return;
            if (phpClasses && n.type==='ClassBody' && n.body.some(m=>m.computed &&
                m.key.object?.name==='Symbol' && m.key.property?.name==='asyncIterator')) {
                for (const m of n.body) if (['next','return','throw'].includes(m.key?.name)) protocolMethods.add(m);
            }
            if (phpClasses && n.type==='MethodDefinition' && (n.value.async || n.computed || protocolMethods.has(n))) return;
            if (n.type==='FunctionDeclaration' && methods.some(m=>m.phpAsync && m.name===n.id?.name)) return;
            if (['FunctionDeclaration','FunctionExpression','ArrowFunctionExpression'].includes(n.type) && n.params.length)
                groups.push({start:n.params[0].start,bindings:n.params.flatMap(leaves)});
            for (const v of Object.values(n)) for (const x of Array.isArray(v)?v:[v]) if (x?.type) visit(x);
        };
        const emittedComments=[];visit(ParseJavaScript(javascript,{ecmaVersion:2022,sourceType:'module',onComment:emittedComments}));groups.sort((a,b)=>a.start-b.start);parameterGroups.sort((a,b)=>a.start-b.start);
        if(groups.length!==parameterGroups.length)Fail('TYPESCRIPT_EMIT_BINDINGS','Parameter group count changed during emit.');
        const restored=[];groups.forEach((g,i)=>{const hints=parameterGroups[i].bindings;if(g.bindings.length!==hints.length||g.bindings.some((b,j)=>b.name!==hints[j].name))Fail('TYPESCRIPT_EMIT_BINDINGS','Parameter bindings changed during emit.');g.bindings.forEach((b,j)=>{const prior=emittedComments.findLast(c=>c.end<=b.start&&/^\s*$/.test(javascript.slice(c.end,b.start)));if(prior?.value!=='#'+hints[j].type)restored.push({at:b.start,text:'/*#'+hints[j].type+'*/'});});});
        for(const e of restored.sort((a,b)=>b.at-a.at))javascript=javascript.slice(0,e.at)+e.text+javascript.slice(e.at);
        return {javascript, methods, declarations};
    } finally { snapshot?.dispose(); api.close(); }
}
