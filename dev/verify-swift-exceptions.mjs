import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ConvertClass, ConvertMethodSource, SwiftRuntimeSource } from 'gulp-mu-js2xxl';
import { PrepareClassArtifact } from 'gulp-mu-js2xxl/class';
import { exceptionCases, exceptionClasses, classExceptionCases } from '../test/fixtures/swift-exception-cases.mjs';

// Exercise the direct backend independently of the companion compiler and .NET.
const cwd = fileURLToPath(new URL('../build/swift-exceptions/', import.meta.url));
mkdirSync(cwd, { recursive: true });
const wsl = process.env.MU_NATIVE_WSL;
const native = path => wsl ? '/mnt/' + path[0].toLowerCase() + path.slice(2).replaceAll('\\', '/') : path;
function run(exe, args) {
    const argv = wsl ? ['-d', wsl, '--cd', native(cwd), '--exec', 'prlimit', '--core=0', '--', exe, ...args] : args;
    const result = spawnSync(wsl ? 'wsl' : exe, argv, { cwd, windowsHide: true, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024, timeout: 240000 });
    if (result.error) throw result.error;
    writeFileSync(join(cwd, args.length ? 'compiler.log' : 'execution.log'), result.stdout + result.stderr);
    assert.equal(result.status, 0, result.stderr.slice(-3000));
    return result.stdout;
}
const sources = Object.values(exceptionClasses);
const cases = Object.entries({ ...exceptionCases, ...classExceptionCases });
const options = { target: 'swift', swiftInstanceTypes: Object.keys(exceptionClasses) };
const generated = sources.map(source => ConvertClass(PrepareClassArtifact(source, { target: 'swift' }), { target: 'swift' }));
const host = [];
for (const [name, source] of cases) {
    const expected = Function(sources.join('\n') + '; return (' + source + ')')()();
    assert.ok(Number.isInteger(expected), name);
    generated.push(ConvertMethodSource(name, source, options));
    host.push('precondition(mu_' + name + '() == ' + expected + ', "' + name + '")');
}
copyFileSync(SwiftRuntimeSource, join(cwd,'MuScalar.swift'));
writeFileSync(join(cwd,'Generated.swift'), generated.join('\n'));
writeFileSync(join(cwd,'main.swift'), host.join('\n'));
const exe = !wsl && process.platform === 'win32' ? 'exceptions.exe' : 'exceptions';
run(process.env.MU_SWIFTC ?? 'swiftc', ['-swift-version','6','-Onone','MuScalar.swift','Generated.swift','main.swift','-o',exe]);
run(native(join(cwd,exe)), []);
console.log('Native Swift exception and property cases passed: ' + cases.length);
