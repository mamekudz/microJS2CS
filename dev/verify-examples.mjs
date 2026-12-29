import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { ConvertMethod } from "gulp-mu-js2xxl";
import { Meter } from "../demos/Meter.mjs";
import "../demos/Meter.extra.mjs";
import { Scale } from "../demos/Scale.mjs";

function Meta(_value) {
    //@CS:{types:{_value:"double",factor:"double"},returnType:"double"}
    const factor = 2;
    return _value * factor;
}
function Echo(/*#int[]*/_values)/*#int[]*/ {
    return _values;
}
function Stop() {
    return;
}
function Advance(/*#double*/_position)/*#double*/ {
    return _position + 1;
}

await mkdir("build/verification", { recursive: true });
const methods = [["Scale", Meter.prototype.Scale], ["Offset", Meter.prototype.Offset],
    ["Meta", Meta], ["Echo", Echo], ["Stop", Stop], ["Advance", Advance], ["CheckedScale", Scale]];
await writeFile("build/verification/Examples.cs", "public class Examples {\n" +
    methods.map(([_name, _method]) => ConvertMethod(_name, _method)).join("\n") + "\n}\n");
await writeFile("build/verification/Verification.csproj", '<Project Sdk="Microsoft.NET.Sdk"><PropertyGroup><OutputType>Exe</OutputType><TargetFramework>net8.0</TargetFramework></PropertyGroup></Project>');
await writeFile("build/verification/Program.cs", `using System;
class Program {
    static void Main() {
        var example = new Examples();
        if (example.Scale(3) != 6 || example.Meta(3) != 6 || example.Offset(3) != 4) throw new Exception("Arithmetic");
        var values = new int[] { 1, 2 };
        if (!Object.ReferenceEquals(values, example.Echo(values))) throw new Exception("Array");
        example.Stop();
        double position = example.Advance(16777216d);
        float rounded = 16777216f + 1f;
        if (position != 16777217d || rounded != 16777216f) throw new Exception("Precision");
        double relative = position - 16777216d;
        var vector = new UnityEngine.Vector3((float)relative, 0f, 0f);
        if (vector.x != 1f || position != 16777217d) throw new Exception("API boundary");
        if (example.CheckedScale(3) != 6) throw new Exception("Variant");
        try { example.CheckedScale(int.MaxValue); throw new Exception("Missing overflow"); } catch (OverflowException) {}
        Console.WriteLine("C# examples and binary64 / binary32 assertions passed.");
    }
}
// Signature-only stand-in; this does not test the Unity runtime.
namespace UnityEngine {
    public struct Vector3 {
        public float x, y, z;
        public Vector3(float _x, float _y, float _z) { x = _x; y = _y; z = _z; }
    }
}
`);
assert.equal(Advance(16777216), 16777217);
assert.equal(Math.fround(Math.fround(16777216) + Math.fround(1)), 16777216);
if (process.env.MU_BUILD_FILTER) {
    const { default: Filter } = await import(pathToFileURL(resolve(process.env.MU_BUILD_FILTER)));
    const text = await readFile(new URL("../demos/Scale.mjs", import.meta.url), "utf8");
    const cs = Filter({ text, mode: "remove", unityvariants: ["CS"] });
    assert.deepEqual(cs.trimEnd().split(/\r?\n/), [
        "export function Scale(_value) {",
        "####C####    return checked(_value * 2);",
        "}"
    ]);
    const web = Filter({ text, mode: "remove", unityvariants: ["JS"] });
    assert.ok(!web.includes("checked") && !web.includes("//@END"));
    await writeFile("build/verification/Scale.web.mjs", web);
    const { Scale: WebScale } = await import(pathToFileURL(resolve("build/verification/Scale.web.mjs")));
    assert.equal(WebScale(3), 6);
    assert.equal(Scale(3), WebScale(3));
    console.log("Local build-filter combination passed.");
}
console.log("Generated build/verification; compile with dotnet run --project build/verification.");
