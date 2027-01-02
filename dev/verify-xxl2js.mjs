import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { BuildWasm } from 'gulp-mu-js2xxl/wasm';
import { ConvertMethodSource } from 'gulp-mu-js2xxl';

const input=process.argv[2] ?? '../microXXL2JS/src/index.mjs';
const { compileSource }=await import(pathToFileURL(resolve(input)).href);
const types=['int','uint','double','bool','string'];
const methods=types.map((type,i)=>`public static ${type} Keep${i}(${type} value) => value;`);
const source=`public static class Demo {
    ${methods.join('\n    ')}
    public static double Twice(double value) => value * 2.0;
}`;
const {outputs}=compileSource(source,{language:'cs'});
assert.ok(outputs.some(o=>o.target==='typescript' && o.code.includes('Twice')));
const js=outputs.find(o=>o.target==='javascript').code;
const api=await import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'));
for (const [i,type] of types.entries()) {
    const name='Keep'+i;
    assert.ok(ConvertMethodSource(name,api[name].toString()).includes(`${type} ${name}(${type} value)`));
}
const {bytes}=await BuildWasm({
    runtime:false,options:{rustCompatibility:false},
    methods:[{name:'Twice',source:api.Twice.toString()}],requiredExports:['mu_Twice']
});
const {instance}=await WebAssembly.instantiate(bytes);
for (const x of [-4,0,3.5,1024]) {
    assert.equal(api.Twice(x),2*x);
    assert.equal(instance.exports.mu_Twice(x),2*x);
}
console.log(JSON.stringify({types,wasmBytes:bytes.length,inputs:4,status:'passed'}));
