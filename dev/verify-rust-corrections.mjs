import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { resolve, join } from 'node:path';
import { ConvertMethodSource, ConvertClass, RustRuntimeSource } from 'gulp-mu-js2xxl';
import { PrepareClassArtifact } from 'gulp-mu-js2xxl/class';
import { correctionClasses, correctionCases, correctionThrows, CorrectionOracle } from '../test/fixtures/rust-corrections-cases.mjs';
const root = resolve('build/rust-corrections'); mkdirSync(root, { recursive: true }); copyFileSync(RustRuntimeSource, join(root, 'runtime.rs'));
const oracle = CorrectionOracle();
for (const source of Object.values(correctionThrows)) assert.throws(() => Function('return (' + source + ')()')());
const comparisons = [];
for (const target of ['rust', 'wasm']) {
    const options = { target, rustCompatibility: true, rustClosures: true, rustDynamicValues: true, rustInstanceTypes: Object.keys(correctionClasses) };
    let code = Object.values(correctionClasses).map(source => ConvertClass(PrepareClassArtifact(source, { bases: correctionClasses }), options)).join('\n');
    code += correctionCases.map(c => ConvertMethodSource(c.name, c.source, options)).join('\n');
    code += Object.entries(correctionThrows).map(([name, source]) => ConvertMethodSource(name, source, options)).join('\n');
    const main = target === 'rust' ? 'fn main(){use std::io::Write;let mut file=std::fs::File::create("native.bin").unwrap();' + correctionCases.map(c => '{let value=mu_js::json_stringify(mu_' + c.name + '()).unwrap();let mu_js::Value::Text(units)=value else{panic!("text")};file.write_all(&(units.len() as u32).to_le_bytes()).unwrap();for unit in units.iter(){file.write_all(&unit.to_le_bytes()).unwrap();}}').join('') + 'std::panic::set_hook(Box::new(|_|{}));' + Object.keys(correctionThrows).map(name => 'assert!(std::panic::catch_unwind(mu_' + name + ').is_err());').join('') + 'mu_js::collect_cycles();assert_eq!(mu_js::gc_live_nodes(),0);}' : '';
    writeFileSync(join(root, target + '.rs'), 'include!("runtime.rs");\n' + code + main);
    try { execFileSync('rustc', ['--edition=2024', '-Dwarnings', '-C', 'opt-level=2', target + '.rs', '-o', target === 'rust' ? 'native.exe' : 'module.wasm', ...(target === 'wasm' ? ['--target', 'wasm32-unknown-unknown', '--crate-type', 'cdylib'] : [])], { cwd: root, windowsHide: true, stdio: 'pipe' }); }
    catch (error) { writeFileSync(join(root, 'build.log'), String(error.stderr)); throw error; }
}
execFileSync(join(root, 'native.exe'), [], { cwd: root, windowsHide: true });
const native = readFileSync(join(root, 'native.bin')), wasm = readFileSync(join(root, 'module.wasm'));
const { instance } = await WebAssembly.instantiate(wasm, {}), api = instance.exports; let offset = 0;
for (const [i, fixture] of correctionCases.entries()) {
    const length = native.readUInt32LE(offset); offset += 4;
    assert.equal(native.subarray(offset, offset + length * 2).toString('utf16le'), oracle[i], fixture.name + ' native'); offset += length * 2;
    const value = api['mu_' + fixture.name](), json = api.mu_json_stringify(value); assert.ok(json);
    let result = ''; for (let j = 0; j < api.mu_value_length(json); j++) result += String.fromCharCode(api.mu_text_unit(json, j));
    assert.equal(result, oracle[i], fixture.name + ' WASM'); comparisons.push({ name: fixture.name, expectedJson: oracle[i], wasmJson: result, native: 'passed' }); api.mu_handle_release(json); api.mu_handle_release(value); api.mu_collect_cycles();
}
assert.equal(api.mu_gc_live_nodes(), 0);
for (const name of Object.keys(correctionThrows)) {
    const { instance: fresh } = await WebAssembly.instantiate(wasm, {});
    assert.throws(() => fresh.exports['mu_' + name](), WebAssembly.RuntimeError, name);
}
const report = { status: 'passed', casesPerTarget: correctionCases.length, throwsPerTarget: Object.keys(correctionThrows).length, targets: ['rust', 'wasm'], liveNodes: 0, comparisons, runtimeErrors: Object.keys(correctionThrows) };
writeFileSync(join(root, 'acceptance.json'), JSON.stringify(report, null, 2)); console.log(JSON.stringify({ ...report, comparisons: undefined }));
