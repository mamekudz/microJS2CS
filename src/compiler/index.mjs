import {EmitPhpAsync, EmitPhpLoader, UsesPhpRuntime} from '../backends/php-async.mjs';
import {parse} from 'acorn';
import {ConvertMethodSource, Fail} from '../source.mjs';
import {AnalyzeTypeScript, LinkScalarModules} from './typescript.mjs';
import {PrepareClassArtifact} from '../prepare-class.mjs';
import {PhpClassUses} from '../backends/php-class.mjs';
import {ConvertClass} from '../class.mjs';
import {posix} from 'node:path';

export const PortableRuntimeSources = Object.freeze({
    php: new URL('../runtime/php/MuScalar.php', import.meta.url),
    python: new URL('../runtime/python/mu_scalar.py', import.meta.url),
    kotlin: new URL('../runtime/kotlin/MuScalar.kt', import.meta.url),
    go: new URL('../runtime/go/mu_scalar.go', import.meta.url)
});
import { ResolveLanguage, ResolveTargets } from '../languages.mjs';

// Initialization runs after every function reference has been installed.
// A slot stays unreadable until its initializer returns, including across cycles.
function ModuleStartup(target, factories, phpGraph, convert, starts, plan) {
    if (target==='php') {
        const steps=factories.map(({name,binding},i)=>({group:plan?.groups.get(binding),code:'self::$slots['+i+'] = self::mu_'+name+'();'}));
        for(const {slot,code,group} of [...starts].reverse()) steps.splice(slot,0,{code,group});
        const body=id=>steps.filter(step=>(step.group??0)===id).map(step=>'        '+step.code);
        const loaders=[];
        for (const [id,deps] of plan?.dependencies??[]) {
            loaders.push('    public static function load'+id+'(): void {',
                '        static $started = false, $failure = null;',
                '        if ($failure !== null) throw $failure;',
                '        if ($started) return;',
                '        $started = true;',
                '        try {',
                ...deps.map(d=>'            self::load'+d+'();'),
                ...body(id).map(line=>'    '+line),
                '        } catch (Throwable $e) { $failure = $e; throw $e; }',
                '    }');
        }
        return ['final class '+phpGraph+' {','    use MuModuleState;',...factories.map(convert),...loaders,
            '    public static function start(): void {','        if (self::$started) return;',
            '        self::$started = true;',...body(0),'    }','}',phpGraph+'::start();'].join('\n');
    }

    const python=target==='python', go=target==='go';
    const slots=(python?'':go?'var ':'private val ')+'muModuleSlots = '+(go?'newMuModuleScope('+factories.length+')':'MuParameterScope('+factories.length+',"module binding")');
    const steps=factories.map(({name},index)=>
        (python?'':'    ')+'muParameterSet(muModuleSlots,'+index+',mu_impl_'+name+'())');
    return [slots,...(python?steps:[go?'func init() {':'private val muModuleInitialized = run {',...steps,'}'])].join('\n');
}

/** Pure API: returns source fragments; never loads or executes the input program. */
export function CompileSource(source, options = {}) {
    return CompileUnit(source, options, []);
}
function withSymbol(name, emit) {
    try { return emit(); }
    catch (error) {
        if (error instanceof Error && Object.isExtensible(error)) error.compilerSymbol ??= name;
        throw error;
    }
}
function CompileUnit(source, options, dependencies, plan) {
    if (typeof source !== 'string' || source.length > 4_000_000) Fail('INVALID_SOURCE');
    let language;
    try { language = ResolveLanguage(options.language ?? 'javascript').id; }
    catch { Fail('UNSUPPORTED_INPUT_LANGUAGE', String(options.language)); }
    if (!['javascript','typescript'].includes(language)) Fail('UNSUPPORTED_INPUT_LANGUAGE', language);
    const selected = ResolveTargets(options.targets ?? ['cs']);
    const moduleBindings = options._moduleAliases || (selected.length===1 && selected[0]==='php') ? [] : null;
    const factories=[];
    const phpClasses=selected.length===1 && selected[0]==='php' ? new Map() : null;
    const analysis = language === 'typescript' ? AnalyzeTypeScript(source, dependencies,moduleBindings,phpClasses) : {javascript: source, methods: [], declarations: []};
    let ast;
    const comments=[];
    try { ast = parse(analysis.javascript, {ecmaVersion: 2022, sourceType: 'module', onComment: comments}); }
    catch (error) { Fail('SOURCE_SYNTAX', error.message); }
    for(const comment of comments) {
        if (/^@(?:CS:|UCS:|ONLY_|NEVER_|END)/.test(comment.value) && !ast.body.some(n=>{const d=n.declaration??n;return d.type==='FunctionDeclaration' && comment.start>=d.start && comment.end<=d.end;})) Fail('COMPILER_PROFILE_FILE_DIRECTIVE','File-level directives are pending; method-level directives retain the legacy API contract.');
    }
    // Restore the checked member signatures after TypeScript erasure.
    const classes=new Map(), starts=[];
    function compileClass(single,graph) {
        const info=phpClasses.get(single.id.name);
        let text=analysis.javascript.slice(single.start,single.end);
        if (info) for (const member of [...single.body.body].reverse()) {
            if (member.computed || !['method','get'].includes(member.kind)) continue;
            const pos=member.value.body.start-single.start;
            const key=(member.static?'static ':'')+(member.key.type==='PrivateIdentifier'?'#':'')+member.key.name;
            text=text.slice(0,pos)+'/*#'+info.results[key]+'*/'+text.slice(pos);
        }
        const artifact=PrepareClassArtifact(text,{target:'php',types:info?.types});
        artifact.metadata.privateMembers=info?.privateMembers;
        return ConvertClass(artifact,{target:'php',phpClasses:classes,classAliases:options._moduleAliases,
            moduleFunctions:portableFunctions,graph});
    }
    const methods = ast.body.flatMap(n => {
        // TypeScript emits this directive for scripts. The module parser is already strict.
        if (n.directive === 'use strict') return [];
        if (n.type === 'ExportNamedDeclaration' && !n.declaration && !n.specifiers.length) return [];
        const node = n.type === 'ExportNamedDeclaration' ? n.declaration : n;
        if (phpClasses && node?.type==='ClassDeclaration' && node.id) return [{name:node.id.name,phpNode:node,slot:factories.length}];
        if(moduleBindings && node?.type==='VariableDeclaration') {
            for(const declaration of node.declarations) {
                if (node.kind==='var' || !declaration.init || declaration.id.type!=='Identifier') Fail('MODULE_INITIALIZATION_UNSUPPORTED');
                if (language==='javascript') {
                    const hint=comments.findLast(c=>c.end<=declaration.id.start &&
                        /^\s*$/.test(source.slice(c.end,declaration.id.start)))?.value;
                    const result=/^#(\w+(?:\[\])?)$/.exec(hint)?.[1] ??
                        (declaration.init.type==='Literal' ? ({number:'double',boolean:'bool',string:'string'})[typeof declaration.init.value] : undefined);
                    if (!result) Fail('MODULE_BINDING_TYPE',declaration.id.name);
                    moduleBindings.push({name:declaration.id.name,result,mutable:node.kind==='let'});
                }
                const index=factories.length, binding=moduleBindings[index];
                if(!binding||binding.name!==declaration.id.name)Fail('MODULE_BINDING_MISMATCH');
                const expression=analysis.javascript.slice(declaration.init.start,declaration.init.end);
                const name='MuModuleFactory'+index;
                const body='function()/*#key*/ {const /*#'+binding.result+'*/ __muModuleValue = ('+expression+');return __muModuleValue;}';
                factories.push({name,source:body,binding:binding.name});
            }
            return [];
        }
        if (node?.type !== 'FunctionDeclaration' || !node.id) Fail('COMPILER_PROFILE_DECLARATION', node?.type ?? n.type);
        const checked = analysis.methods.find(m => m.name === node.id.name);
        if (phpClasses && (checked?.phpAsync || node.async || !checked && UsesPhpRuntime(analysis.javascript.slice(node.start,node.end)))) return [{name:node.id.name,phpAsync:node}];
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
    Object.setPrototypeOf(portableFunctions,null);
    if(moduleBindings && moduleBindings.length!==factories.length)Fail('MODULE_BINDING_MISMATCH');
    for(const [moduleIndex,binding] of (moduleBindings??[]).entries()) {
        const record={...binding,moduleIndex};
        portableFunctions[binding.name]=record;
        for(const [alias,original] of Object.entries(options._moduleAliases ?? {})) {
            if(original===binding.name)portableFunctions[alias]=record;
        }
    }
    const names=Object.keys(portableFunctions);
    if(factories.length && /\b(?:MuModuleFactory\d+|__muModuleValue)\b/.test(source))Fail('MODULE_RESERVED_NAME');
    for(const factory of factories)portableFunctions[factory.name]={factory:true};
    if (selected.includes('php') && new Set(methods.map(m=>m.name.toLowerCase())).size!==methods.length) Fail('PHP_NAME_COLLISION');
    const outputs=selected.map(target=>{
        const phpGraph='MuGraph_'+methods[0].name;
        const classCode=new Map();
        for (const m of methods) if (m.phpNode) {
            let code=withSymbol(m.name, () => compileClass(m.phpNode,phpGraph));
            const start='MuClass_'+m.name+'::initStatic();';
            if ((factories.length || plan?.dependencies.size) && code.endsWith(start)) {
                starts.push({slot:m.slot,code:start,group:plan?.groups.get(m.name)});
                code=code.slice(0,-start.length);
            }
            classCode.set(m,code);
        }
        const convert=method=>{
            if (method.phpNode) return classCode.get(method);
            const lazy=plan?.loaders.get(method.name);
            if (lazy) return EmitPhpLoader(method.name,lazy,phpGraph,portableFunctions,classes);
            if (method.phpAsync) return EmitPhpAsync(method.phpAsync,phpGraph,portableFunctions,classes);
            const linked=classes.size ? PhpClassUses(method.source,classes,options._moduleAliases,portableFunctions) : null;
            return ConvertMethodSource(method.name,linked?.text ?? method.source,{
                ...(target==='php' ? {portableClassReceiver:{fields:[],graph:phpGraph,keys:options._phpGuards?.get(method.name),calls:linked?.calls,members:linked?.members}} : {}),
                target,swiftFunctions:target==='swift'?portableFunctions:undefined,portableGlobalNames:names,portableOptionalParameters:method.optionalParameters,
                ...(['python','kotlin','go','php'].includes(target)?{portableFunctions:linked?.signatures ?? portableFunctions}:{})
            });
        };
        const fragments=methods.map(method=>({name:method.name,source:withSymbol(method.name, () => convert(method))}));
        if(factories.length || plan?.dependencies.size){
            fragments.at(-1).source+='\n\n'+[...(target==='php'?[]:factories.map(convert)),ModuleStartup(target,factories,phpGraph,convert,starts,plan)].join('\n\n');
        }
        return {target,kind:'method-fragments',methods:fragments};
    });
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
    const aliases=Object.create(null), guards=new Map();
    const plan={groups:new Map(),dependencies:new Map(),loaders:new Map()};
    if (options.targets !== undefined) options = {...options, targets: ResolveTargets(options.targets)};
    const bundled=LinkScalarModules(files,aliases,options.targets?.every(t=>['python','kotlin','go','php'].includes(t)),options.targets?.length===1 && options.targets[0]==='php',guards,plan);
    if(bundled !== null) {
        if ((options.targets ?? ['cs']).some(target=>!['python','kotlin','go','php'].includes(target))) Fail('MODULE_TARGET_UNSUPPORTED','Scalar module linking is available only for python, kotlin, go and php.');
        const result=CompileUnit(bundled, {...options, language:'typescript', sourceId:entry,_moduleAliases:aliases,_phpGuards:guards}, [],plan);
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

export { AnalyzeProject, ConvertProject, CompileXXL2JS, ProjectDiagnostic } from "../xxl2js.mjs";
export { DescribeNativeType } from "../native-types.mjs";
