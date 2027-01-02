import { ResolveTarget } from './languages.mjs';
import { EmitPhpClass } from './backends/php-class.mjs';
import { EmitSwiftClass, EmitPreparedSwiftClass } from './backends/swift-class.mjs';
import { EmitReferenceClass } from './backends/reference-class.mjs';
import { CppParameterAttribute } from "./backends/cpp-parameters.mjs";
import { parse } from "acorn";
import { ConvertMethodSource, Fail, Name, Type } from "./source.mjs";
import { CppType, CppParameterType, CppReferenceCollection } from "./cpp-types.mjs";
import { EmitRustClass } from "./backends/rust-class.mjs";
import { EmitJavaClass } from "./backends/java-class.mjs";
import { EmitPortableClass } from './backends/portable-class.mjs';

/** Lower a µVary class artifact. Composition and qualified method ownership stay with µVary. */
export function ConvertClass(_artifact, _options = {}) {
    if (_options.target !== undefined) _options = { ..._options, target: ResolveTarget(_options.target) };
    if (_artifact?.preparedTarget && _artifact.preparedTarget !== _options.target) Fail("PREPARED_TARGET_MISMATCH");
    if (_options.target === 'php') {
        if (!_artifact?.swiftClass?.source) Fail('PORTABLE_SCALAR_PROFILE','Expected a prepared class');
        return EmitPhpClass(_artifact,_options);
    }
    if (['python','kotlin','go'].includes(_options.target)) {
        if (!_artifact?.swiftClass?.source) Fail('PORTABLE_SCALAR_PROFILE', 'Use a prepared ES class for the direct class profile.');
        return EmitPortableClass(_artifact,_options);
    }
    const swift = _options.target === "swift";
    if (swift && _artifact?.plan) Fail("SWIFT_CLASS_COMPOSITION_UNSUPPORTED");
    if (swift && _artifact?.swiftClass) return EmitPreparedSwiftClass(_artifact, _options, ConvertMethodSource, Fail);
    const rust = ["rust", "wasm"].includes(_options.target);
    const nativeReference=!!_options.referenceCompatibility;
    if(nativeReference && _options.target && !["cs","cpp"].includes(_options.target)) Fail("UNSUPPORTED_REFERENCE_TARGET");
    const java = _options.target === "java", reference = rust || java || nativeReference || swift;
    const metadata = _artifact?.metadata;
    if (!metadata || typeof _artifact.annotatedSource !== "string") Fail("INVALID_CLASS_ARTIFACT");
    const className = Name(metadata.className);
    const cpp = _options.target === "cpp";
    const types = { ...metadata.types, ..._options.types };
    const program = parse(_artifact.annotatedSource, { ecmaVersion: 2022, sourceType: "module" });
    const factory = program.body.find(n => n.type === "ExportDefaultDeclaration")?.declaration;
    if (factory?.type !== "FunctionDeclaration") Fail("INVALID_CLASS_ARTIFACT");
    const constructor = factory.body.body.find(n => n.type === "FunctionDeclaration" && n.id.name === className);
    if (!constructor) Fail("INVALID_CLASS_ARTIFACT");
    const fields = new Map(), methods = new Map();
    if(reference)for(const name of metadata.fields??[])fields.set(Name(name),{static:false,value:null,constructor:true});
    const GetName = n => n.computed ? n.property.value : n.property.name;
    const Read = n => _artifact.annotatedSource.slice(n.start, n.end);
    const ConstructorFields = n => {
        if(['FunctionExpression','ArrowFunctionExpression','FunctionDeclaration'].includes(n.type))return;
        if(n.type==='ExpressionStatement'&&n.expression.type==='MemberExpression'&&n.expression.object.type==='ThisExpression'){
            const name=GetName(n.expression);if(typeof name!=='string')Fail('UNSUPPORTED_CONSTRUCTOR');
            if(!fields.has(name))fields.set(name,{static:false,value:null,constructor:true,declaration:true});
        }
        if(n.type==='AssignmentExpression'&&n.left.type==='MemberExpression'&&n.left.object.type==='ThisExpression'){
            const name=GetName(n.left);if(typeof name!=='string')Fail('UNSUPPORTED_CONSTRUCTOR');
            fields.set(name,{static:false,value:null,constructor:true});
        }
        if(n.type==='ReturnStatement'&&n.argument)Fail('UNSUPPORTED_CONSTRUCTOR_RETURN');
        for(const v of Object.values(n))for(const child of Array.isArray(v)?v:[v])if(child?.type)ConstructorFields(child);
    };
    if(reference)ConstructorFields(constructor.body);
    for (const statement of reference?[]:constructor.body.body) {
        const expression = statement.expression;
        const target = expression?.type === "AssignmentExpression" ? expression.left : expression;
        if (target?.type !== "MemberExpression" || target.object.type !== "ThisExpression") Fail("UNSUPPORTED_CONSTRUCTOR");
        fields.set(GetName(target), { static: false, value: expression.type === "AssignmentExpression" ? Read(expression.right) : null });
    }
    for (const statement of factory.body.body) {
        let expression = statement.expression;
        const targets = [];
        while (expression?.type === "AssignmentExpression") {
            targets.push(expression.left); expression = expression.right;
        }
        const prototype = targets.find(t => t.type === "MemberExpression" && t.object.type === "MemberExpression" && t.object.object.name === className && GetName(t.object) === "prototype");
        if (!prototype) continue;
        const name = Name(GetName(prototype));
        const isStatic = targets.some(t => t.object?.name === className);
        // Environment bindings belong to the supplied runtime contract, not to
        // model field declarations. Their JavaScript lookup has no C# meaning.
        if (_artifact.staticBindings?.includes(name) && Read(expression).startsWith("__muEnvironment")) continue;
        if (expression.type === "FunctionExpression") methods.set(name, { static: isStatic, source: Read(expression) });
        else fields.set(name, { ...fields.get(name), static: isStatic, value: Read(expression) });
    }
    // The WJS artifact has already selected its method bodies. Restore originals
    // from the composition plan; imported libraries need their unfiltered sources.
    for (const [name, method] of Object.entries(_artifact.plan?.methods ?? {})) {
        if (methods.has(name)) methods.get(name).source = method.body.source;
    }
    for (const library of Object.values(_options.libraries ?? {})) {
        for (const [name, method] of Object.entries(library.methods ?? {})) {
            if (methods.has(name)) methods.get(name).source = method.body.source;
        }
    }
    // A target library supplies reviewed annotated implementations by qualified
    // method name. Unmatched replacements are errors, never silently ignored.
    for (const [name, source] of Object.entries(_options.targetMethods ?? {})) {
        if (!methods.has(name) || typeof source !== "string") Fail("INVALID_TARGET_METHOD", name);
        methods.get(name).source = source;
    }
    if ((_artifact.plan?.libraries?.length ?? 0) > 0) {
        for (const id of _artifact.plan.libraries) if (!_options.libraries?.[id]) Fail("MISSING_LIBRARY_SOURCE", id);
    }
    // Target-specific field selection cannot be recovered from a WJS constructor.
    // Refuse to silently omit such declarations until a target-neutral artifact is supplied.
    for (const model of Object.values(_artifact.plan?.models ?? {})) {
        for (const table of [model.modelInfo.properties, model.modelInfo.staticProperties]) {
            for (const [name, field] of Object.entries(table ?? {})) {
                if (field.variants?.some(v => ["UCS", "CS", "U2D", "U3D"].includes(v))) Fail("TARGET_FIELD_ARTIFACT_REQUIRED", name);
            }
        }
    }
    const staticMembers = [...new Set([...fields, ...methods].filter(([, value]) => value.static).map(([name]) => name).concat(_artifact.staticBindings ?? []))];
    if(rust&&_options.rustDynamicValues)for(const name of fields.keys())types[name]??='value';
    if(Object.keys(metadata.getters??{}).length&&!rust)Fail('GETTERS_REQUIRE_RUST_TARGET');
    const context = { ..._options, nativeFieldNames: new Set(fields.keys()), preparedBases:metadata.baseClasses??[], preparedGetters:metadata.getters??{}, className, types, rustClassFields: {..._options.rustClassFields,[className]:Object.fromEntries([...fields].filter(([,f])=>!f.static).map(([n])=>[n,types[n]]))}, methodSignatures: metadata.signatures, staticMembers, instanceMethods: [...methods].filter(([, m]) => !m.static).map(([name]) => name), variants: _options.variants ?? (cpp ? ["CPP"] : ["UCS"]) };
    const TargetType = type => cpp ? CppType(type, context) : Type(type);
    const ParameterType = type => cpp ? CppParameterType(type, context) : Type(type);
    const ConvertValue = (value, type) => {
        const result = ConvertMethodSource("Value", "function()/*#" + type + "*/{return " + value + ";}", context);
        return result.slice(result.indexOf("\nreturn ") + 8, result.lastIndexOf(";\n}"));
    };
    const delegates = new Map(Object.entries(metadata.delegates ?? {}));
    for (const [name, signature] of Object.entries(metadata.signatures ?? {})) {
        if (!name.includes("_StaticOn")) continue;
        const suffix = signature.parameters.map(p => p.type + (p.default ? "_" + p.default.toUpperCase().replace(/[.\"]/g, "_") : "")).join("_").toUpperCase();
        delegates.set("METH_" + signature.returnType.toUpperCase() + (suffix ? "_" + suffix : ""), signature);
    }
    for (const dispatch of Object.values(_artifact.plan?.dispatch ?? {})) {
        for (const [name, entry] of Object.entries(dispatch)) {
            if (fields.has(name)) continue;
            const signature = metadata.signatures[entry.method];
            if (signature.parameters.length) Fail("UNSUPPORTED_DISPATCH_SIGNATURE", name);
            const type = "METH_" + signature.returnType.toUpperCase();
            delegates.set(type, signature);
            types[name] = type;
            fields.set(name, { static: false, value: null });
        }
    }
    if(reference) return (swift ? EmitSwiftClass : nativeReference ? EmitReferenceClass : java ? EmitJavaClass : EmitRustClass)({className,constructor,fields,methods,types,context:{...context,javaClassFields:{..._options.javaClassFields,[className]:Object.fromEntries([...fields].filter(([,f])=>!f.static).map(([n])=>[n,types[n]]))},variants:_options.variants??(nativeReference?(cpp?['CPP']:['UCS']):java?['JAVA']:_options.target==='wasm'?['RUST','WASM']:['RUST'])},read:Read,
        convert:(name,source,options)=>{
            try{return ConvertMethodSource(name,_artifact.sourceOrigins?.[name]&&!_options.targetMethods?.[name]?_MatchedSource(_artifact.sourceOrigins[name],source):source,options);}
            catch(error){error.method=name;throw error;}
        },fail:Fail});
    const lines = cpp ? ["#pragma once", '#include "mu_js_runtime.hpp"', ...["algorithm", "cmath", "cstdint", "deque", "functional", "map", "string", "utility", "vector"].map(h => "#include <" + h + ">")]
        : [...new Set(["System", "System.Collections.Generic", ...(metadata.usings ?? []), ...(_options.usings ?? [])])].map(u => "using " + Type(u) + ";");
    lines.push(cpp ? "class " + className + " {\npublic:" : "public partial class " + className + " {");
    for (const [name, signature] of delegates) {
        for (const p of signature.parameters) if (cpp && CppReferenceCollection(p.type, context) && p.default && p.default !== "null") Fail("UNSUPPORTED_CPP_COLLECTION_DEFAULT", p.name);
        const parameters = signature.parameters.map(p => ParameterType(p.type) + " " + Name(p.name) + (p.default ? " = " + (cpp && p.default === "null" ? "nullptr" : p.default) : "")).join(", ");
        if (cpp) {
            const functionType = "std::function<" + TargetType(signature.returnType) + "(" + signature.parameters.map(p => ParameterType(p.type)).join(", ") + ")>";
            lines.push("struct " + Name(name) + " {\n" + functionType + " target;\n" + name + "() = default;\ntemplate<class F> " + name + "(F f) : target(std::move(f)) {}\ntemplate<class F> " + name + "& operator=(F f) { target = std::move(f); return *this; }\n" + TargetType(signature.returnType) + " operator()(" + parameters + ") const { return target(" + signature.parameters.map(p => p.name).join(", ") + "); }\n};");
        } else lines.push("public delegate " + Type(signature.returnType) + " " + Name(name) + "(" + parameters + ");");
    }
    const initializers = [], cppFields = [];
    for (const [name, field] of fields) {
        if (!types[name]) Fail("MISSING_FIELD_TYPE", name);
        const type = Type(types[name]);
        const declaration = (cpp ? (field.static ? "inline static " : "") : "public " + (field.static && !type.startsWith("const ") ? "static " : "")) + TargetType(type) + " " + Name(name);
        const value = field.value === null ? null : ConvertValue(field.value, type.replace(/^const /, ""));
        if (field.static) (cpp ? cppFields : lines).push(declaration + (value === null ? "" : " = " + value) + ";");
        else {
            lines.push(declaration + (cpp ? "{};" : ";"));
            if (value !== null) initializers.push((cpp ? "this->" : "this.") + name + " = " + value + ";");
        }
    }
    const parameters = constructor.params.map(p => (cpp ? CppParameterAttribute(p.name, initializers.join("\n")) : "") + ParameterType(types[p.name]) + " " + Name(p.name));
    lines.push((cpp ? "" : "public ") + className + "(" + parameters.join(", ") + ") {\n" + initializers.join("\n") + "\n}");
    if (cpp) lines.push(className + "(const " + className + "&) = delete;\n" + className + "& operator=(const " + className + "&) = delete;\n" + className + "(" + className + "&&) = delete;\n" + className + "& operator=(" + className + "&&) = delete;");
    for (const [name, method] of methods) {
        try { lines.push(ConvertMethodSource(name, _artifact.sourceOrigins?.[name] && !_options.targetMethods?.[name] ? _MatchedSource(_artifact.sourceOrigins[name], method.source) : method.source, { ...context, static: method.static })); }
        catch (error) { error.method = name; throw error; }
    }
    lines.push(...cppFields, cpp ? "};" : "}");
    return lines.join("\n");
}

function _MatchedSource(_artifact, _source) {
    if (_artifact.text !== _source) Fail("INVALID_SOURCE_ARTIFACT", "Class method source does not match origin.");
    return _artifact;
}
