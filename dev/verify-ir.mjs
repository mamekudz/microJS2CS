import { mkdir, writeFile, copyFile } from "node:fs/promises";
import { ConvertMethodSource, CsRuntimeSource, CppRuntimeHeader } from "gulp-mu-js2xxl";

// The unchanged JavaScript functions are the independent execution oracle.
const fixtures = [
    function Arithmetic(/*#double*/x)/*#double*/ { const /*#double*/y = (x + 1) / 2; return y * y - x; },
    function Choose(/*#double*/x)/*#double*/ { let /*#double*/y = x; if (x > 0) { const /*#double*/y = 2; return y / x; } return y; },
    function Round(/*#double*/x)/*#double*/ { return Math.round(x); },
    function Root(/*#double*/x)/*#double*/ { return Math.sqrt(x); },
    function Half(/*#double*/x)/*#double*/ { return x < 0 ? -0 : 1 / 2; },
    function Compare(/*#double*/x)/*#bool*/ { return (x === x) && !(x < 0 || x > 2); },
    function Literal(/*#double*/x)/*#double*/ { return x < 0 ? 1e400 : 0x20000000000001; }
];
let seed = 0x12345678;
const values = [NaN, Infinity, -Infinity, 0, -0, -0.5, 0.49999999999999994, 1.5, -1.5, Number.MIN_VALUE, -Number.MIN_VALUE, Number.MAX_VALUE, 2 ** 53];
for (let i = 0; i < 64; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    values.push((seed - 2 ** 31) / 1024);
}
const Literal = (n, cpp) => Number.isNaN(n) ? (cpp ? "std::numeric_limits<double>::quiet_NaN()" : "double.NaN") : !Number.isFinite(n) ? (n < 0 ? "-" : "") + (cpp ? "std::numeric_limits<double>::infinity()" : "double.PositiveInfinity") : Object.is(n, -0) ? "-0.0" : /[.eE]/.test(String(n)) ? String(n) : n + ".0";
for (const cpp of [false, true]) {
    const directory = "build/ir-" + (cpp ? "cpp" : "cs");
    await mkdir(directory, { recursive: true });
    await copyFile(cpp ? CppRuntimeHeader : CsRuntimeSource, directory + (cpp ? "/mu_js_runtime.hpp" : "/MuJsRuntime.cs"));
    const methods = fixtures.map(fn => ConvertMethodSource(fn.name, fn.toString(), { target: cpp ? "cpp" : "cs", static: true })).join("\n");
    const checks = fixtures.flatMap(fn => values.map(value => {
        const expected = fn(value), call = (cpp ? "Kernel::" : "Kernel.") + fn.name + "(" + Literal(value, cpp) + ")";
        const equal = typeof expected === "boolean" ? call + " == " + expected : Number.isNaN(expected) ? (cpp ? "std::isnan(" : "double.IsNaN(") + call + ")" : cpp ? "std::bit_cast<std::uint64_t>(" + call + ") == std::bit_cast<std::uint64_t>(" + Literal(expected, cpp) + ")" : "System.BitConverter.DoubleToInt64Bits(" + call + ") == System.BitConverter.DoubleToInt64Bits(" + Literal(expected, cpp) + ")";
        return "if (!(" + equal + ")) throw " + (cpp ? "std::runtime_error(" : "new System.Exception(") + JSON.stringify(fn.name + " failed for " + String(value)) + ");";
    })).join("\n");
    const message = fixtures.length * values.length + " IR checks against JavaScript passed.";
    if (cpp) await writeFile(directory + "/main.cpp", '#include "mu_js_runtime.hpp"\n#include <bit>\n#include <iostream>\n#include <limits>\n#include <stdexcept>\nstruct Kernel {\n' + methods + '\n};\nint main() {\n' + checks + '\nstd::cout << "' + message + '\\n";\n}');
    else {
        await writeFile(directory + "/ir.csproj", '<Project Sdk="Microsoft.NET.Sdk"><PropertyGroup><OutputType>Exe</OutputType><TargetFramework>net10.0</TargetFramework></PropertyGroup></Project>');
        await writeFile(directory + "/Program.cs", "class Kernel {\n" + methods + "\n}\nclass Program { static void Main() {\n" + checks + '\nSystem.Console.WriteLine("' + message + '");\n} }');
    }
}
console.log("Generated build/ir-cs and build/ir-cpp; compile and execute both to verify semantics.");
