import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync, readFileSync, copyFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { resolve, join } from 'node:path';
import { ConvertMethodSource, SwiftRuntimeSource } from 'gulp-mu-js2xxl';
import { methods, calls, rejected, runtimeRejected } from '../test/fixtures/swift-scalar-cases.mjs';

const root = resolve('build/swift-scalar'); mkdirSync(root, { recursive: true });
writeFileSync(join(root, 'acceptance.json'), JSON.stringify({ status: 'running' }));
const wsl = process.env.MU_NATIVE_WSL;
const nativePath = path => wsl ? '/mnt/' + path[0].toLowerCase() + path.slice(2).replaceAll('\\', '/') : path;
const run = (exe, args) => {
    const result = spawnSync(wsl ? 'wsl' : exe, wsl ? ['-d', wsl, '--cd', nativePath(root), '--', exe, ...args] : args,
        { cwd: root, windowsHide: true, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });
    if (result.error) throw result.error;
    if (result.status !== 0) throw Object.assign(new Error('Swift tool failed: ' + exe), result);
    if (args.includes('Generated.swift')) writeFileSync(join(root, 'compiler-diagnostics.log'), result.stderr);
    return result.stdout;
};
const swiftc = process.env.MU_SWIFTC ?? 'swiftc';
const bits = n => { const b = Buffer.alloc(8); b.writeDoubleLE(Number(n)); return b.readBigUInt64LE().toString(); };
const oracles = Object.fromEntries(Object.entries(methods).map(([name, source]) => [name, Function('return (' + source + ')')()]));
const rows = calls.map(([name, args]) => [name, bits(oracles[name](...args)), ...args.map(bits)]);
writeFileSync(join(root, 'oracle.json'), JSON.stringify(rows));
copyFileSync(SwiftRuntimeSource, join(root, 'MuScalar.swift'));
writeFileSync(join(root, 'Generated.swift'), Object.entries({ ...methods, ...runtimeRejected, VoidProbe: 'function(/*#double*/x){x++;return;}' }).map(([name, source]) => ConvertMethodSource(name, source, { target: 'swift' })).join('\n'));
for (const source of rejected) assert.throws(() => ConvertMethodSource('Probe', source, { target: 'swift' }));
const cases = Object.entries(methods).map(([name, source]) => {
    const signature = source.slice(0, source.indexOf('{'));
    const types = [...signature.matchAll(/\/\*#(double|int|uint|bool)\*\//g)].map(m => m[1]);
    const result = types.pop();
    const args = types.map((type, i) => type === 'bool' ? '(input(' + i + ') != 0)' : type === 'double' ? 'input(' + i + ')' : (type === 'int' ? 'Int32' : 'UInt32') + '(input(' + i + '))');
    const call = 'mu_' + name + '(' + args.join(', ') + ')';
    return 'case "' + name + '": actual = ' + (result === 'bool' ? '(' + call + ' ? 1 : 0)' : 'Double(' + call + ')');
}).join('\n');
writeFileSync(join(root, 'main.swift'), `import Foundation
if CommandLine.arguments.count > 1 {
    switch CommandLine.arguments[1] {
${Object.keys(runtimeRejected).map(name => 'case "' + name + '": _ = mu_' + name + '()').join('\n')}
    default: fatalError("Unknown failure fixture")
    }
    exit(0)
}
mu_VoidProbe(1)
let data = try Data(contentsOf: URL(fileURLWithPath: "oracle.json"))
let rows = try JSONSerialization.jsonObject(with: data) as! [[String]]
for (index,row) in rows.enumerated() {
    func input(_ i: Int) -> Double { Double(bitPattern: UInt64(row[i+2])!) }
    let expected = Double(bitPattern: UInt64(row[1])!)
    let actual: Double
    switch row[0] {
${cases}
    default: fatalError("Unknown fixture")
    }
    let approximate = ["Pow", "Sin", "Cos", "Tan", "Atan2"].contains(row[0]) && actual.isFinite && expected.isFinite && actual != 0 && expected != 0 && abs(actual-expected) <= 4 * Double.ulpOfOne * max(abs(actual),abs(expected))
    if !((actual.isNaN && expected.isNaN) || actual.bitPattern == expected.bitPattern || approximate) {
        FileHandle.standardError.write(Data("Mismatch \\(index) \\(row[0]): \\(actual) != \\(expected)\\n".utf8))
        exit(1)
    }
}
print("Swift scalar cases: \\(rows.count) passed")
`);
try {
    const compiler = run(swiftc, ['--version']).trim();
    writeFileSync(join(root, 'compile.log'), run(swiftc, ['-swift-version', '6', '-O', 'MuScalar.swift', 'Generated.swift', 'main.swift', '-o', 'swift-check']));
    const output = run(nativePath(join(root, 'swift-check')), []);
    for (const name of Object.keys(runtimeRejected)) {
        assert.throws(() => run(nativePath(join(root, 'swift-check')), [name]), error => {
            assert.ok(error.status !== 0 || error.signal);
            writeFileSync(join(root, name + '.log'), String(error.stderr)); return true;
        });
    }
    const report = { status: 'passed', compiler, cases: rows.length, methods: Object.keys(methods).length, rejected: rejected.length, runtimeRejected: Object.keys(runtimeRejected).length, comparison: 'exact binary64 bits except NaN payload; pow/trigonometry: finite nonzero results within 4*epsilon relative tolerance', output, appleDeviceAcceptance: false };
    writeFileSync(join(root, 'acceptance.json'), JSON.stringify(report, null, 2)); console.log(JSON.stringify(report));
} catch (error) {
    writeFileSync(join(root, 'acceptance.json'), JSON.stringify({ status: 'failed', error: String(error) }));
    writeFileSync(join(root, 'failure.log'), String(error.stdout ?? '') + String(error.stderr ?? '') + String(error)); throw error;
}
