import assert from 'node:assert/strict';
import { exceptionCases, exceptionClasses, classExceptionCases } from '../test/fixtures/swift-exception-cases.mjs';
import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import { CompileXXL2JS, ConvertClass, ConvertMethodSource, SwiftRuntimeSource } from 'gulp-mu-js2xxl';
import { PrepareClassArtifact } from 'gulp-mu-js2xxl/class';

const project = fileURLToPath(new URL('../', import.meta.url));
const entry = pathToFileURL(resolve(process.argv[2] ?? join(project, '../microXXL2JS/src/index.mjs')));
const { compileSource } = await import(entry.href);
const source = readFileSync(new URL('../examples/instances/SampleBuffer.cs', entry), 'utf8');
const root = join(project, 'build/swift-xxl2js');
mkdirSync(root, { recursive: true });
const report = { version: JSON.parse(readFileSync(join(project, 'package.json'))).version, status: 'running', swiftRuntimeExecuted: false, outputs: [] };
const save = () => writeFileSync(join(root, 'report.json'), JSON.stringify(report, null, 2) + '\n');
save();
const wsl = process.env.MU_NATIVE_WSL;
const nativePath = path => wsl ? '/mnt/' + path[0].toLowerCase() + path.slice(2).replaceAll('\\', '/') : path;
const swiftc = process.env.MU_SWIFTC ?? 'swiftc';
function Run(exe, args, cwd = root, failure = false) {
    const command = wsl && exe !== 'dotnet' ? 'wsl' : exe;
    const argv = command === 'wsl' ? ['-d', wsl, '--cd', nativePath(cwd), '--exec', 'prlimit', '--core=0', '--', 'env', 'SWIFT_BACKTRACE=enable=no', exe, ...args] : args;
    const result = spawnSync(command, argv, { cwd, windowsHide: true, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024, timeout: 180000 });
    if (result.error) throw result.error;
    if (!failure) assert.equal(result.status, 0, `${exe}:\n${result.stdout}\n${result.stderr}`);
    else assert.notEqual(result.status, 0, 'Expected uncaught throw to terminate Swift');
    return result;
}
const modes = ['read-low', 'read-high', 'write-low', 'write-high', 'add-low', 'add-high', 'allocate-negative', 'flags-negative'];
function Fail(instance, mode) {
    switch (mode) {
        case 'read-low': return instance.Read(-1);
        case 'read-high': return instance.Read(3);
        case 'write-low': return instance.Write(-1, 100);
        case 'write-high': return instance.Write(3, 100);
        case 'add-low': return instance.Add(-1, 100);
        case 'add-high': return instance.Add(3, 100);
        case 'allocate-negative': return instance.Allocate(-1);
        case 'flags-negative': return instance.Flags(-1);
    }
}
function Observe(SampleBuffer) {
    const values = [1, 2, 3], item = new SampleBuffer(values, 5);
    const initial = [item.Read(0), item.Count, item.CreatedCount, item.Bias];
    item.Write(1, 7); item.Add(0, 2147483647); item.Bias = 9;
    const alias = item.Values === values;
    const other = new SampleBuffer(values, 1);
    item.Write(2, 8);
    return { initial, after: [item.Total(), other.Read(2), item.Bias, item.Count, item.CreatedCount], alias, values,
        allocate: item.Allocate(3), flags: item.Flags(2), labels: item.Labels(), constants: item.Constants() };
}
const native = join(root, 'csharp'); mkdirSync(native, { recursive: true });
writeFileSync(join(native, 'SampleBuffer.cs'), source);
writeFileSync(join(native, 'Native.csproj'), '<Project Sdk="Microsoft.NET.Sdk"><PropertyGroup><OutputType>Exe</OutputType><TargetFramework>net8.0</TargetFramework></PropertyGroup></Project>');
writeFileSync(join(native, 'Program.cs'), `using System;
using System.Text.Json;
int[] values = {1, 2, 3}; var item = new SampleBuffer(values, 5);
if (args.Length != 0) {
    try { switch (args[0]) {
        case "read-low": item.Read(-1); break; case "read-high": item.Read(3); break;
        case "write-low": item.Write(-1,100); break; case "write-high": item.Write(3,100); break;
        case "add-low": item.Add(-1,100); break; case "add-high": item.Add(3,100); break;
        case "allocate-negative": item.Allocate(-1); break; case "flags-negative": item.Flags(-1); break;
    }} catch (IndexOutOfRangeException e) { Console.WriteLine(JsonSerializer.Serialize(new {kind="bounds",message=e.Message})); return; }
    catch (OverflowException e) { Console.WriteLine(JsonSerializer.Serialize(new {kind="length",message=e.Message})); return; }
    throw new Exception("Expected failure");
}
var initial = new[] {item.Read(0), item.Count, item.CreatedCount, item.Bias};
item.Write(1,7); item.Add(0,int.MaxValue); item.Bias=9;
bool alias = ReferenceEquals(item.Values, values); var other = new SampleBuffer(values,1); item.Write(2,8);
Console.WriteLine(JsonSerializer.Serialize(new {initial, after = new[] {item.Total(),other.Read(2),item.Bias,item.Count,item.CreatedCount}, alias, values, allocate=item.Allocate(3),flags=item.Flags(2),labels=item.Labels(),constants=item.Constants()}));
`);
Run('dotnet', ['build', join(native, 'Native.csproj'), '-c', 'Release', '-o', join(native, 'out'), '--nologo']);
const dll = join(native, 'out/Native.dll');
const expected = JSON.parse(Run('dotnet', [dll]).stdout);
const nativeErrors = Object.fromEntries(modes.map(mode => [mode, JSON.parse(Run('dotnet', [dll, mode]).stdout)]));
for (const mode of modes) assert.equal(nativeErrors[mode].kind, mode.endsWith('negative') ? 'length' : 'bounds');
writeFileSync(join(root, 'oracle.json'), JSON.stringify(expected, null, 2) + '\n');
console.log('C# oracle and eight bounds/length failures passed.');

const probes = {
    ErrorOnce: 'function()/*#int*/{let /*#int*/n=0;throw new Error("count="+(++n));}',
    Value: 'function()/*#int*/{throw "value-message";}',
    Empty: 'function()/*#int*/{throw new RangeError();}',
    Closure: 'function()/*#int*/{const /*#value*/f=()=>{throw new TypeError("closure");};return f();}',
    Switch: 'function()/*#int*/{switch(1){case 1:throw new Error("switch");default:return 7;}}'
};
const probeMessages = { ErrorOnce: 'Error: count=1', Value: 'Uncaught JavaScript throw: value-message', Empty: 'RangeError', Closure: 'TypeError: closure', Switch: 'Error: switch' };
const recover = 'function(/*#SampleBuffer*/item,/*#int*/mode)/*#int*/{let /*#int*/n=0;try{switch(mode){case 0:item.Read(-1);break;case 1:item.Read(3);break;case 2:item.Write(-1,100);break;case 3:item.Write(3,100);break;case 4:item.Add(-1,100);break;case 5:item.Add(3,100);break;case 6:item.Allocate(-1);break;case 7:item.Flags(-1);break;}}catch(e){if(e.name!=="RangeError")return -1;if(e.message!==(mode<6?"C# array index out of range":"C# negative array length"))return -2;n=10;}finally{n+=1;}return n+item.Read(0);}'.replace('"C# array index out of range"', JSON.stringify(nativeErrors['read-low'].message)).replace('"C# negative array length"', JSON.stringify(nativeErrors['allocate-negative'].message));
const allExceptionCases = {...exceptionCases, ...classExceptionCases};
const expectedExceptions = Object.fromEntries(Object.entries(allExceptionCases).map(([name, source]) => [name, Function(Object.values(exceptionClasses).join('\n') + '; return (' + source + ')')()()]));
const host = `import Foundation
func key(_ name: String) -> MuScalar { .text(Array(name.utf16)) }
func call(_ object: MuScalar, _ name: String, _ args: [MuScalar] = []) -> MuScalar { MuJS.unhandled { try MuJS.evaluate { object.get(key(name)).call(object,args) } } }
func numbers(_ value: MuScalar) -> [Double] { value.iterableValues().map { $0.number } }
let values = MuScalar.array([.number(1),.number(2),.number(3)], "int")
let item = Mu_SampleBuffer.New([values,.number(5)])
if CommandLine.arguments.count > 1 {
    switch CommandLine.arguments[1] {
    case "read-low": _ = call(item,"Read",[.number(-1)])
    case "read-high": _ = call(item,"Read",[.number(3)])
    case "write-low": _ = call(item,"Write",[.number(-1),.number(100)])
    case "write-high": _ = call(item,"Write",[.number(3),.number(100)])
    case "add-low": _ = call(item,"Add",[.number(-1),.number(100)])
    case "add-high": _ = call(item,"Add",[.number(3),.number(100)])
    case "allocate-negative": _ = call(item,"Allocate",[.number(-1)])
    case "flags-negative": _ = call(item,"Flags",[.number(-1)])
    ${Object.keys(probes).map(name => `case "${name}": _ = mu_${name}()`).join('\n    ')}
    default: fatalError("Unknown test")
    }
    print("CONTINUED_AFTER_THROW")
    exit(0)
}
do { _ = try mu_ValueThrowing(); preconditionFailure("Expected native catch") }
catch let error as MuJSException { precondition(String(decoding:error.value.units,as:UTF16.self) == "value-message") }
do { _ = try MuJS.evaluate { item.get(key("Read")).call(item,[.number(-1)]) }; preconditionFailure("Expected native method catch") }
catch let error as MuJSException { precondition(String(decoding:error.value.get(key("name")).units,as:UTF16.self) == "RangeError") }
for mode in 0..<8 { precondition(mu_Recover(item,Int32(mode)) == 17, "SampleBuffer recovery") }
${Object.entries(expectedExceptions).map(([name, value]) => `precondition(mu_${name}() == ${value}, "${name}")`).join('\n')}
let initial = [call(item,"Read",[.number(0)]).number,item.get(key("Count")).number,item.get(key("CreatedCount")).number,item.get(key("Bias")).number]
_ = call(item,"Write",[.number(1),.number(7)])
_ = call(item,"Add",[.number(0),.number(2147483647)])
_ = item.put(key("Bias"),.number(9))
let alias = MuScalar.binary("===",item.get(key("Values")),values).truth
let other = Mu_SampleBuffer.New([values,.number(1)])
_ = call(item,"Write",[.number(2),.number(8)])
let observation: [String:Any] = ["initial":initial,"after":[call(item,"Total").number,call(other,"Read",[.number(2)]).number,item.get(key("Bias")).number,item.get(key("Count")).number,item.get(key("CreatedCount")).number],"alias":alias,"values":numbers(values),"allocate":numbers(call(item,"Allocate",[.number(3)])),"flags":call(item,"Flags",[.number(2)]).iterableValues().map { $0.truth },"labels":call(item,"Labels").iterableValues().map { String(decoding:$0.units,as:UTF16.self) },"constants":numbers(call(item,"Constants"))]
print(String(data:try JSONSerialization.data(withJSONObject:observation,options:[.sortedKeys]),encoding:.utf8)!)
`;
try {
    const input = compileSource(source, { language: 'cs' });
    for (const output of input.outputs) {
        const directory = join(root, output.target); mkdirSync(directory, { recursive: true });
        const projectResult = await CompileXXL2JS(input, {
            source, sourceId: 'SampleBuffer.cs', via: output.target, targets: ['swift'], frontend: compileSource
        });
        const annotated = projectResult.contract.javascript;
        const { SampleBuffer } = await import('data:text/javascript;base64,' + Buffer.from(annotated).toString('base64'));
        assert.deepEqual(Observe(SampleBuffer), expected);
        const recoverJS = Function('return (' + recover + ')')();
        const recovered = new SampleBuffer([1,2,3],5);
        for (let mode=0;mode<8;mode++) assert.equal(recoverJS(recovered,mode),17);
        for (const mode of modes) assert.throws(() => Fail(new SampleBuffer([1, 2, 3], 5), mode), { name: 'RangeError' });
        const generated = projectResult.outputs[0].classes.find(c => c.name === 'SampleBuffer').source;
        writeFileSync(join(directory, 'input.mjs'), annotated);
        writeFileSync(join(directory, 'Generated.swift'), generated + '\n' + Object.values(exceptionClasses).map(text => ConvertClass(PrepareClassArtifact(text, {target:'swift'}), {target:'swift'})).join('\n') + '\n' + Object.entries({...probes, ...allExceptionCases, Recover: recover}).map(([name, text]) => ConvertMethodSource(name, text, { target: 'swift', swiftInstanceTypes: ['SampleBuffer', ...Object.keys(exceptionClasses)] })).join('\n'));
        copyFileSync(SwiftRuntimeSource, join(directory, 'MuScalar.swift'));
        writeFileSync(join(directory, 'main.swift'), host);
        console.log(output.target + ': compiling the complete Swift class...');
        const compilation = Run(swiftc, ['MuScalar.swift', 'Generated.swift', 'main.swift', '-o', 'verify'], directory);
        writeFileSync(join(directory, 'compiler.log'), compilation.stdout + compilation.stderr);
        const executable = nativePath(join(directory, process.platform === 'win32' && !wsl ? 'verify.exe' : 'verify'));
        const actual = Run(executable, [], directory);
        assert.deepEqual(JSON.parse(actual.stdout), expected);
        writeFileSync(join(directory, 'actual.json'), actual.stdout);
        for (const mode of [...modes, ...Object.keys(probes)]) {
            const failure = Run(executable, [mode], directory, true);
            const message = probeMessages[mode] ?? ('RangeError: ' + nativeErrors[mode].message);
            assert.ok(failure.stderr.includes(message), mode + ': ' + failure.stderr);
            assert.ok(!failure.stdout.includes('CONTINUED_AFTER_THROW'));
            writeFileSync(join(directory, mode + '.log'), failure.stderr);
        }
        report.outputs.push({ target: output.target, status: 'passed', nativeOracle: true, boundsFailures: modes.length, throwProbes: Object.keys(probes).length, caughtBounds: modes.length, exceptionCases: Object.keys(allExceptionCases).length });
        save(); console.log(output.target + ': native values, aliases, eight recovered bounds errors, exception semantics and 13 uncaught throws passed.');
    }
    report.swiftRuntimeExecuted = true; report.status = 'passed'; save();
} catch (error) { report.status = 'failed'; report.error = error.message; save(); throw error; }
console.log('Swift end-to-end report:', join(root, 'report.json'));
