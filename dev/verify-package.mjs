import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdir, mkdtemp, readFile, writeFile } from "node:fs/promises";
import { resolve, join } from "node:path";

const { releases: [release] } = JSON.parse(await readFile("RELEASES.json", "utf8"));
const version = [release.main, release.minor, release.revision].join(".");
const archive = resolve("gulp-mu-js2xxl-" + version + ".tgz");
await mkdir("build", { recursive: true });
const directory = await mkdtemp(resolve("build", "package-consumer-"));
await writeFile(join(directory, "package.json"), JSON.stringify({ name: "package-consumer", private: true, type: "module" }));
// Use npm's JS entry point to avoid shell-specific command quoting.
const npm = process.env.npm_execpath;
assert.ok(npm, "Run through npm run verify:package");
execFileSync(process.execPath, [npm, "install", "--ignore-scripts", "--no-audit", "--no-fund", archive],
    { cwd: directory, stdio: "inherit", windowsHide: true });
const installed = JSON.parse(await readFile(join(directory, "node_modules/gulp-mu-js2xxl/package.json"), "utf8"));
assert.equal(installed.version, version);
await writeFile(join(directory, "smoke.mjs"), `import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import * as api from "gulp-mu-js2xxl";
assert.deepEqual(Object.keys(api), ["ConvertClass", "ConvertMethod", "ConvertMethodSource", "CppRuntimeHeader", "CsRuntimeSource", "JavaRuntimeSource", "RustRuntimeSource", "SelectSource", "SwiftRuntimeSource"]);
function Scale(_value) {
    //@CS:{types:{_value:"double",factor:"double"},returnType:"double"}
    const factor = 2;
    return _value * factor;
}
const expected = "public double Scale(double _value) {\\n    double factor = 2;\\n    return _value * factor;\\n}";
assert.equal(api.ConvertMethod("Scale", Scale), expected);
const legacy = Function("return " + Scale.toString().replace("@CS:", "@UCS:"))();
assert.equal(api.ConvertMethod("Scale", legacy), expected);
const scalar = api.ConvertMethodSource("Half", "function(/*#double*/value)/*#double*/{const /*#double*/half=value/2;return half;}");
assert.ok(scalar.includes("value / 2.0"));
assert.equal(api.ConvertMethodSource("Half", "function(/*#double*/value)/*#double*/{const /*#double*/half=value/2;return half;}", { target: "cpp" }), scalar.replace(/^public /, ""));
await writeFile("Packed.cs", "public class Packed {\\n" + expected + "\\n" + scalar + "\\n}");
console.log("Installed archive: public ESM import and both metadata spellings passed.");
const { readFile } = await import("node:fs/promises");
assert.match(await readFile(api.CppRuntimeHeader, "utf8"), /namespace mu_js/);
assert.match(await readFile(api.CsRuntimeSource, "utf8"), /namespace MuJs/);
assert.match(await readFile(api.RustRuntimeSource, "utf8"), /pub mod mu_js/);
assert.match(await readFile(api.JavaRuntimeSource, "utf8"), /public final class MuJs/);
assert.match(api.ConvertMethodSource("Java", "function(){return;}", {target:"java"}), /public static void mu_Java/);
assert.match(api.ConvertMethodSource("Round", "function(\/*#double*\/_value)\/*#double*\/{return Math.round(_value);}", { target: "cpp" }), /mu_js::round/);
const {CompileSource,PortableRuntimeSources}=await import('gulp-mu-js2xxl/compiler');
const {LanguageVariants}=await import('gulp-mu-js2xxl/languages');
const compiled=CompileSource('export function Add(a:number,b:number){return a+b;}',{language:'typescript',targets:['python','kotlin','go']});
assert.equal(compiled.outputs.length,3);
assert.equal(compiled.analysis.methods[0].result.lowered,'double');
for(const runtime of Object.values(PortableRuntimeSources))assert.ok((await readFile(runtime,'utf8')).length>0);
assert.deepEqual(LanguageVariants({language:'rust',artifact:'webassembly'}),['RUST','WASM']);
`);
execFileSync(process.execPath, ["smoke.mjs"], { cwd: directory, stdio: "inherit", windowsHide: true });
await writeFile(join(directory, "package-encryption.test.mjs"), await readFile(new URL("../test/package-encryption.test.mjs", import.meta.url)));
execFileSync(process.execPath, ["--test", "package-encryption.test.mjs"], { cwd: directory, stdio: "inherit", windowsHide: true });
await writeFile(join(directory, "Packed.csproj"), '<Project Sdk="Microsoft.NET.Sdk"><PropertyGroup><TargetFramework>net8.0</TargetFramework><EnableDefaultCompileItems>false</EnableDefaultCompileItems></PropertyGroup><ItemGroup><Compile Include="Packed.cs" /></ItemGroup></Project>');
execFileSync("dotnet", ["build", "--nologo"], { cwd: directory, stdio: "inherit", windowsHide: true });
console.log("Installed archive: generated C# compiled successfully in " + directory);
