import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync, readFileSync, copyFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { resolve, join } from 'node:path';
import { ConvertMethodSource, ConvertClass, CsRuntimeSource, CppRuntimeHeader } from 'gulp-mu-js2xxl';
import { collectionCases, collectionClass, RunCollectionCase, RunCollectionClass } from '../test/fixtures/collection-reference-cases.mjs';

// Strict identity/lifetime conformance gate. Never accept changed C++ outputs
// as new expectations: JavaScript and the fixture constants are the reference.
const output = resolve('build/collection-references-native');
mkdirSync(output, { recursive: true });
const report = {
    status: 'running', packageVersion: JSON.parse(readFileSync(new URL('../package.json', import.meta.resolve('gulp-mu-js2xxl')), 'utf8')).version,
    node: process.version, observations: [], verifiedTargets: [], notVerified: [],
    implementation: 'Shared collection handles (0.5.0)',
    scope: 'Generated source path and class constructor; no reflection, no Unity runtime, no Apple compiler'
};
const Save = () => writeFileSync(join(output, 'acceptance.json'), JSON.stringify(report, null, 2));
Save();
for (const probe of collectionCases) {
    const javascript = RunCollectionCase(probe);
    assert.equal(javascript, probe.expected, probe.name + ' reference fixture');
    report.observations.push({ name: probe.name, expected: probe.expected, javascript });
}
assert.equal(RunCollectionClass(), 7);
report.observations.push({ name: 'ConstructorFieldAlias', expected: 7, javascript: 7 });
copyFileSync(CsRuntimeSource, join(output, 'MuJsRuntime.cs'));
copyFileSync(CppRuntimeHeader, join(output, 'mu_js_runtime.hpp'));
for (const cpp of [false, true]) {
    const classes = collectionCases.map(probe => {
        const methods = Object.entries(probe.methods).map(([name, source]) => ConvertMethodSource(name, source, { target: cpp ? 'cpp' : 'cs', static: true })).join('\n');
        return (cpp ? 'struct ' : 'class ') + probe.name + '{\n' + methods + '\n}' + (cpp ? ';' : '');
    }).join('\n');
    const calls = collectionCases.map(probe => 'Emit(' + probe.name + (cpp ? '::' : '.') + 'Run());').join('\n');
    if (cpp) {
        writeFileSync(join(output, 'Holder.hpp'), ConvertClass(collectionClass, { target: 'cpp' }));
        writeFileSync(join(output, 'main.cpp'), `#include "Holder.hpp"
#include <bit>
#include <cstdio>
#ifdef _WIN32
#include <io.h>
#include <fcntl.h>
#endif
static void Emit(double value){auto bits=std::bit_cast<std::uint64_t>(value);std::fwrite(&bits,8,1,stdout);}
${classes}
int main(){
#ifdef _WIN32
_setmode(_fileno(stdout),_O_BINARY);
#endif
${calls}
auto input=mu_js::array<std::int32_t>::from({0});Holder holder(input);holder.Change();Emit(input[0]);
// Runtime guards are checked in addition to the cross-language observations.
try { mu_js::array<int> missing; (void)missing.size(); return 3; } catch(const std::runtime_error&) {}
try { auto empty=mu_js::array<int>::from({}); (void)empty[0]; return 4; } catch(const std::out_of_range&) {}
try { mu_js::dictionary<int,int> missing; (void)missing.size(); return 5; } catch(const std::runtime_error&) {}
}
`);
    } else {
        writeFileSync(join(output, 'Holder.cs'), ConvertClass(collectionClass));
        writeFileSync(join(output, 'Program.cs'), `using System;using System.IO;using System.Collections.Generic;
${classes}
class Program {
static readonly BinaryWriter Writer=new BinaryWriter(Console.OpenStandardOutput());
static void Emit(double value){Writer.Write(value);}
static void Main(){
${calls}
int[] input={0};Holder holder=new Holder(input);holder.Change();Emit(input[0]);Writer.Flush();
}}
`);
    }
}
writeFileSync(join(output, 'Runner.csproj'), '<Project Sdk="Microsoft.NET.Sdk"><PropertyGroup><OutputType>Exe</OutputType><TargetFramework>net10.0</TargetFramework><CheckForOverflowUnderflow>true</CheckForOverflowUnderflow><TreatWarningsAsErrors>true</TreatWarningsAsErrors></PropertyGroup></Project>');
const Run = (exe, args, encoding = 'utf8') => execFileSync(exe, args, { cwd: output, encoding, windowsHide: true, timeout: 180000, maxBuffer: 8 * 1024 * 1024 });
const Build = (name, exe, args) => {
    try { writeFileSync(join(output, name + '-build.log'), Run(exe, args)); }
    catch (error) {
        writeFileSync(join(output, name + '-build.log'), String(error.stdout) + String(error.stderr));
        report.status = 'build-failed'; report.failedTarget = name; Save(); throw error;
    }
};
const Verify = (name, exe, args) => {
    let actual;
    try { actual = Run(exe, args, null); }
    catch (error) { report.status = 'runtime-failed'; report.failedTarget = name; Save(); throw error; }
    writeFileSync(join(output, name + '.bin'), actual);
    assert.equal(actual.length, report.observations.length * 8, name + ' output size');
    for (let i = 0; i < report.observations.length; i++) report.observations[i][name] = actual.readDoubleLE(i * 8);
    report.verifiedTargets.push(name); Save();
};
Build('cs', 'dotnet', ['build', 'Runner.csproj', '-c', 'Release', '--nologo']);
Verify('cs', 'dotnet', [join(output, 'bin/Release/net10.0/Runner.dll')]);
const vswhere = join(process.env['ProgramFiles(x86)'], 'Microsoft Visual Studio/Installer/vswhere.exe');
const vs = Run(vswhere, ['-latest', '-products', '*', '-requires', 'Microsoft.VisualStudio.Component.VC.Tools.x86.x64', '-property', 'installationPath']).trim();
const setup = join(vs, 'VC/Auxiliary/Build/vcvars64.bat');
assert.doesNotMatch(setup, /["\r\n%]/);
writeFileSync(join(output, 'compile.cmd'), `@echo off\r\ncall "${setup}" >nul\r\nif errorlevel 1 exit /b 1\r\ncl /std:c++20 /EHsc /fp:strict /W4 /WX /O2 /Fe:runner.exe main.cpp 2>&1\r\nexit /b %errorlevel%\r\n`);
Build('msvc', process.env.ComSpec, ['/d', '/c', 'compile.cmd']);
Verify('msvc', join(output, 'runner.exe'), []);
const linuxPath = output.replace(/^([A-Za-z]):/, (_, drive) => '/mnt/' + drive.toLowerCase()).replaceAll('\\', '/');
assert.match(linuxPath, /^\/[A-Za-z0-9_./-]+$/);
const flags = '-std=c++20 -O2 -ffp-contract=off -Wall -Wextra -Werror -fsanitize=address,undefined -fno-sanitize-recover=all';
for (const [name, compiler] of [['gcc', 'g++'], ['clang', 'clang++']]) {
    if (name === 'clang') {
        try { Run('wsl', ['-d', 'Ubuntu', '--', 'bash', '-lc', 'command -v clang++']); }
        catch { report.notVerified.push('clang++ (not installed in Ubuntu)'); continue; }
    }
    Build(name, 'wsl', ['-d', 'Ubuntu', '--', 'bash', '-lc', `cd ${linuxPath} && ${compiler} ${flags} main.cpp -o runner-${name}`]);
    Verify(name, 'wsl', ['-d', 'Ubuntu', '--', linuxPath + '/runner-' + name]);
}
report.environment = { dotnet: Run('dotnet', ['--version']).trim(), msvc: readFileSync(join(output, 'msvc-build.log'), 'utf8').match(/19\.\d+\.\d+/)?.[0], gcc: Run('wsl', ['-d', 'Ubuntu', '--', 'g++', '--version']).split('\n')[0], gccFlags: flags };
report.cppRuntimeGuards = ['null sequence access', 'sequence index out of bounds', 'null dictionary access'];
report.mismatches = report.observations.filter(row => report.verifiedTargets.some(target => !Object.is(row[target], row.expected))).map(row => row.name);
report.status = report.mismatches.length ? 'conformance-failed' : 'passed';
Save();
console.table(report.observations);
console.log(report.status + ': ' + report.mismatches.length + '/' + report.observations.length + ' cases differ; details: ' + join(output, 'acceptance.json'));
if (report.mismatches.length) process.exitCode = 1;
