import { readFile, mkdir, writeFile, copyFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { Expand } from "gulp-mu-vary/core";
import { ParseModelSource } from "gulp-mu-vary/model-source";
import { ConvertMethodSource, CsRuntimeSource } from "gulp-mu-js2xxl";

// Optional read-only acceptance against a locally supplied historical runtime.
// Never copy game sources, binaries or generated game code into the npm package.
const root = process.env.OXYD_ROOT;
const managed = process.env.OXYD_MANAGED;
if (!root || !managed) throw new Error("Set OXYD_ROOT and OXYD_MANAGED to the original source tree and runtime Managed directory.");
const imports = join(root, "dev/apps/unity/Oxyd2D_dev/Assets/Scripts/Imports");
const contract = await readFile(join(imports, "OxydObject.cs"), "utf8");
const types = Object.create(null);
const staticMembers = [];
for (const match of contract.matchAll(/public\s+(static\s+)?((?:const\s+)?[\w.<>,\[\]]+)\s+(\w+)\s*[=;]/g)) {
    types[match[3]] = match[2];
    if (match[1]) staticMembers.push(match[3]);
}
types["OxydColors.COLORCOMPONENTS"] = "int[][]";
for (const name of ["stones", "floors", "things"]) types["OxydObject.LANDSCAPE." + name] = "OxydObject[,]";
const models = {};
for (const file of ["NGPlayerMarbleActors/NGPlayerMarbleActors.ACT.modeltemplate.json", "NGMetalPlatesFloors/NGMetalPlatesFloors.FLR.modeltemplate.json"]) {
    Object.assign(models, Expand(await readFile(join(root, "dev/models/nextgeneration", file), "utf8")));
}
const output = resolve("build/original-compile");
await mkdir(output, { recursive: true });
// Read unambiguous single-int signatures from the host and model declarations.
const methodSignatures = Object.create(null);
function CollectSignatures(text, prefix) {
    const seen = new Set();
    for (const [, name, args] of text.matchAll(/public\s+(?:static\s+)?void\s+(\w+)\s*\(([^)]*)\)/g)) {
        const key = prefix + name;
        const parameter = /^\s*int\s+(\w+)\s*$/.exec(args);
        if (seen.has(key)) delete methodSignatures[key];
        else if (parameter) methodSignatures[key] = { returnType: "void", parameters: [{ name: parameter[1], type: "int" }] };
        seen.add(key);
    }
}
CollectSignatures(contract, "");
CollectSignatures(await readFile(join(imports, "OxydLandscape.cs"), "utf8"), "OxydObject.LANDSCAPE.");
const inputs = [];
for (const [id, source] of Object.entries(models)) {
    const model = ParseModelSource(source, { duplicateKeys: "last" });
    for (const [table, isStatic] of [["methodes", false], ["staticMethodes", true]]) {
        for (const [name, method] of Object.entries(model.modelInfo[table] ?? {})) {
            const key = id + "_" + name;
            const parameter = /^function\s*\(\s*\/\*#int\*\/\s*(\w+)\s*\)/.exec(method.source);
            if (parameter) methodSignatures[key] = { parameters: [{ name: parameter[1], type: "int" }] };
            inputs.push({ key, source: method.source, isStatic });
        }
    }
}
const methods = inputs.map(({ key, source, isStatic }) => ConvertMethodSource(key, source,
    { types, staticMembers, methodSignatures, className: "OxydObject", static: isStatic }));
await writeFile(join(output, "Converted.cs"), "using System; using System.Collections.Generic; using UnityEngine; using Newtonsoft.Json.Linq; public class Converted:OxydObject {public Converted(OxydLandscape landscape):base(landscape){}\n" + methods.join("\n") + "\n}");
await copyFile(CsRuntimeSource, join(output, "MuJsRuntime.cs"));
const Xml = value => value.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");
await writeFile(join(output, "original.csproj"), '<Project Sdk="Microsoft.NET.Sdk"><PropertyGroup><TargetFramework>net10.0</TargetFramework><NoWarn>0108</NoWarn></PropertyGroup><ItemGroup>' + ["Assembly-CSharp", "Newtonsoft.Json", "UnityEngine.CoreModule"].map(name => '<Reference Include="' + name + '"><HintPath>' + Xml(join(managed, name + ".dll")) + '</HintPath></Reference>').join("") + '</ItemGroup></Project>');
console.log(JSON.stringify({ models: Object.keys(models).length, methods: methods.length, output, status: "generated; compilation and game execution are separate checks" }));
