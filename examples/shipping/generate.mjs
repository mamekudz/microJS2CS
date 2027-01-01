import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { JavaRuntimeSource, SwiftRuntimeSource } from 'gulp-mu-js2xxl';
import { CompileSource, PortableRuntimeSources } from 'gulp-mu-js2xxl/compiler';
import { ShippingCents, quotes } from './rates.mjs';

const targets = ['cs', 'cpp', 'rust', 'wasm', 'java', 'swift', 'python', 'kotlin', 'go'];
const root = resolve(process.argv[2] ?? 'build/shipping');
const result = CompileSource(ShippingCents.toString(), { targets });
assert.deepEqual(result.outputs.map(output => output.target), targets);
const totals = quotes.map(([grams, subtotal, express, expected]) => {
    const actual = ShippingCents(grams, subtotal, express);
    assert.equal(actual, expected);
    return actual;
});

for (const { target, methods } of result.outputs) {
    const directory = join(root, target);
    mkdirSync(directory, { recursive: true });
    const write = (name, text) => writeFileSync(join(directory, name), text + '\n');
    const method = methods[0].source;
    const runtime = PortableRuntimeSources[target] ?? (target === 'swift' ? SwiftRuntimeSource : null);
    const code = runtime ? readFileSync(runtime, 'utf8') + '\n' + method : method;
    const calls = quotes.map(([grams, subtotal, express]) => {
        const flag = target === 'python' ? (express ? 'True' : 'False') : String(express);
        const prefix = { cs: 'new Rates().', cpp: '', go: 'Mu_' }[target] ?? 'mu_';
        return prefix + 'ShippingCents(' + grams + '.0, ' + subtotal + '.0, ' + flag + ')';
    });
    const lines = format => calls.map(format).join('\n');
    switch (target) {
        case 'cs':
            write('Shipping.csproj', '<Project Sdk="Microsoft.NET.Sdk"><PropertyGroup><OutputType>Exe</OutputType><TargetFramework>net8.0</TargetFramework></PropertyGroup></Project>');
            write('Program.cs', lines(c => 'System.Console.WriteLine(' + c + ');') + '\nclass Rates {\n' + code + '\n}');
            break;
        case 'cpp':
            write('main.cpp', '#include <iostream>\n' + code + '\nint main() {\n' + lines(c => '    std::cout << ' + c + ' << std::endl;') + '\n}');
            break;
        case 'rust':
            write('main.rs', code + '\nfn main() {\n' + lines(c => '    println!("{}", ' + c + ');') + '\n}');
            break;
        case 'wasm':
            write('shipping.rs', code);
            break;
        case 'java':
            write('MuJs.java', readFileSync(JavaRuntimeSource, 'utf8'));
            write('Shipping.java', 'public class Shipping {\n' + code + '\npublic static void main(String[] args) {\n' + lines(c => '    System.out.println(' + c + ');') + '\n}}');
            break;
        case 'swift':
            write('main.swift', code + '\n' + lines(c => 'print(' + c + ')'));
            break;
        case 'python':
            write('main.py', code + '\n' + lines(c => 'print(' + c + ')'));
            break;
        case 'kotlin':
            write('Main.kt', code + '\nfun main() {\n' + lines(c => '    println(' + c + ')') + '\n}');
            break;
        case 'go':
            write('rates.go', code.replace('package generated', 'package main'));
            write('main.go', 'package main\nimport "fmt"\nfunc main() {\n' + lines(c => '    fmt.Println(' + c + ')') + '\n}');
            break;
    }
}
writeFileSync(join(root, 'expected.json'), JSON.stringify(totals) + '\n');
console.log('Generated shipping example for ' + targets.join(', ') + ' in ' + root);
