import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdir, mkdtemp, readFile, writeFile } from "node:fs/promises";
import { resolve, join } from "node:path";

const { releases: [release] } = JSON.parse(await readFile("RELEASES.json", "utf8"));
const version = [release.main, release.minor, release.revision].join(".");
const archive = resolve("gulp-mu-js2cs-" + version + ".tgz");
await mkdir("build", { recursive: true });
const directory = await mkdtemp(resolve("build", "package-consumer-"));
await writeFile(join(directory, "package.json"), JSON.stringify({ name: "package-consumer", private: true, type: "module" }));
// Use npm's JS entry point to avoid shell-specific command quoting.
const npm = process.env.npm_execpath;
assert.ok(npm, "Run through npm run verify:package");
execFileSync(process.execPath, [npm, "install", "--ignore-scripts", "--no-audit", "--no-fund", archive],
    { cwd: directory, stdio: "inherit", windowsHide: true });
const installed = JSON.parse(await readFile(join(directory, "node_modules/gulp-mu-js2cs/package.json"), "utf8"));
assert.equal(installed.version, version);
await writeFile(join(directory, "smoke.mjs"), `import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import * as api from "gulp-mu-js2cs";
assert.deepEqual(Object.keys(api), ["ConvertMethod"]);
function Scale(_value) {
    //@CS:{types:{_value:"double",factor:"double"},returnType:"double"}
    const factor = 2;
    return _value * factor;
}
const expected = "public double Scale(double _value) {\\n    double factor = 2;\\n    return _value * factor;\\n}";
assert.equal(api.ConvertMethod("Scale", Scale), expected);
const legacy = Function("return " + Scale.toString().replace("@CS:", "@UCS:"))();
assert.equal(api.ConvertMethod("Scale", legacy), expected);
await writeFile("Packed.cs", "public class Packed {\\n" + expected + "\\n}");
console.log("Installed archive: public ESM import and both metadata spellings passed.");
`);
execFileSync(process.execPath, ["smoke.mjs"], { cwd: directory, stdio: "inherit", windowsHide: true });
await writeFile(join(directory, "Packed.csproj"), '<Project Sdk="Microsoft.NET.Sdk"><PropertyGroup><TargetFramework>net8.0</TargetFramework></PropertyGroup></Project>');
console.log("Compile packed output: dotnet build " + directory);
