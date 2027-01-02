// Node-only. All source, conversion options and the compiler are trusted build inputs.
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { ConvertClass, ConvertMethodSource, RustRuntimeSource } from './index.mjs';

const run = promisify(execFile);
const target = 'wasm32-unknown-unknown';
const hash = data => createHash('sha256').update(data).digest('hex');
const limits = ['maxBytes', 'requiredExports', 'allowedExports', 'allowedImports'];
const compileKeys = [...limits, 'rustc', 'optimization', 'timeoutMs'];
const kinds = ['function', 'memory', 'global', 'table', 'tag'];

function fail(code, message, cause) {
    throw Object.assign(new Error(message, { cause }), { code });
}
function check(condition, message) {
    if (!condition) fail('WASM_OPTIONS', message);
}
function options(value, keys) {
    check(value && typeof value === 'object' && !Array.isArray(value), 'Expected build options');
    for (const name of Object.keys(value)) check(keys.includes(name), 'Unknown option: ' + name);
}
const isName = s => typeof s === 'string' && s.length > 0;
function policy(input) {
    const { maxBytes = 64 * 1024 * 1024, requiredExports = [], allowedExports, allowedImports = [] } = input;
    check(Number.isSafeInteger(maxBytes) && maxBytes > 0, 'Invalid maxBytes');
    for (const names of [requiredExports, allowedExports === undefined ? [] : allowedExports]) {
        check(Array.isArray(names) && names.every(isName), 'Expected export names');
    }
    check(Array.isArray(allowedImports) && allowedImports.every(i =>
        isName(i?.module) && isName(i.name) && kinds.includes(i.kind)), 'Expected import descriptors');
    return { maxBytes, requiredExports, allowedExports, allowedImports };
}
function sizeCheck(bytes, maxBytes) {
    if (bytes > maxBytes) fail('WASM_SIZE', 'Module exceeds ' + maxBytes + ' bytes: ' + bytes);
}

// Compile for validation only. Never instantiate or execute a module during inspection.
export function InspectWasm(bytes, input = {}) {
    options(input, limits);
    const { maxBytes, requiredExports, allowedExports, allowedImports } = policy(input);
    check(bytes instanceof Uint8Array, 'Expected Uint8Array');
    sizeCheck(bytes.byteLength, maxBytes);
    let module;
    try { module = new WebAssembly.Module(bytes); }
    catch (cause) { fail('WASM_INVALID', 'Invalid WebAssembly module', cause); }
    for (const section of ['name', 'sourceMappingURL', 'external_debug_info', '.debug_info', '.debug_line']) {
        if (WebAssembly.Module.customSections(module, section).length) fail('WASM_DEBUG', 'Unexpected section: ' + section);
    }
    const imports = WebAssembly.Module.imports(module);
    const exports = WebAssembly.Module.exports(module);
    for (const entry of imports) {
        if (!allowedImports.some(i => i.module === entry.module && i.name === entry.name && i.kind === entry.kind))
            fail('WASM_IMPORT', 'Unexpected import: ' + entry.module + '.' + entry.name);
    }
    for (const name of requiredExports) {
        if (!exports.some(e => e.name === name)) fail('WASM_MISSING_EXPORT', 'Missing export: ' + name);
    }
    if (allowedExports) for (const entry of exports) {
        if (!allowedExports.includes(entry.name)) fail('WASM_EXPORT', 'Unexpected export: ' + entry.name);
    }
    return { bytes: bytes.byteLength, sha256: hash(bytes), imports, exports };
}

// Complete Rust crate source may include!("runtime.rs") from this package.
export async function CompileWasm(source, input = {}) {
    options(input, compileKeys);
    const checks = policy(input);
    const { rustc = 'rustc', optimization = 2, timeoutMs = 240000 } = input;
    check(typeof source === 'string' && source.trim(), 'Expected Rust source');
    check(isName(rustc), 'Expected rustc executable');
    check([0, 1, 2, 3, 's', 'z'].includes(optimization), 'Invalid optimization');
    check(Number.isInteger(timeoutMs) && timeoutMs > 0 && timeoutMs <= 2147483647, 'Invalid timeoutMs');
    const [runtime, pkg] = await Promise.all([readFile(RustRuntimeSource), readFile(new URL('../package.json', import.meta.url), 'utf8')]);
    const cwd = await mkdtemp(join(tmpdir(), 'mu-js2xxl-'));
    const execute = async args => {
        try {
            return (await run(rustc, args, { cwd, windowsHide: true, timeout: timeoutMs, maxBuffer: 4194304 })).stdout.trim();
        } catch (cause) {
            if (cause.code === 'ENOENT') fail('WASM_COMPILER', 'Could not find rustc', cause);
            if (cause.killed) fail('WASM_TIMEOUT', 'rustc timed out', cause);
            fail('WASM_COMPILE', cause.stderr || 'rustc failed', cause);
        }
    };
    try {
        const compiler = await execute(['--version']);
        await writeFile(join(cwd, 'runtime.rs'), runtime);
        await writeFile(join(cwd, 'module.rs'), source);
        await execute(['--edition=2024', '-Dwarnings', '-C', 'opt-level=' + optimization,
            '-C', 'strip=symbols', '--target', target, '--crate-type', 'cdylib', 'module.rs', '-o', 'module.wasm']);
        const file = join(cwd, 'module.wasm');
        sizeCheck((await stat(file)).size, checks.maxBytes);
        const bytes = await readFile(file);
        const report = { schema: 1, converter: JSON.parse(pkg).version, compiler, target, optimization,
            sourceSha256: hash(source), runtimeSha256: hash(runtime), ...InspectWasm(bytes, checks) };
        return { bytes, report };
    } finally {
        await rm(cwd, { recursive: true, force: true, maxRetries: 3 });
    }
}

export async function BuildWasm(input) {
    options(input, [...compileKeys, 'methods', 'classes', 'hostSource', 'options', 'runtime']);
    const { methods = [], classes = [], hostSource = '', options: shared = {}, runtime = true, ...compile } = input;
    check(Array.isArray(methods) && Array.isArray(classes) && (methods.length || classes.length), 'Expected methods or classes');
    check(typeof hostSource === 'string' && typeof runtime === 'boolean', 'Invalid hostSource or runtime');
    const context = { rustCompatibility: true, ...shared, target: 'wasm' };
    const parts = [runtime ? 'include!("runtime.rs");' : '', hostSource];
    const names = new Set();
    for (const method of methods) {
        options(method, ['name','source','options']);
        check(isName(method.name) && !names.has(method.name), 'Invalid or duplicate method: ' + method.name);
        names.add(method.name);
        parts.push(ConvertMethodSource(method.name, method.source, { ...context, ...method.options, target: 'wasm' }));
    }
    for (const artifact of classes) parts.push(ConvertClass(artifact, context));
    return CompileWasm(parts.join('\n'), compile);
}
