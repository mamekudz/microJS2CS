import { readFileSync } from 'node:fs';
import { ConvertMethodSource, ConvertClass, JavaRuntimeSource, RustRuntimeSource } from './index.mjs';

function Validate({ methods = {}, classes = [], options = {} } = {}) {
    if (!methods || typeof methods !== 'object' || Array.isArray(methods) || !Array.isArray(classes)) throw new TypeError('Invalid binding manifest');
    const names = new Set();
    for (const name of [...Object.keys(methods), ...classes.map(c => c?.metadata?.className)]) {
        if (typeof name !== 'string' || !/^[A-Za-z][A-Za-z0-9_]*$/.test(name) || names.has(name)) throw new TypeError('Invalid or duplicate binding name');
        names.add(name);
    }
    // Internal emitter names and target overrides would break the generated dispatch ABI.
    for (const key of ['target', 'rustCompatibility', 'rustInternal', 'rustValueName', 'rustExportName', 'rustReceiver', 'javaInternal', 'javaValueName', 'javaExportName', 'javaReceiver', 'referenceCompatibility']) {
        if (key in options) throw new TypeError('Binding generator owns option: ' + key);
    }
    return { methods, classes, options };
}

/** Generate a Java host class and a Kotlin/JVM facade. No Kotlin source emitter. */
export function GenerateJvmBindings(_manifest = {}) {
    const { methods, classes, options } = Validate(_manifest);
    const className = _manifest.className ?? 'GeneratedCore';
    if (!/^[A-Z][A-Za-z0-9_]*$/.test(className) || ['MuJs', 'String', 'Object', 'System'].includes(className)) throw new TypeError('Invalid JVM host class name');
    const packageName = _manifest.packageName ?? '';
    const reserved = new Set('abstract assert boolean break byte case catch char class const continue default do double else enum extends final finally float for goto if implements import instanceof int interface long native new package private protected public return short static strictfp super switch synchronized this throw throws transient try void volatile while true false null as fun in is object typealias typeof val var when by constructor delegate dynamic field file get init param property receiver set setparam where actual annotation companion crossinline data expect external infix inline inner internal lateinit noinline open operator out override reified suspend tailrec vararg'.split(' '));
    if (typeof packageName !== 'string' || (packageName && packageName.split('.').some(p => !/^[a-z][a-z0-9_]*$/.test(p) || reserved.has(p)))) throw new TypeError('Invalid JVM package name');
    const javaPackage = packageName ? 'package ' + packageName + ';\n' : '';
    const kotlinPackage = packageName ? 'package ' + packageName + '\n' : '';
    const context = { ...options, target: 'java' };
    const members = Object.entries(methods).map(([name, source]) => ConvertMethodSource(name, source, context));
    members.push(...classes.map(c => ConvertClass(c, context)));
    const calls = Object.keys(methods).map(name => `        ${JSON.stringify(name)} -> ${className}.mu_${name}_value(MuJs.UNDEFINED, *args)`);
    const constructors = classes.map(c => `        ${JSON.stringify(c.metadata.className)} -> ${className}.mu_${c.metadata.className}_new_value(*args)`);
    return {
        className,
        javaSource: javaPackage + `public final class ${className} {\nprivate ${className}() {}\n${members.join('\n')}\n}\n`,
        kotlinSource: kotlinPackage + `/** JVM facade; values retain Java runtime identity and ownership. */
object ${className}Kotlin {
    fun call(name: String, vararg args: MuJs.Value): MuJs.Value = when (name) {
${calls.join('\n')}
        else -> throw IllegalArgumentException("Unknown generated function: " + name)
    }
    fun create(name: String, vararg args: MuJs.Value): MuJs.Value = when (name) {
${constructors.join('\n')}
        else -> throw IllegalArgumentException("Unknown generated class: " + name)
    }
    fun method(owner: MuJs.Value, name: String, vararg args: MuJs.Value): MuJs.Value = owner.get(MuJs.text(name)).call(*args)
}
`,
        runtimeSource: JavaRuntimeSource,
        runtimeJavaSource: javaPackage + readFileSync(JavaRuntimeSource, 'utf8')
    };
}

/** Shared Rust dispatch generation; each host selects its own transport ABI. */
function GenerateRustBindingSource(_manifest, bridgeName) {
    const { methods, classes, options } = Validate(_manifest);
    const context = { rustClosures: true, rustDynamicValues: true, ...options, target: 'rust', rustCompatibility: true };
    const members = Object.entries(methods).map(([name, source]) => ConvertMethodSource(name, source, { ...context, rustInternal: true }));
    members.push(...classes.map(c => ConvertClass(c, context)));
    const functions = Object.keys(methods).map(name => `${JSON.stringify(name)} => Ok(mu_${name}_value(mu_js::Value::Undefined,args)),`).join('\n');
    const constructors = classes.map(c => `${JSON.stringify(c.metadata.className)} => Ok(mu_${c.metadata.className}_new_value(args)),`).join('\n');
    const dispatch = `fn mu_binding_call(name:&str,args:Vec<mu_js::Value>)->Result<mu_js::Value,String>{match name{${functions}_=>Err("Unknown generated function".into())}}
fn mu_binding_create(name:&str,args:Vec<mu_js::Value>)->Result<mu_js::Value,String>{match name{${constructors}_=>Err("Unknown generated class".into())}}`;
    return '#![allow(unused_variables)]\n#[cfg(not(panic="unwind"))] compile_error!("Native bindings require panic=unwind");\n' + readFileSync(RustRuntimeSource, 'utf8') + '\n' + members.join('\n') + '\n' + dispatch + '\n' + readFileSync(new URL('./runtime/' + bridgeName + '/bridge.rs', import.meta.url), 'utf8');
}

/** Generate a Rust cdylib and a Python ctypes client. Compilation is caller-owned. */
export function GeneratePythonBindings(_manifest = {}) {
    return {
        rustSource: GenerateRustBindingSource(_manifest, 'python'),
        pythonSource: readFileSync(new URL('./runtime/python/mu_native.py', import.meta.url), 'utf8'),
        abiVersion: 1
    };
}

function GenerateNativeBindings(_manifest) {
    return {
        rustSource: GenerateRustBindingSource(_manifest, 'native'),
        headerSource: readFileSync(new URL('./runtime/native/mu_native.h', import.meta.url), 'utf8'),
        abiVersion: 1
    };
}

/** Generate a synchronous, thread-affine Swift facade over the native Rust core. */
export function GenerateSwiftBindings(_manifest = {}) {
    return {
        ...GenerateNativeBindings(_manifest),
        swiftSource: readFileSync(new URL('./runtime/native/MuNative.swift', import.meta.url), 'utf8'),
        moduleMapSource: 'module MuNativeABI { header "mu_native.h" export * }\n'
    };
}

/** Generate a Go/cgo facade with a dedicated locked OS thread per core. */
export function GenerateGoBindings(_manifest = {}) {
    const packageName = _manifest.packageName ?? 'munative';
    const reserved = new Set('break default func interface select case defer go map struct chan else goto package switch const fallthrough if range type continue for import return var _'.split(' '));
    if (typeof packageName !== 'string' || !/^[a-z][a-z0-9_]*$/.test(packageName) || reserved.has(packageName)) throw new TypeError('Invalid Go package name');
    return {
        ...GenerateNativeBindings(_manifest),
        packageName,
        goSource: readFileSync(new URL('./runtime/native/mu_native.go', import.meta.url), 'utf8').replace('package munative', 'package ' + packageName)
    };
}
