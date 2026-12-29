import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync, readFileSync, copyFileSync, openSync, closeSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { resolve, join } from 'node:path';
import { ConvertMethodSource, CsRuntimeSource, CppRuntimeHeader } from 'gulp-mu-js2xxl';
import { methods, calls, seeds, sfc } from '../test/fixtures/numeric-cases.mjs';

const output = resolve('build/numeric-native');
mkdirSync(output, { recursive: true });
const count = 1_000_000;
const expected = Buffer.alloc((calls.length + seeds.length * count + 2) * 8);
let offset = 0;
const Emit = value => {
    if (Number.isNaN(value)) expected.writeBigUInt64LE(0x7ff8000000000000n, offset);
    else expected.writeDoubleLE(value, offset);
    offset += 8;
};
for (const [name, args] of calls) Emit(Function('return (' + methods[name] + ')')()(...args));
const reference = Function('Emit', 'return (' + sfc + ')')(Emit);
for (const seed of seeds) reference(...seed, count);
Emit(1); // The native annotated-int boundary must reject an unrepresentable result.
Emit(1); // An unsigned compound shift must not silently wrap checked int storage.
writeFileSync(join(output, 'javascript.bin'), expected);
copyFileSync(CsRuntimeSource, join(output, 'MuJsRuntime.cs'));
copyFileSync(CppRuntimeHeader, join(output, 'mu_js_runtime.hpp'));
const Literal = (value, cpp) => Number.isNaN(value) ? (cpp ? 'std::numeric_limits<double>::quiet_NaN()' : 'double.NaN') : !Number.isFinite(value) ? (value < 0 ? '-' : '') + (cpp ? 'std::numeric_limits<double>::infinity()' : 'double.PositiveInfinity') : Object.is(value, -0) ? '-0.0' : Math.abs(value) >= 2 ** 53 ? value.toExponential(17) : String(value);
const overflow = 'function(/*#int*/a)/*#int*/{return a+1;}';
const shiftOverflow = 'function(/*#int*/a)/*#int*/{return a>>>=0;}';
for (const cpp of [false, true]) {
    const options = { target: cpp ? 'cpp' : 'cs', static: true };
    let generated = Object.entries({ ...methods, Sfc: sfc, Overflow: overflow, ShiftOverflow: shiftOverflow }).map(([name, source]) => ConvertMethodSource(name, source, options)).join('\n');
    if (!cpp) generated += '\n' + ConvertMethodSource('RectangularIndex', 'function(/*#double[,]*/a,/*#int*/i)/*#double*/{return a[i-1][i+1];}', options);
    const body = calls.map(([name, args]) => `Emit(${name}(${args.map(v => Literal(v, cpp)).join(', ')}));`).join('\n') + '\n' + seeds.map(seed => `Sfc(${seed.join(', ')}, ${count});`).join('\n');
    if (cpp) writeFileSync(join(output, 'main.cpp'), `#include "mu_js_runtime.hpp"
#include <bit>
#include <cstdio>
#ifdef _WIN32
#include <io.h>
#include <fcntl.h>
#endif
static void Emit(double value) { auto bits = std::isnan(value) ? UINT64_C(0x7ff8000000000000) : std::bit_cast<std::uint64_t>(value); std::fwrite(&bits, 8, 1, stdout); }
${generated}
int main(){
#ifdef _WIN32
_setmode(_fileno(stdout), _O_BINARY);
#endif
${body}
try { (void)Overflow(2147483647); Emit(0); } catch(const std::range_error&) { Emit(1); }
try { (void)ShiftOverflow(-1); Emit(0); } catch(const std::range_error&) { Emit(1); }
}
`);
    else writeFileSync(join(output, 'Program.cs'), `using System; using System.IO; using System.Collections.Generic;
class Program {
static readonly BinaryWriter Writer = new BinaryWriter(Console.OpenStandardOutput());
static void Emit(double value) { Writer.Write(double.IsNaN(value) ? 0x7ff8000000000000UL : BitConverter.DoubleToUInt64Bits(value)); }
${generated}
static void Main(){ ${body}
foreach (double invalid in new double[]{0.5,-0.5,double.NaN,double.PositiveInfinity,double.NegativeInfinity,2147483648.0,4294967296.0}) {
    bool rejected=false;
    try { ArrayDoubleIndex(invalid); } catch(OverflowException) { rejected=true; }
    if(!rejected) throw new Exception("Invalid numeric array index accepted");
}
if(RectangularIndex(new double[,]{{11,22,33},{44,55,66}},1)!=33) throw new Exception("Rectangular index mismatch");
try { Overflow(2147483647); Emit(0); } catch(OverflowException) { Emit(1); }
try { ShiftOverflow(-1); Emit(0); } catch(OverflowException) { Emit(1); }
Writer.Flush();
}}
`);
}
writeFileSync(join(output, 'Runner.csproj'), '<Project Sdk="Microsoft.NET.Sdk"><PropertyGroup><OutputType>Exe</OutputType><TargetFramework>net10.0</TargetFramework><CheckForOverflowUnderflow>true</CheckForOverflowUnderflow><TreatWarningsAsErrors>true</TreatWarningsAsErrors></PropertyGroup></Project>');
const Run = (exe, args) => execFileSync(exe, args, { cwd: output, encoding: 'utf8', windowsHide: true, timeout: 180000 });
const Build = (name, exe, args) => {
    try { writeFileSync(join(output, name + '-build.log'), Run(exe, args)); }
    catch (error) { writeFileSync(join(output, name + '-build.log'), String(error.stdout) + String(error.stderr)); throw error; }
};
const verified = [];
const Verify = (name, exe, args) => {
    const path = join(output, name + '.bin');
    const fd = openSync(path, 'w');
    try { execFileSync(exe, args, { cwd: output, stdio: ['ignore', fd, 'pipe'], windowsHide: true, timeout: 180000 }); }
    finally { closeSync(fd); }
    const actual = readFileSync(path);
    assert.equal(actual.length, expected.length, name + ' output size');
    if (!actual.equals(expected)) {
        let i = 0; while (actual.subarray(i, i + 8).equals(expected.subarray(i, i + 8))) i += 8;
        throw Error(name + ' mismatch at observation ' + i / 8 + ': ' + JSON.stringify(calls[i / 8] ?? 'sfc32 stream'));
    }
    verified.push(name);
    console.log(name + ': ' + actual.length / 8 + ' observations match JavaScript');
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
for (const [name, compiler] of [['gcc', 'g++'], ['clang', 'clang++']]) {
    if (name === 'clang') {
        try { Run('wsl', ['-d', 'Ubuntu', '--', 'bash', '-lc', 'command -v clang++']); }
        catch { console.log('clang++ unavailable in Ubuntu; not verified'); continue; }
    }
    Build(name, 'wsl', ['-d', 'Ubuntu', '--', 'bash', '-lc', `cd ${linuxPath} && ${compiler} ${flags} main.cpp -o runner-${name}`]);
    Verify(name, 'wsl', ['-d', 'Ubuntu', '--', linuxPath + '/runner-' + name]);
}
writeFileSync(join(output, 'acceptance.json'), JSON.stringify({ status: 'passed', verified, notVerified: verified.includes('clang') ? [] : ['clang (not installed in Ubuntu)'], node: process.version, dotnet: Run('dotnet', ['--version']).trim(), msvc: readFileSync(join(output, 'msvc-build.log'), 'utf8').match(/19\.\d+\.\d+/)?.[0], gcc: Run('wsl', ['-d', 'Ubuntu', '--', 'g++', '--version']).split('\n')[0], cases: calls.length, sfc32StepsPerSeed: count, seeds, observationsPerTarget: expected.length / 8, comparison: 'All binary64 bits; NaN payloads canonicalized, signed zero distinguished', cppLinuxFlags: flags, msvcFlags: '/std:c++20 /EHsc /fp:strict /W4 /WX /O2', csChecked: true }, null, 2));
