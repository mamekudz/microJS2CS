import {posix} from 'node:path';
import {SyntaxKind as K} from 'typescript/ast';
import {SymbolFlags,isUnionType,isStringLiteralType} from 'typescript/sync';
import {Fail} from '../source.mjs';

const isType = s => s.kind===K.InterfaceDeclaration || s.kind===K.TypeAliasDeclaration;
const isDefault = s => s.modifiers?.some(m=>m.kind===K.DefaultKeyword);
const unsupported = s => Fail('MODULE_IMPORT_UNSUPPORTED',s.getText());

// Bind against the original checked graph. Only after resolving every reference
// do we emit a single typed unit for the shared IR. No source module is executed.
export function LinkPhpModules(program,files,guards=new Map(),plan={groups:new Map(),dependencies:new Map(),loaders:new Map()}) {
    const checker=program.getProject().checker;
    const symbol=node=>checker.getSymbolAtLocation(node);
    const target=s=>s && (s.flags & SymbolFlags.Alias) ? checker.getAliasedSymbol(s) : s;
    const records=new Map(), order=[], typeOnly=new Set();
    function load(path) {
        if (records.has(path)) return records.get(path);
        const file=program.getSourceFile('/input/'+path);
        if (!file) Fail('MODULE_NOT_FOUND',path);
        const record={dynamic:new Map(),file,path,source:files[path],imports:[],exports:new Map(),names:new Map(),spaces:new Map()};
        records.set(path,record);
        const module=symbol(file);
        if (module) for (const s of checker.getExportsOfModule(module)) record.exports.set(s.name,s);
        function dependency(spec,s) {
            if (!spec?.startsWith('.') || s.attributes) unsupported(s);
            const base=posix.normalize(posix.join(posix.dirname(path),spec));
            const candidates=base.endsWith('.js')?[base.slice(0,-3)+'.ts']:base.endsWith('.ts')?[base]:[base+'.ts',base+'/index.ts'];
            const name=candidates.find(p=>Object.hasOwn(files,p));
            if (!name) Fail('MODULE_NOT_FOUND',spec);
            return load(name);
        }
        function scan(node) {
            if (node.kind===K.CallExpression && node.expression.kind===K.ImportKeyword) {
                const arg=node.arguments[0];
                if (node.arguments.length!==1) unsupported(node);
                const literal=[K.StringLiteral,K.NoSubstitutionTemplateLiteral].includes(arg.kind);
                const deps=literal ? [dependency(arg.text,node)] : Object.keys(files).map(load);
                record.dynamic.set(node,{deps,literal});
                scan(arg);
                return;
            }
            node.forEachChild(scan);
        }
        scan(file);
        for (const s of file.statements) {
            if (s.kind!==K.ImportDeclaration && s.kind!==K.ExportDeclaration) continue;
            const spec=s.moduleSpecifier?.text;
            if (spec===undefined && s.kind===K.ExportDeclaration) continue;
            const dep=dependency(spec,s);
            const clause=s.importClause, named=clause?.namedBindings;
            const erased=s.isTypeOnly || clause?.isTypeOnly || (named?.kind===K.NamedImports &&
                !clause.name && named.elements.length>0 && named.elements.every(e=>e.isTypeOnly));
            record.imports.push({clause,dep,erased});
        }
        return record;
    }
    const entry=load('source.ts');
    function visit(record) {
        if (record.visited) return;
        record.visited=true;
        for (const {dep,erased} of record.imports) {
            if (erased) typeOnly.add(dep);
            else visit(dep);
        }
        order.push(record);
    }
    visit(entry);
    // Eager dependencies retain their original startup order. A module only
    // reachable from import() gets a separate memoized initializer.
    for (const r of order) r.group=0;
    for (let i=0;i<order.length;i++) {
        for (const {deps} of order[i].dynamic.values()) for (const dep of deps) visit(dep);
    }
    let group=0;
    for (const r of order) if (r.group===undefined) r.group=++group;
    for (const r of order) if (r.group) plan.dependencies.set(r.group,
        r.imports.filter(i=>!i.erased && i.dep.group).map(i=>i.dep.group));

    for (const r of records.values()) if (!r.visited) typeOnly.add(r);
    for (const r of typeOnly) if (!r.visited) order.push(r);

    // Keep unambiguous entry names stable. Avoid capturing local parameters
    // and variables when an import alias is replaced by its actual declaration.
    const all=new Set(), locals=new Set(), owners=new Map(), used=new Set();
    const ids=new Map(), anonymous=new Map();
    function reserve(node) {
        if (node.kind===K.Identifier) all.add(node.text.toLowerCase());
        if (node.kind===K.Parameter || node.kind===K.BindingElement ||
            node.kind===K.VariableDeclaration && node.parent?.parent?.parent?.kind!==K.SourceFile) {
            if (node.name?.kind===K.Identifier) locals.add(node.name.text.toLowerCase());
        }
        node.forEachChild(reserve);
    }
    for (const r of records.values()) reserve(r.file);
    let next=0;
    function generated(label) {
        let id;
        do { id='MuLocal'+(++next)+'_'+label; } while (all.has(id.toLowerCase()));
        return id;
    }
    function declare(record,node,statement) {
        const id=node ? symbol(node)?.id : record.exports.get('default')?.id;
        if (id===undefined || node && node.kind!==K.Identifier) unsupported(statement);
        const label=node?.text ?? 'Default', folded=label.toLowerCase();
        const taken=owners.get(folded);
        const rename=!node || (record!==entry && locals.has(folded)) ||
            (taken && taken!==record) || used.has(label);
        const name=rename ? generated(label) : label;
        if (ids.has(id)) Fail('MODULE_DUPLICATE_DECLARATION',label);
        ids.set(id,name);
        if (record.group) plan.groups.set(name,record.group);
        used.add(name);
        owners.set(name.toLowerCase(),record);
        if (!node) anonymous.set(statement,name);
        if (statement.kind===K.ExportAssignment || isDefault(statement)) record.defaultName=name;
    }
    for (const r of records.values()) {
        for (const s of r.file.statements) {
            if (!r.visited && !isType(s)) continue;
            if (s.kind===K.VariableStatement) {
                for (const d of s.declarationList.declarations) declare(r,d.name,s);
            } else if (isType(s) || s.kind===K.ClassDeclaration || s.kind===K.FunctionDeclaration) {
                declare(r,s.name,s);
            } else if (s.kind===K.ExportAssignment) {
                if (s.isExportEquals) unsupported(s);
                declare(r,null,s);
            } else if (s.kind!==K.ImportDeclaration && s.kind!==K.ExportDeclaration) {
                Fail('MODULE_INITIALIZATION_UNSUPPORTED',s.getText());
            }
        }
    }
    function exported(dep,key) {
        if (key==='default' && dep.defaultName) return dep.defaultName;
        const s=dep.exports.get(key);
        const binding=ids.get(s?.id) ?? ids.get(target(s)?.id);
        if (!binding) Fail('MODULE_EXPORT_UNSUPPORTED',dep.path+' '+key);
        return binding;
    }
    for (const r of records.values()) {
        for (const {clause,dep} of r.imports) {
            if (!clause) continue;
            const bind=(node,key)=>r.names.set(symbol(node).id,{dep,key});
            if (clause.name) bind(clause.name,'default');
            const ns=clause.namedBindings;
            if (ns?.kind===K.NamespaceImport) r.spaces.set(symbol(ns.name).id,dep);
            else for (const e of ns?.elements ?? []) bind(e.name,(e.propertyName??e.name).text);
        }
    }

    // A computed namespace access evaluates the key once. Read live bindings
    // inside the selector, never while building its argument list.
    const selectors=[], selectorNames=new Map();
    function literalKeys(key) {
        const type=checker.getTypeAtLocation(key);
        const keys=(isUnionType(type)?type.getTypes():[type]).map(part=>{
            if (!isStringLiteralType(part)) unsupported(key);
            return part.value;
        });
        if (!keys.length || keys.length>128) unsupported(key);
        return keys;
    }
    function selector(dep,key) {
        const keys=literalKeys(key);
        const identity=JSON.stringify([dep.path,keys]);
        if (selectorNames.has(identity)) return selectorNames.get(identity);
        const name=generated('Select'), arg=generated('Key');
        const values=keys.map(k=>exported(dep,k));
        const body=values.map((v,i)=>i===keys.length-1?v:arg+' === '+JSON.stringify(keys[i])+' ? '+v+' : ').join('');
        selectors.push('function '+name+'('+arg+': string) { return '+body+'; }');
        guards.set(name,keys);
        selectorNames.set(identity,name);
        return name;
    }
    function emit(record) {
        const {file,source,names,spaces}=record, edits=[];
        const replace=(node,text)=>edits.push([node.getStart(file),node.end,text]);
        function rewrite(node) {
            const dynamic=record.dynamic.get(node);
            if (dynamic) {
                const loader=generated('Import');
                const modules=dynamic.deps.map(dep=>{
                    const exports=[];
                    for (const [key,s] of dep.exports) {
                        if (!(target(s)?.flags & SymbolFlags.Value) && !(key==='default' && dep.defaultName)) continue;
                        exports.push([key,exported(dep,key)]);
                    }
                    return {path:dep.path,group:dep.group,exports};
                });
                const type=dynamic.literal ? '{'+modules[0].exports.map(([key,id])=>JSON.stringify(key)+':typeof '+id).join(';')+'}' : 'any';
                selectors.push('function '+loader+'(path:string):Promise<'+type+'> { return Promise.reject(); }');
                plan.loaders.set(loader,{dir:posix.dirname(record.path),modules});
                replace(node.expression,loader);
                rewrite(node.arguments[0]);
                return;
            }
            if (node.kind===K.TypeOperator && node.operator===K.KeyOfKeyword &&
                node.type.kind===K.TypeQuery && node.type.exprName.kind===K.Identifier &&
                spaces.has(symbol(node.type.exprName)?.id)) {
                replace(node,'('+literalKeys(node).map(k=>JSON.stringify(k)).join(' | ')+')');
                return;
            }
            const left=node.kind===K.QualifiedName ? node.left :
                node.kind===K.PropertyAccessExpression || node.kind===K.ElementAccessExpression ? node.expression : null;
            if (left?.kind===K.Identifier && spaces.size) {
                const dep=spaces.get(symbol(left)?.id);
                if (dep) {
                    const member=node.right ?? node.name ?? node.argumentExpression;
                    if (node.kind===K.ElementAccessExpression && member.kind!==K.StringLiteral) {
                        const name=selector(dep,member);
                        edits.push([node.getStart(file),member.getStart(file),name+'('],[member.end,node.end,')']);
                        rewrite(member);
                        return;
                    }
                    if (![K.Identifier,K.StringLiteral].includes(member?.kind)) unsupported(node);
                    replace(node,exported(dep,member.text));
                    return;
                }
            }
            if (node.kind===K.Identifier) {
                if (node.parent?.kind===K.PropertyAccessExpression && node.parent.name===node) return;
                const shorthand=node.parent?.kind===K.ShorthandPropertyAssignment;
                const s=shorthand ? checker.getShorthandAssignmentValueSymbol(node.parent) : symbol(node);
                if (spaces.has(s?.id)) unsupported(node);
                const ref=names.get(s?.id);
                const binding=ref ? exported(ref.dep,ref.key) : ids.get(s?.id);
                if (binding && binding!==node.text) replace(node,shorthand?node.text+': '+binding:binding);
                return;
            }
            node.forEachChild(rewrite);
        }
        for (const s of file.statements) {
            if (s.kind===K.ImportDeclaration || s.kind===K.ExportDeclaration || !record.visited && !isType(s)) {
                replace(s,'');
                continue;
            }
            if (s.kind===K.ExportAssignment) {
                // A default expression snapshots the value, unlike a named live export.
                edits.push([s.getStart(file),s.expression.getStart(file),'const '+anonymous.get(s)+' = ']);
                rewrite(s.expression);
                continue;
            }
            if (isDefault(s)) {
                const token=s.modifiers.find(m=>m.kind===K.DefaultKeyword);
                replace(token,'');
                if (!s.name) {
                    const keyword=s.kind===K.ClassDeclaration?'class':'function';
                    const at=source.indexOf(keyword,token.end)+keyword.length;
                    edits.push([at,at,' '+anonymous.get(s)]);
                }
            }
            rewrite(s);
        }
        let text=source;
        for (const [a,b,replacement] of edits.sort((x,y)=>y[0]-x[0])) text=text.slice(0,a)+replacement+text.slice(b);
        return text;
    }
    return order.map(emit).concat(selectors).join('\n\n');
}
