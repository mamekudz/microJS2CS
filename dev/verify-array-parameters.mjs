import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync, readFileSync, copyFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { resolve, join } from 'node:path';
import { ConvertMethodSource, ConvertClass, CsRuntimeSource, CppRuntimeHeader } from 'gulp-mu-js2xxl';
import { methods, artifact } from '../test/fixtures/array-parameter-cases.mjs';
import { seeds } from '../test/fixtures/numeric-cases.mjs';

const output = resolve('build/array-parameters-native');
mkdirSync(output, { recursive: true });
writeFileSync(join(output, 'acceptance.json'), JSON.stringify({ status: 'running' }));
const count = 10_000;
const values = [];
const Emit = value => values.push(value);
const Set = Function('return (' + methods.Set + ')')();
const Forward = Function('Set', 'return (' + methods.Forward + ')')(Set);
const Alias = Function('return (' + methods.Alias + ')')();
const Matrix = Function('return (' + methods.Matrix + ')')();
const Floating = Function('return (' + methods.Floating + ')')();
const Sfc = Function('return (' + methods.Sfc + ')')();
const state = [0];
Set(state); Emit(state[0]); Forward(state); Emit(state[0]);
Emit(Alias(state, state)); Emit(state[0]);
const matrix = [[0]]; Matrix(matrix); Emit(matrix[0][0]);
const floating = [1]; Floating(floating); Emit(floating[0]);
Set(state); Emit(state[0]); // Class callback forwarding.
for (const seed of seeds) {
    const s = [...seed];
    for (let i = 0; i < count; i++) { Emit(Sfc(s)); for (const word of s) Emit(word); }
}
const expected = Buffer.alloc(values.length * 8);
values.forEach((value, i) => expected.writeDoubleLE(value, i * 8));
writeFileSync(join(output, 'javascript.bin'), expected);
copyFileSync(CsRuntimeSource, join(output, 'MuJsRuntime.cs'));
copyFileSync(CppRuntimeHeader, join(output, 'mu_js_runtime.hpp'));

for (const cpp of [false, true]) {
    const generated = Object.entries(methods).map(([name, source]) => ConvertMethodSource(name, source, { target: cpp ? 'cpp' : 'cs', static: true })).join('\n');
    const runs = seeds.map(seed => (cpp ? 'mu_js::array<std::int32_t> s{' : 'int[] s=new int[]{') + seed.join(',') + `}; for(int i=0;i<${count};i++){Emit(Sfc(s));for(int j=0;j<4;j++)Emit(s[j]);}`).map(body => '{' + body + '}').join('\n');
    const body = `Set(state);Emit(state[0]);Forward(state);Emit(state[0]);Emit(Alias(state,state));Emit(state[0]);Matrix(matrix);Emit(matrix[0][0]);Floating(floating);Emit(floating[0]);`;
    if (cpp) {
        writeFileSync(join(output, 'Sample.hpp'), ConvertClass(artifact, { target: 'cpp' }));
        const copy = ConvertMethodSource('Copy', methods.Set, { target: 'cpp', static: true, cppTypes: { 'int[]': 'std::vector<std::int32_t>' } });
        writeFileSync(join(output, 'main.cpp'), `#include "Sample.hpp"
#include <bit>
#include <cstdio>
#ifdef _WIN32
#include <io.h>
#include <fcntl.h>
#endif
static void Emit(double value){auto bits=std::bit_cast<std::uint64_t>(value);std::fwrite(&bits,8,1,stdout);}
${generated}
${copy}
int main(){
#ifdef _WIN32
_setmode(_fileno(stdout),_O_BINARY);
#endif
mu_js::array<std::int32_t> state{0};mu_js::array<mu_js::array<std::int32_t>> matrix{{0}};mu_js::array<double> floating{1};
std::vector<std::int32_t> legacy{0};Copy(legacy); if(legacy[0]!=0)return 2; // Reproduces the old silent copy bug.
${body}
Sample sample(state);Sample::METH_MUTATE callback=[&sample](mu_js::array<std::int32_t> s){sample.Set(s);};callback(state);Emit(state[0]);
${runs}
}
`);
    } else {
        writeFileSync(join(output, 'Sample.cs'), ConvertClass(artifact));
        writeFileSync(join(output, 'Program.cs'), `using System;using System.IO;
class Program {
static readonly BinaryWriter Writer=new BinaryWriter(Console.OpenStandardOutput());
static void Emit(double value){Writer.Write(value);}
${generated}
static void Main(){int[] state={0};int[][] matrix={new int[]{0}};double[] floating={1};
${body}
Sample sample=new Sample(state);Sample.METH_MUTATE callback=sample.Set;callback(state);Emit(state[0]);
${runs}
Writer.Flush();}}
`);
    }
}
writeFileSync(join(output, 'Runner.csproj'), '<Project Sdk="Microsoft.NET.Sdk"><PropertyGroup><OutputType>Exe</OutputType><TargetFramework>net10.0</TargetFramework><CheckForOverflowUnderflow>true</CheckForOverflowUnderflow><TreatWarningsAsErrors>true</TreatWarningsAsErrors></PropertyGroup></Project>');
const Run = (exe, args, encoding = 'utf8') => execFileSync(exe, args, { cwd: output, encoding, windowsHide: true, timeout: 180000, maxBuffer: 8 * 1024 * 1024 });
const Build = (name, exe, args) => {
    try { writeFileSync(join(output, name + '-build.log'), Run(exe, args)); }
    catch (error) { writeFileSync(join(output, name + '-build.log'), String(error.stdout) + String(error.stderr)); throw error; }
};
const verified = [];
const Verify = (name, exe, args) => {
    const actual = Run(exe, args, null);
    writeFileSync(join(output, name + '.bin'), actual);
    assert.ok(actual.equals(expected), name + ' output differs from JavaScript');
    verified.push(name);
    console.log(name + ': ' + values.length + ' binary64 observations match JavaScript');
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
const flags = '-std=c++20 -O2 -ffp-contract=off -Wall -Wextra -Werror -fsanitize=undefined -fno-sanitize-recover=all';
const notVerified = [];
for (const [name, compiler] of [['gcc', 'g++'], ['clang', 'clang++']]) {
    if (name === 'clang') {
        try { Run('wsl', ['-d', 'Ubuntu', '--', 'bash', '-lc', 'command -v clang++']); }
        catch { notVerified.push('clang++ (not installed in Ubuntu)'); console.log(notVerified.at(-1)); continue; }
    }
    Build(name, 'wsl', ['-d', 'Ubuntu', '--', 'bash', '-lc', `cd ${linuxPath} && ${compiler} ${flags} main.cpp -o runner-${name}`]);
    Verify(name, 'wsl', ['-d', 'Ubuntu', '--', linuxPath + '/runner-' + name]);
}
writeFileSync(join(output, 'acceptance.json'), JSON.stringify({ status: 'passed', verified, notVerified, node: process.version, dotnet: Run('dotnet', ['--version']).trim(), msvc: readFileSync(join(output, 'msvc-build.log'), 'utf8').match(/19\.\d+\.\d+/)?.[0], gcc: Run('wsl', ['-d', 'Ubuntu', '--', 'g++', '--version']).split('\n')[0], observationsPerTarget: values.length, sfcStepsPerSeed: count, seeds, cppLinuxFlags: flags, comparison: 'All binary64 bits including signed zero; state checked after every RNG call', oldCopyBugReproduced: true }, null, 2));
