import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { resolve, join } from 'node:path';
import { ConvertMethodSource } from 'gulp-mu-js2xxl';
import { methods as numeric } from '../test/fixtures/numeric-cases.mjs';
import { int32Values, seeds, sfc as referenceSfc } from '../test/fixtures/numeric-cases.mjs';
import { methods as stateMethods, sfc } from '../test/fixtures/rust-state-cases.mjs';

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
Object.assign(methods,stateMethods,{Sfc:sfc});
for(const [name,source] of Object.entries(stateMethods)) {
    const fn=Function('return ('+source+')')();
    const inputs=['While','For','Do','Nested','NoTest'].includes(name)?[0,1,2,7,10]:name==='BoolAssign'?[false,true]:name==='Int32'?int32Values:values;
    for(const value of inputs) for(const second of fn.length===2?[0,1,31,32,-1,33.9,NaN,Infinity,-Infinity,4294967297]:[undefined]) {
        const args=fn.length===2?[value,second]:[value];
        cases.push({name,args,expected:fn(...args)});
    }
}
const jsSfc=Function('return ('+sfc+')')();
for(const seed of seeds) for(const count of [0,1,2,31,1000]) for(let slot=0;slot<5;slot++) {
    const args=[...seed,count,slot];cases.push({name:'Sfc',args,expected:jsSfc(...args)});
}
const streamCount=1_000_000, expectedStream=Buffer.alloc(seeds.length*streamCount*8);
let streamOffset=0;
const reference=Function('Emit','return ('+referenceSfc+')')(value=>{expectedStream.writeDoubleLE(value,streamOffset);streamOffset+=8;});
for(const seed of seeds) reference(...seed,streamCount);
writeFileSync(join(output,'sfc-javascript.bin'),expectedStream);
const Bits = value => {
    if (Number.isNaN(value)) return '7ff8000000000000';
    const buffer = Buffer.alloc(8); buffer.writeDoubleBE(Number(value)); return buffer.toString('hex');
};
const Literal = value => typeof value === 'boolean' ? String(value) : Number.isNaN(value) ? 'f64::NAN' : !Number.isFinite(value) ? (value < 0 ? 'f64::NEG_INFINITY' : 'f64::INFINITY') : Object.is(value, -0) ? '-0.0_f64' : String(value) + '_f64';
const rust = Object.entries(methods).map(([name, source]) => ConvertMethodSource(name, source, { target: 'rust' })).join('\n');
const wasm = Object.entries(methods).map(([name, source]) => ConvertMethodSource(name, source, { target: 'wasm' })).join('\n');
const methodNames=Object.keys(methods), inputs=Buffer.alloc(cases.length*52);
cases.forEach((c,i)=>{inputs.writeUInt32LE(methodNames.indexOf(c.name),i*52);for(let j=0;j<6;j++)inputs.writeDoubleLE(Number(c.args[j]??0),i*52+4+j*8);});
writeFileSync(join(output,'inputs.bin'),inputs);
const dispatch=methodNames.map((name,id)=>{
    const sample=cases.find(c=>c.name===name);
    const args=sample.args.map((v,i)=>'args['+i+']'+(typeof v==='boolean'?' != 0.0':'')).join(',');
    const call='mu_'+name+'('+args+')';
    return id+' => '+(typeof sample.expected==='boolean'?'if '+call+' {1.0_f64} else {0.0_f64}':call)+',';
}).join('\n');
writeFileSync(join(output, 'native.rs'), rust + `
fn main(){
let inputs=std::fs::read("inputs.bin").unwrap();
for chunk in inputs.chunks_exact(52) {
    let id=u32::from_le_bytes(chunk[0..4].try_into().unwrap());
    let mut args=[0.0_f64;6];
    for (j,arg) in args.iter_mut().enumerate(){*arg=f64::from_le_bytes(chunk[4+j*8..12+j*8].try_into().unwrap());}
    let value=match id {${dispatch} _ => panic!("Invalid case")};
    println!("{:016x}",if value.is_nan(){0x7ff8000000000000_u64}else{value.to_bits()});
}
use std::io::Write;
let mut stream=std::io::BufWriter::new(std::fs::File::create("sfc-native.bin").unwrap());
for seed in [${seeds.map(seed=>'['+seed.map(Literal).join(',')+']').join(',')}] {
    let [mut a,mut b,mut c,mut d]=seed;
    for _ in 0..${streamCount} {
        let next_a=mu_Sfc(a,b,c,d,1.0,0.0);
        let next_b=mu_Sfc(a,b,c,d,1.0,1.0);
        let next_c=mu_Sfc(a,b,c,d,1.0,2.0);
        let next_d=mu_Sfc(a,b,c,d,1.0,3.0);
        let value=mu_Sfc(a,b,c,d,1.0,4.0);
        stream.write_all(&value.to_bits().to_le_bytes()).unwrap();
        a=next_a;b=next_b;c=next_c;d=next_d;
    }
}
stream.flush().unwrap();
}`);
writeFileSync(join(output, 'module.rs'), wasm);
const Run = (exe, args) => execFileSync(exe, args, { cwd: output, encoding: 'utf8', windowsHide: true, timeout: 120000 });
const Build = (name, args) => {
    try { writeFileSync(join(output, name + '-build.log'), Run('rustc', args)); }
    catch (error) { writeFileSync(join(output, name + '-build.log'), String(error.stdout) + String(error.stderr)); throw error; }
};
Build('native', ['--edition=2024', '-Dwarnings', '-C', 'opt-level=2', 'native.rs', '-o', 'native.exe']);
const native = Run(join(output, 'native.exe'), []).trim().split(/\r?\n/);
assert.deepEqual(native, cases.map(c => Bits(c.expected)), 'native Rust matches JavaScript');
assert.ok(readFileSync(join(output,'sfc-native.bin')).equals(expectedStream),'all native sfc32 stream bits match JavaScript');
Build('wasm', ['--edition=2024', '-Dwarnings', '-C', 'opt-level=2', '--target', 'wasm32-unknown-unknown', '--crate-type', 'cdylib', 'module.rs', '-o', 'module.wasm']);
const binary = readFileSync(join(output, 'module.wasm'));
assert.ok(WebAssembly.validate(binary));
const module = await WebAssembly.compile(binary);
assert.deepEqual(WebAssembly.Module.imports(module), [], 'scalar Wasm module needs no host imports');
const instance = await WebAssembly.instantiate(module, {});
for (const c of cases) assert.equal(Bits(instance.exports['mu_' + c.name](...c.args.map(Number))), Bits(c.expected), 'Wasm ' + c.name + ' ' + c.args);
for (const value of [0, 1, -1, 2]) assert.equal(instance.exports.mu_Flip(value), Number(!value));
let streamIndex=0;
for(const seed of seeds) {
    let [a,b,c,d]=seed;
    for(let i=0;i<streamCount;i++) {
        const nextA=instance.exports.mu_Sfc(a,b,c,d,1,0),nextB=instance.exports.mu_Sfc(a,b,c,d,1,1),nextC=instance.exports.mu_Sfc(a,b,c,d,1,2),nextD=instance.exports.mu_Sfc(a,b,c,d,1,3);
        const value=instance.exports.mu_Sfc(a,b,c,d,1,4);
        assert.ok(Object.is(value,expectedStream.readDoubleLE(streamIndex++*8)),'Wasm sfc32 stream observation '+streamIndex);
        a=nextA;b=nextB;c=nextC;d=nextD;
    }
}
const acceptance = { status: 'passed', rustc: Run('rustc', ['--version']).trim(), node: process.version, observationsPerTarget: cases.length, wasmExtraBoolAbiCases: 4, wasmBytes: binary.length, nativeFlags: '--edition=2024 -Dwarnings -C opt-level=2', wasmTarget: 'wasm32-unknown-unknown', wasmRuntime: 'Node WebAssembly', imports: [], comparison: 'binary64 bits with canonical NaN; signed zero retained', browser: 'not run', classArtifacts: 'not implemented' };
Object.assign(acceptance,{sfc32Seeds:seeds,sfc32StepsPerSeed:streamCount,sfc32ObservationsPerTarget:streamIndex,observationsPerTarget:cases.length+streamIndex,scalarCases:cases.length});
writeFileSync(join(output, 'acceptance.json'), JSON.stringify(acceptance, null, 2));
console.log(`Rust and actual WebAssembly: ${cases.length + streamIndex} observations each match JavaScript (${streamIndex} sfc32 outputs); four additional Wasm bool ABI cases passed.`);
