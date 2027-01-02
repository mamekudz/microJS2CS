import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { GenerateKey, EncryptBytes, DecryptBytes } from 'gulp-mu-js2xxl/node';
import { BuildWasm, CompileWasm, InspectWasm } from 'gulp-mu-js2xxl/wasm';
import { PrepareClassArtifact } from 'gulp-mu-js2xxl/class';

const pkg = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));
const scalar = {
    runtime: false, options: { rustCompatibility: false }, optimization: 's',
    methods: [{ name: 'Twice', source: 'function(/*#double*/x)/*#double*/{return 2*x;}' }],
    requiredExports: ['mu_Twice'], maxBytes: 4096
};
const host = '#[link(wasm_import_module="env")] unsafe extern "C" { fn seed()->u32; }\n' +
    '#[unsafe(no_mangle)] pub extern "C" fn read_seed()->u32 { unsafe {seed()} }';
const allowedImports = [{ module: 'env', name: 'seed', kind: 'function' }];
const [a, b, game] = await Promise.all([
    BuildWasm(scalar),
    CompileWasm(host, { allowedImports, requiredExports: ['read_seed'] }),
    BuildWasm({
        options: { rustDynamicValues: true, rustClosures: true, rustInstanceTypes: ['Counter'] },
        classes: [PrepareClassArtifact('class Counter { constructor(n){this.n=n;} next(){this.n++;return this.n;} }')],
        methods: [
            { name: 'Step', source: 'function(){const c=new Counter(2);return c.next();}' },
            { name: 'Search', source: 'function(){const o={items:[1,2]};return o.items?.includes(2);}' },
            { name: 'Internal', source: 'function(){return 1;}', options: { rustInternal: true } }
        ],
        hostSource: '#[unsafe(no_mangle)] pub extern "C" fn host_version()->u32 { 42 }',
        requiredExports: ['mu_Step', 'mu_Search', 'host_version', 'mu_handle_release']
    })
]);
for (const { bytes, report } of [a,b,game]) {
    assert.equal(report.converter, pkg.version);
    assert.match(report.compiler, /^rustc /);
    assert.equal(report.bytes, bytes.length);
    assert.equal(report.sha256, createHash('sha256').update(bytes).digest('hex'));
    assert.match(report.sourceSha256, /^[a-f0-9]{64}$/);
    assert.equal(report.runtimeSha256, a.report.runtimeSha256);
}
assert.equal((await WebAssembly.instantiate(a.bytes)).instance.exports.mu_Twice(3.5), 7);
assert.equal((await WebAssembly.instantiate(b.bytes, {env:{seed:()=>17}})).instance.exports.read_seed(),17);
assert.deepEqual(b.report.imports, allowedImports);
assert.throws(()=>InspectWasm(b.bytes), {code:'WASM_IMPORT'});
assert.throws(()=>InspectWasm(b.bytes,{allowedImports:[{...allowedImports[0],kind:'memory'}]}), {code:'WASM_IMPORT'});
// Check the public packaging boundary without writing a key or plaintext module.
const metadata = { keyId:'test', packageId:'core.wasm', release:pkg.version, contentType:'application/wasm' };
const key = GenerateKey();
let clear;
try {
    const encrypted = await EncryptBytes(game.bytes,{key,metadata});
    await assert.rejects(DecryptBytes(encrypted,{key,expected:{...metadata,release:'other'}}));
    clear = (await DecryptBytes(encrypted,{key,expected:metadata})).bytes;
    assert.equal(InspectWasm(clear).sha256,game.report.sha256);
} finally { key.fill(0); }
const api = (await WebAssembly.instantiate(clear)).instance.exports;
clear.fill(0);
assert.equal(api.host_version(),42);
assert.equal(api.mu_Internal,undefined);
const value = api.mu_Step(), found = api.mu_Search();
assert.equal(api.mu_number_get(value),3);
assert.equal(api.mu_bool_get(found),1);
api.mu_handle_release(value); api.mu_handle_release(found); api.mu_collect_cycles();
assert.throws(()=>InspectWasm(game.bytes,{allowedExports:['mu_Step']}), {code:'WASM_EXPORT'});
await assert.rejects(BuildWasm({...scalar,maxBytes:8}), {code:'WASM_SIZE'});
await assert.rejects(BuildWasm({...scalar,requiredExports:['not_present']}), {code:'WASM_MISSING_EXPORT'});
await assert.rejects(CompileWasm('compile_error!("test");'), {code:'WASM_COMPILE'});
console.log(JSON.stringify({status:'passed',version:pkg.version,compiler:a.report.compiler,
    sizes:[a,b,game].map(r=>r.report.bytes), exports:game.report.exports.length}));
