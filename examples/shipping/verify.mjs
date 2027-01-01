import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { delimiter, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { quotes } from './rates.mjs';

const env = process.env;
const base = resolve('build/shipping-checks');
mkdirSync(base, { recursive: true });
const root = mkdtempSync(join(base, 'run-'));
execFileSync(process.execPath, [fileURLToPath(new URL('./generate.mjs', import.meta.url)), root], { stdio: 'inherit' });
const expected = JSON.parse(readFileSync(join(root, 'expected.json')));
const javaHome = env.MU_JAVA_HOME ?? env.JAVA_HOME;
const java = name => javaHome ? join(javaHome, 'bin', name + (process.platform === 'win32' ? '.exe' : '')) : name;
const wsl = env.MU_NATIVE_WSL;
const reports = [];
for (const target of ['cs', 'cpp', 'rust', 'wasm', 'java', 'swift', 'python', 'kotlin', 'go']) {
    const cwd = join(root, target);
    const run = (exe, args = []) => execFileSync(exe, args, { cwd, encoding: 'utf8', windowsHide: true }).trim();
    const native = (exe, args = []) => wsl
        ? run('wsl.exe', ['-d', wsl, '--cd', run('wsl.exe', ['-d', wsl, '--exec', 'wslpath', '-a', cwd]), '--exec', exe, ...args])
        : run(exe, args);
    try {
        let output;
        switch (target) {
            case 'cs':
                run('dotnet', ['build', '--nologo']);
                output = run('dotnet', ['bin/Debug/net8.0/Shipping.dll']);
                break;
            case 'cpp':
                native(env.MU_CXX ?? 'g++', ['-std=c++20', 'main.cpp', '-o', 'quote']);
                output = native('./quote');
                break;
            case 'rust':
                run('rustc', ['--edition=2024', 'main.rs', '-o', 'quote.exe']);
                output = run(join(cwd, 'quote.exe'));
                break;
            case 'wasm': {
                run('rustc', ['--edition=2024', '--target', 'wasm32-unknown-unknown', '--crate-type', 'cdylib', 'shipping.rs', '-o', 'shipping.wasm']);
                const { instance } = await WebAssembly.instantiate(readFileSync(join(cwd, 'shipping.wasm')), {});
                output = quotes.map(([grams, subtotal, express]) => instance.exports.mu_ShippingCents(grams, subtotal, express)).join('\n');
                break;
            }
            case 'java':
                run(java('javac'), ['-encoding', 'UTF-8', 'MuJs.java', 'Shipping.java']);
                output = run(java('java'), ['-cp', '.', 'Shipping']);
                break;
            case 'swift':
                native(env.MU_SWIFTC ?? 'swiftc', ['-swift-version', '6', 'main.swift', '-o', 'quote']);
                output = native('./quote');
                break;
            case 'python':
                output = run(env.MU_PYTHON ?? 'python', ['main.py']);
                break;
            case 'kotlin': {
                const kotlin = env.MU_KOTLIN_HOME;
                assert.ok(kotlin, 'Set MU_KOTLIN_HOME to the Kotlin distribution');
                run(java('java'), ['-cp', join(kotlin, 'lib', '*'), 'org.jetbrains.kotlin.cli.jvm.K2JVMCompiler',
                    '-kotlin-home', kotlin, '-jvm-target', '17', '-d', 'classes', 'Main.kt']);
                output = run(java('java'), ['-cp', ['classes', join(kotlin, 'lib', 'kotlin-stdlib.jar')].join(delimiter), 'MainKt']);
                break;
            }
            case 'go':
                native(env.MU_GO ?? 'go', ['build', '-o', 'quote', 'rates.go', 'main.go']);
                output = native('./quote');
                break;
        }
        const values = output.split(/\r?\n/).map(line => line.trim() ? Number(line) : NaN);
        assert.deepEqual(values, expected, target + ' shipping quotes');
        reports.push({ target, status: 'passed', values });
        console.log(target + ' passed ' + values.length + ' cases');
    } catch (error) {
        console.error(target, error.message);
        reports.push({ target, status: 'failed', error: error.message });
        process.exitCode = 1;
    }
    writeFileSync(join(root, 'results.json'), JSON.stringify(reports, null, 2));
}
