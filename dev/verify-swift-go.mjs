import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { resolve, join } from 'node:path';
import { GenerateSwiftBindings, GenerateGoBindings } from 'gulp-mu-js2xxl/bindings';
import { PrepareClassArtifact } from 'gulp-mu-js2xxl/class';
import { methods, coreExpectations, counter } from '../test/fixtures/bindings-cases.mjs';

const root = resolve('build/swift-go');
mkdirSync(join(root, 'include'), { recursive: true });
mkdirSync(join(root, 'go'), { recursive: true });
const manifest = { methods, classes: [PrepareClassArtifact(counter, { types: { value: 'double' } })] };
const swift = GenerateSwiftBindings(manifest), go = GenerateGoBindings({ ...manifest, packageName: 'generatedcore' });
assert.equal(swift.rustSource, go.rustSource);
writeFileSync(join(root, 'core.rs'), swift.rustSource);
writeFileSync(join(root, 'include/mu_native.h'), swift.headerSource);
writeFileSync(join(root, 'include/module.modulemap'), swift.moduleMapSource);
writeFileSync(join(root, 'MuNative.swift'), swift.swiftSource);
writeFileSync(join(root, 'go/mu_native.go'), go.goSource);
writeFileSync(join(root, 'go/mu_native.h'), go.headerSource);
writeFileSync(join(root, 'go/go.mod'), 'module example.invalid/generatedcore\n\ngo 1.23\n');
const oracle = { core: coreExpectations, rng: Function('return (' + methods.Rng + ')')()(12345) };
for (const directory of [root, join(root, 'go')]) writeFileSync(join(directory, 'oracle.json'), JSON.stringify(oracle));
for (const [source, target] of [['swift-host.swift', 'main.swift'], ['go-host.go', 'go/host_test.go']]) {
    writeFileSync(join(root, target), readFileSync(new URL('../test/fixtures/' + source, import.meta.url)));
}
const wsl = process.env.MU_NATIVE_WSL;
const nativePath = path => wsl ? path.replace(/^([A-Za-z]):/, (_, drive) => '/mnt/' + drive.toLowerCase()).replaceAll('\\', '/') : path;
const run = (exe, args, cwd = root, env = {}) => {
    const options = { cwd, windowsHide: true, encoding: 'utf8', env: { ...process.env, ...env }, maxBuffer: 8 * 1024 * 1024 };
    try {
        return wsl
            ? execFileSync('wsl', ['-d', wsl, '--cd', nativePath(cwd), '--', 'env', ...Object.entries(env).map(([k, v]) => k + '=' + v), exe, ...args], options)
            : execFileSync(exe, args, options);
    } catch (error) {
        writeFileSync(join(root, 'failure.log'), String(error.stdout ?? '') + String(error.stderr ?? ''));
        throw error;
    }
};
const rustc = process.env.MU_NATIVE_RUSTC ?? 'rustc', swiftc = process.env.MU_SWIFTC ?? 'swiftc', goExe = process.env.MU_GO ?? 'go';
const platform = wsl ? 'linux' : process.platform;
assert.ok(['linux', 'darwin'].includes(platform), 'Gate supports Linux/macOS, or MU_NATIVE_WSL on Windows');
const library = platform === 'darwin' ? 'libcore.dylib' : 'libcore.so';
run(rustc, ['--edition=2024', '-Dwarnings', '--crate-type', 'cdylib', '-C', 'panic=unwind', '-C', 'opt-level=2', 'core.rs', '-o', library]);
const nativeRoot = nativePath(root);
run(swiftc, ['-swift-version', '6', '-warnings-as-errors', '-I', 'include', '-L', '.', '-lcore', '-Xlinker', '-rpath', '-Xlinker', nativeRoot, 'MuNative.swift', 'main.swift', '-o', 'swift-check']);
const swiftOutput = run(nativeRoot + '/swift-check', []);
const goOutput = run(goExe, ['test', '-race', '-count=1', '-v', '.'], join(root, 'go'), { CGO_ENABLED: '1', CGO_LDFLAGS: `-L${nativeRoot} -lcore -Wl,-rpath,${nativeRoot}` });
const evidence = { status: 'passed', platform, coreCasesPerHost: coreExpectations.length, rngPerHost: oracle.rng.length,
    rust: run(rustc, ['--version']).trim(), swift: run(swiftc, ['--version']).trim(), go: run(goExe, ['version']).trim(), swiftOutput, goOutput };
writeFileSync(join(root, 'acceptance.json'), JSON.stringify(evidence, null, 2));
console.log(JSON.stringify(evidence, null, 2));
