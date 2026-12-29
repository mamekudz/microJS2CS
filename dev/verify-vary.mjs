import assert from "node:assert/strict";
import { mkdir, writeFile, copyFile } from "node:fs/promises";
import { GenerateClass } from "gulp-mu-vary/class-generator";
import { ConvertClass, ConvertMethodSource, CppRuntimeHeader, CsRuntimeSource } from "gulp-mu-js2xxl";

const Fn = source => ({ kind: "function", source });
// Independent acceptance fixture; historical game sources remain local.
const models = {
    Base: { modelInfo: { id: 1, isVirtual: true, properties: { value: { type: "int", default: 1 } }, methodes: {
        Change: Fn("function(/*#int*/_value){this.value=_value;}"),
        Round: Fn("function(/*#double*/_value)/*#double*/{return Math.round(_value);}"),
        Int32: Fn("function(/*#double*/_value)/*#int*/{return _value|0;}"),
        OnCommand: Fn("function(/*#int*/_value=7)/*#int*/{return _value+this.value;}")
    } } },
    Left: { modelInfo: { id: 2, isVirtual: true, inherits: ["Base"], properties: { other: { type: "int", default: 2 } } } },
    Right: { modelInfo: { id: 3, isVirtual: true, inherits: ["Base"], properties: { other: { type: "int", default: 3 } } } },
    Concrete: { modelInfo: { id: 4, inherits: ["Left", "Right"], methodes: {
        OnIntoLife: Fn("function()/*#bool*/{this.Base_Change(this.other+3);this.OnCommand=this.Base_OnCommand;return true;}"),
        OnIntoMorph: Fn("function()/*#bool*/{return this.value>0;}")
    } } }
};
const artifact = GenerateClass(models);
const values = [NaN, Infinity, -Infinity, 0, -0, -0.1, -0.5, -0.5000000000000001, 0.5, 1.5, -1.5, 2.4999999999999996, 2147483648, 4294967295, 4294967296, -4294967297, 4503599627370496, 9007199254740991];
const Literal = (value, cpp) => Number.isNaN(value) ? (cpp ? "std::numeric_limits<double>::quiet_NaN()" : "double.NaN") : !Number.isFinite(value) ? (value < 0 ? "-" : "") + (cpp ? "std::numeric_limits<double>::infinity()" : "double.PositiveInfinity") : Object.is(value, -0) ? "-0.0" : Number.isInteger(value) ? String(value) + ".0" : String(value);
const NumericChecks = cpp => values.map(value => {
    const rounded = Math.round(value), call = "x.Base_Round(" + Literal(value, cpp) + ")";
    const same = Number.isNaN(rounded) ? (cpp ? "std::isnan(" : "double.IsNaN(") + call + ")" : cpp ? "std::bit_cast<std::uint64_t>(" + call + ") == std::bit_cast<std::uint64_t>(" + Literal(rounded, true) + ")" : "System.BitConverter.DoubleToInt64Bits(" + call + ") == System.BitConverter.DoubleToInt64Bits(" + Literal(rounded, false) + ")";
    const error = cpp ? 'std::runtime_error("Numeric conformance")' : 'new System.Exception("Numeric conformance")';
    return "if (!(" + same + ")) throw " + error + ";\nif (x.Base_Int32(" + Literal(value, cpp) + ") != " + (value | 0) + ") throw " + error + ";";
}).join("\n");
assert.deepEqual(artifact.plan.virtualModels, ["None", "Base", "Left", "Right"]);
assert.equal(artifact.plan.propertyOwners.other, "Right");
await mkdir("build/vary-cs", { recursive: true });
await mkdir("build/vary-cpp", { recursive: true });
await copyFile(CppRuntimeHeader, "build/vary-cpp/mu_js_runtime.hpp");
await copyFile(CsRuntimeSource, "build/vary-cs/MuJsRuntime.cs");
const types = { _landscape: "int", _conf: "int" };
await writeFile("build/vary-cs/OxydObject.cs", ConvertClass(artifact, { types }));
await writeFile("build/vary-cpp/OxydObject.hpp", ConvertClass(artifact, { types, target: "cpp" }));
await writeFile("build/vary-cs/vary.csproj", '<Project Sdk="Microsoft.NET.Sdk"><PropertyGroup><OutputType>Exe</OutputType><TargetFramework>net10.0</TargetFramework></PropertyGroup></Project>');
await writeFile("build/vary-cs/Program.cs", `
public class Program {
    public static void Main() {
        var x = new OxydObject(0);
        if (!OxydObject.Concrete_StaticOnIntoLifeMeth(x) || x.value != 6 || x.OnCommand() != 13) throw new System.Exception("Inheritance or callback");
        if (!OxydObject.Concrete_StaticOnIntoMorphMeth(x, 4) || x.modelId != 4) throw new System.Exception("Morph dispatch");
        var y = new OxydObject(0); y.Base_Change(9);
        if (x.value != 6) throw new System.Exception("Instance isolation");
        ${NumericChecks(false)}
        System.Console.WriteLine("C# composition, diamond inheritance, delegates, defaults and dispatch passed.");
    }
}`);
await writeFile("build/vary-cpp/main.cpp", `
#include "OxydObject.hpp"
#include <iostream>
#include <bit>
#include <stdexcept>
int main() {
    OxydObject x(0);
    if (!OxydObject::Concrete_StaticOnIntoLifeMeth(&x) || x.value != 6 || x.OnCommand() != 13) throw std::runtime_error("Inheritance or callback");
    if (!OxydObject::Concrete_StaticOnIntoMorphMeth(&x, 4) || x.modelId != 4) throw std::runtime_error("Morph dispatch");
    OxydObject y(0); y.Base_Change(9);
    if (x.value != 6) throw std::runtime_error("Instance isolation");
    ${NumericChecks(true)}
    std::cout << "C++20 composition, diamond inheritance, delegates, defaults and dispatch passed.\\n";
}
`);
assert.throws(() => ConvertMethodSource("Run", "function(){\n/*@ONLY_ALL_OF:UCS\nNative();\n//@END*/\n}", { target: "cpp" }), { code: "MISSING_CPP_VARIANT" });
console.log("Generated build/vary-cs and build/vary-cpp. Compile and execute both acceptance programs.");
