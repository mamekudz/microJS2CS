import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { ConvertProject } from 'gulp-mu-js2xxl';
import { PortableRuntimeSources } from 'gulp-mu-js2xxl/compiler';
import { BuildWasm } from 'gulp-mu-js2xxl/wasm';

const root = resolve('build/compiler180');
mkdirSync(root, {recursive:true});
const cwd = mkdtempSync(join(root, 'comparison-'));
const run = (exe, args) => execFileSync(exe, args, {cwd, encoding:'utf8', windowsHide:true, timeout:120000});
const write = (name, data) => writeFileSync(join(cwd, name), data);
const counter = `public class Counter {
    public double Value { get; set; }
    public Counter(double value) { Value = value; }
    public double Add(double n) { Value += n; return Value; }
}`;
const scalar = 'public static class Demo { public static double Twice(double x) => x * 2.0; }';
write('Native.csproj', '<Project Sdk="Microsoft.NET.Sdk"><PropertyGroup><OutputType>Exe</OutputType><TargetFramework>net8.0</TargetFramework></PropertyGroup></Project>');
write('Program.cs', `var c = new Counter(3.5);
var before = c.Value;
var after = c.Add(-4);
c.Value = 0;
System.Console.Write(System.Text.Json.JsonSerializer.Serialize(new[] {
    before, after, c.Add(1.25), c.Value, Demo.Twice(3.5), Demo.Twice(-2), Demo.Twice(0)
}));
${counter}
${scalar}`);
run('dotnet',['build','Native.csproj','-o','bin/output','--nologo']);
const expected = JSON.parse(run('dotnet',['bin/output/Native.dll']));
for (const via of ['javascript','typescript']) {
    const instance = await ConvertProject({source:counter, sourceId:'Counter.cs', via, targets:['php']});
    const result = await ConvertProject({source:scalar, sourceId:'Demo.cs', via, targets:['php','wasm']});
    const program = [readFileSync(PortableRuntimeSources.php, 'utf8'),
        instance.outputs[0].classes[0].source, result.outputs[0].methods[0].source,
        `$c = new MuClass_Counter(3.5);
$before = $c->mu_get_Value();
$after = $c->mu_Add(-4);
$c->mu_set_Value(0);
echo json_encode([$before,$after,$c->mu_Add(1.25),$c->mu_get_Value(),mu_Twice(3.5),mu_Twice(-2),mu_Twice(0)]);`];
    const file = via + '.php';
    write(file, program.join('\n'));
    assert.deepEqual(JSON.parse(run(process.env.MU_PHP ?? 'php',['-n',file])), expected);
    const { javascript, symbols } = result.contract;
    const methods = symbols.map(({name,start,end}) => ({name,source:javascript.slice(start,end)}));
    const { bytes } = await BuildWasm({runtime:false,options:{rustCompatibility:false},methods,requiredExports:['mu_Twice']});
    const { instance: wasm } = await WebAssembly.instantiate(bytes);
    assert.deepEqual([3.5,-2,0].map(x => wasm.exports.mu_Twice(x)), expected.slice(-3));
    console.log(JSON.stringify({via,expected,php:'passed',wasm:'passed'}));
}
