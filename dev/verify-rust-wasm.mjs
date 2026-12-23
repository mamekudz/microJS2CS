import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { resolve, join } from 'node:path';
import { ConvertMethodSource } from 'gulp-mu-js2cs';
import { methods as numeric } from '../test/fixtures/numeric-cases.mjs';

const output = resolve('build/rust-wasm');
mkdirSync(output, { recursive: true });
const methods = {
    ...Object.fromEntries(Object.entries(numeric).filter(([name]) => name.endsWith('Pure') || name.endsWith('Pair') || name.startsWith('Empty'))),
    Arithmetic: 'function(/*#double*/x)/*#double*/{const /*#double*/y=(x+1)/2;return y*y-x;}',
    Choose: 'function(/*#double*/x)/*#double*/{let /*#double*/y=x;if(x>0){const /*#double*/y=2;return y/x;}return y;}',
    Half: 'function(/*#double*/x)/*#double*/{return x<0?-0:1/2;}',
    Compare: 'function(/*#double*/x)/*#bool*/{return x===x && !(x<0 || x>2);}',
    Huge: 'function(/*#double*/x)/*#double*/{return x<0?1e400:0x20000000000001;}',
    Both: 'function(/*#double*/x)/*#double*/{if(x>0)return 1;else return 2;return 3;}',
    Flip: 'function(/*#bool*/flag)/*#bool*/{return !flag;}',
    match: 'function(/*#double*/mu_js_max,/*#double*/self)/*#double*/{return Math.max(mu_js_max,self);}',
    Unary: 'function(/*#double*/x)/*#double*/{return +x;}'
};
const values = [NaN, Infinity, -Infinity, 0, -0, -0.5, 0.49999999999999994, 1.5, -1.5, Number.MIN_VALUE, -Number.MIN_VALUE, Number.MAX_VALUE, 2 ** 53];
for (let i = 1; i <= 64; i++) values.push((i * 17041 % 10103 - 5000) / 1024);
const cases = [];
for (const [name, source] of Object.entries(methods)) {
    const fn = Function('return (' + source + ')')();
    for (const value of name === 'Flip' ? [false, true] : values) {
        const args = fn.length === 2 ? [value, -value] : fn.length === 1 ? [value] : [];
        cases.push({ name, args, expected: fn(...args) });
    }
}
const Bits = value => {
    if (Number.isNaN(value)) return '7ff8000000000000';
    const buffer = Buffer.alloc(8); buffer.writeDoubleBE(Number(value)); return buffer.toString('hex');
};
const Literal = value => typeof value === 'boolean' ? String(value) : Number.isNaN(value) ? 'f64::NAN' : !Number.isFinite(value) ? (value < 0 ? 'f64::NEG_INFINITY' : 'f64::INFINITY') : Object.is(value, -0) ? '-0.0_f64' : String(value) + '_f64';
const rust = Object.entries(methods).map(([name, source]) => ConvertMethodSource(name, source, { target: 'rust' })).join('\n');
const wasm = Object.entries(methods).map(([name, source]) => ConvertMethodSource(name, source, { target: 'wasm' })).join('\n');
writeFileSync(join(output, 'native.rs'), rust + '\nfn main(){\n' + cases.map(c => {
    const call = 'mu_' + c.name + '(' + c.args.map(Literal).join(', ') + ')';
    return 'let value = ' + (typeof c.expected === 'boolean' ? 'if ' + call + ' {1.0_f64} else {0.0_f64}' : call) + '; println!("{:016x}", if value.is_nan(){0x7ff8000000000000_u64}else{value.to_bits()});';
}).join('\n') + '\n}');
writeFileSync(join(output, 'module.rs'), wasm);
const Run = (exe, args) => execFileSync(exe, args, { cwd: output, encoding: 'utf8', windowsHide: true, timeout: 120000 });
const Build = (name, args) => {
    try { writeFileSync(join(output, name + '-build.log'), Run('rustc', args)); }
    catch (error) { writeFileSync(join(output, name + '-build.log'), String(error.stdout) + String(error.stderr)); throw error; }
};
Build('native', ['--edition=2024', '-Dwarnings', '-C', 'opt-level=2', 'native.rs', '-o', 'native.exe']);
const native = Run(join(output, 'native.exe'), []).trim().split(/\r?\n/);
assert.deepEqual(native, cases.map(c => Bits(c.expected)), 'native Rust matches JavaScript');
Build('wasm', ['--edition=2024', '-Dwarnings', '-C', 'opt-level=2', '--target', 'wasm32-unknown-unknown', '--crate-type', 'cdylib', 'module.rs', '-o', 'module.wasm']);
const binary = readFileSync(join(output, 'module.wasm'));
assert.ok(WebAssembly.validate(binary));
const module = await WebAssembly.compile(binary);
assert.deepEqual(WebAssembly.Module.imports(module), [], 'scalar Wasm module needs no host imports');
const instance = await WebAssembly.instantiate(module, {});
for (const c of cases) assert.equal(Bits(instance.exports['mu_' + c.name](...c.args.map(Number))), Bits(c.expected), 'Wasm ' + c.name + ' ' + c.args);
for (const value of [0, 1, -1, 2]) assert.equal(instance.exports.mu_Flip(value), Number(!value));
const acceptance = { status: 'passed', rustc: Run('rustc', ['--version']).trim(), node: process.version, observationsPerTarget: cases.length, wasmExtraBoolAbiCases: 4, wasmBytes: binary.length, nativeFlags: '--edition=2024 -Dwarnings -C opt-level=2', wasmTarget: 'wasm32-unknown-unknown', wasmRuntime: 'Node WebAssembly', imports: [], comparison: 'binary64 bits with canonical NaN; signed zero retained', browser: 'not run', classArtifacts: 'not implemented' };
writeFileSync(join(output, 'acceptance.json'), JSON.stringify(acceptance, null, 2));
console.log(`Rust and actual WebAssembly: ${cases.length} observations each match JavaScript; four additional Wasm bool ABI cases passed.`);
