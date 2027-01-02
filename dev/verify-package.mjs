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
import { InspectWasm } from "gulp-mu-js2xxl/wasm";
import { PackageSite } from "gulp-mu-js2xxl/site";
import { CreateSiteHandler } from "gulp-mu-js2xxl/service-worker";
const site = await PackageSite({project:'test',version:'1',outputDir:'site',access:'public-anonymous',
    files:[{name:'index.html',bytes:new TextEncoder().encode('ok')}]});
assert.equal(typeof CreateSiteHandler({...site,baseURL:'https://example.test/'}),'function');
assert.equal(InspectWasm(Uint8Array.of(0,97,115,109,1,0,0,0)).bytes, 8);
assert.deepEqual(Object.keys(api), ["AnalyzeProject", "CompileXXL2JS", "ConvertClass", "ConvertMethod", "ConvertMethodSource", "ConvertProject", "CppRuntimeHeader", "CsRuntimeSource", "DescribeNativeType", "JavaRuntimeSource", "ProjectDiagnostic", "RustRuntimeSource", "SelectSource", "SwiftRuntimeSource"]);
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
const {PrepareClassArtifact}=await import('gulp-mu-js2xxl/class');
const prepared=PrepareClassArtifact('class Point {constructor(/*#double*/x){this.x=x;} Read()/*#double*/{return this.x;}}',{types:{x:'double'}});
for(const target of ['python','kotlin','go'])assert.match(api.ConvertClass(prepared,{target}),/MuClass_Point/);
const base='class Base {constructor(/*#double*/x){this.x=x;} Add(/*#double*/v)/*#double*/{return this.x+=v;}}';
const child='class Child extends Base {constructor(/*#double*/x,/*#double*/y){super(x);this.y=y;} Sum()/*#double*/{return this.x+this.y;}}';
const inherited=PrepareClassArtifact(child,{types:{x:'double',y:'double'},bases:{Base:base}});
for(const target of ['python','kotlin','go'])assert.match(api.ConvertClass(inherited,{target}),/MuClass_Base/);
const {LanguageVariants}=await import('gulp-mu-js2xxl/languages');
const compiled=CompileSource('export function Add(a:number,b:number){return a+b;}',{language:'typescript',targets:['python','kotlin','go']});
assert.equal(compiled.outputs.length,3);
assert.equal(compiled.analysis.methods[0].result.lowered,'double');
const expanded=CompileSource('export function Identity(a:number[]):number[]{return a;} export function Make(x:number):(y:number)=>number{return (y:number)=>x+y;} export function MakeZero(x:number):()=>number{return ()=>x;} export function Counter(x:number):()=>number{return ()=>++x;}',{language:'typescript',targets:['python','kotlin','go']});
assert.equal(expanded.outputs.length,3);
assert.ok(expanded.outputs.every(output=>output.methods.length===4));
const latest=CompileSource('export function Make2(n:number):(x:number,y:number)=>number{return (x:number,y:number)=>n+=x-y;} export function Copy(a:number[]):number[]{return a.slice();}',{language:'typescript',targets:['python','kotlin','go']});
assert.ok(latest.outputs.every(output=>output.methods.length===2));
const collections=CompileSource('export function Make():Map<number,number>{const m=new Map<number,number>();m.set(1,2);return m;} export function Count(s:Set<number>):number{s.add(2);return s.size;}',{language:'typescript',targets:['python','kotlin','go']});
assert.ok(collections.outputs.every(output=>output.methods.length===2));
const iterators=CompileSource('export function Make():Map<boolean,number>{return new Map<boolean,number>();} export function Done(m:Map<boolean,number>):()=>boolean{const it=m.keys();return ()=>it.next().done===true;}',{language:'typescript',targets:['python','kotlin','go']});
assert.ok(iterators.outputs.every(output=>output.methods.length===2));
const mixed=CompileSource('export function Count():number{const m=new Map<unknown,number>();m.set(1,2).set(true,3).set("1",4).set({},5);let n=0;for(const key of m.keys()){n+=m.get(key)??0;}return n;}',{language:'typescript',targets:['python','kotlin','go']});
assert.ok(mixed.outputs.every(output=>output.methods.length===1));
const objects=CompileSource('export function Run():number{const o={n:0,next(){this.n=this.n+1;return {value:this.n,done:this.n>2};},[Symbol.iterator](){return this;}};let total=0;for(const x of o){total+=x;}return total;}',{language:'typescript',targets:['python','kotlin','go']});
assert.ok(objects.outputs.every(output=>output.methods.length===1));
const prototypes=CompileSource('export function Run():number{const p={n:1,get value(){return this.n;},set value(x:number){this.n=x;},add(x:number){return this.n+x;}};const o:typeof p=Object.create(p);o.value=3;return o.add(2);}',{language:'typescript',targets:['python','kotlin','go']});
assert.ok(prototypes.outputs.every(output=>output.methods.length===1));
const reflected=CompileSource('export function Run():number{const p={n:4,add(x:number){return this.n+x;}};const o={__proto__:p,n:7,add(x:number=2,...rest:number[]){return super.add(x)+rest.length;}};Object.defineProperty(o,"extra",{value:3});return o.add(undefined,3)+Reflect.get(o,"extra");}',{language:'typescript',targets:['python','kotlin','go']});
assert.ok(reflected.outputs.every(output=>output.methods.length===1));
const parameters=CompileSource('export function F({x=2}:{x?:number}={},...rest:number[]):number{return x+rest.length;} export function Run():number{return F(undefined,3,4);}',{language:'typescript',targets:['python','kotlin','go']});
assert.ok(parameters.outputs.every(output=>output.methods.length===2));
const bridges=CompileSource('export function Counter(n:number=0,next:()=>number=()=>++n):()=>number{return next;} export function Run():number{const f=Counter();return f()+f();}',{language:'typescript',targets:['python','kotlin','go']});
assert.ok(bridges.outputs.every(output=>output.methods.length===2));
for(const runtime of Object.values(PortableRuntimeSources))assert.ok((await readFile(runtime,'utf8')).length>0);
assert.deepEqual(LanguageVariants({language:'rust',artifact:'webassembly'}),['RUST','WASM']);
`);
execFileSync(process.execPath, ["smoke.mjs"], { cwd: directory, stdio: "inherit", windowsHide: true });
// Run the exact README examples from the installed archive in the consumer project.
const packageRoot = join(directory, "node_modules/gulp-mu-js2xxl");
const readme = (await readFile(join(packageRoot, "README.md"), "utf8")).replaceAll("\r\n", "\n");
const locales = JSON.parse(await readFile("dev/docs/languages.json", "utf8"));
const samples = [...readme.matchAll(/\x60{3}js\n([\s\S]*?)\x60{3}/g)].map(match => match[1]);
for (const marker of ["import { ShippingCents }", "import { CompileSource }"]) {
    const copies = samples.filter(source => source.startsWith(marker));
    assert.equal(copies.length, locales.active.length);
    assert.equal(new Set(copies).size, 1);
    await writeFile(join(directory, "readme-example.mjs"), copies[0]);
    const output = execFileSync(process.execPath, ["readme-example.mjs"], { cwd: directory, encoding: "utf8", windowsHide: true });
    if (marker.includes("ShippingCents")) assert.deepEqual(output.trim().split(/\r?\n/), ["600", "1890"]);
    else for (const target of ["python", "kotlin", "go"]) assert.match(output, new RegExp("^" + target + " ", "m"));
}
const phpSamples = samples.filter(source => source.includes('writeFileSync("example.php"'));
const bridges = samples.filter(source => source.includes('writeFileSync("Demo.php"'));
const demos = [...readme.matchAll(/\x60{3}csharp\n(public static class Demo \{[\s\S]*?)\x60{3}/g)]
    .map(match => match[1]).filter(source => source.includes("double Twice("));
const counters = samples.filter(source => source.includes("await CompileXXL2JS(input,"));
const checks = samples.filter(source => source.includes("await AnalyzeProject(options)"));
for (const examples of [bridges, demos, counters, checks]) {
    assert.equal(examples.length, locales.active.length);
    assert.equal(new Set(examples).size, 1);
}
if (process.env.MU_VERIFY_XXL2JS === "1" || process.env.MU_XXL2JS_ENTRY) {
    // Execute the unmodified README with its documented peer installed in the consumer.
    const peer = JSON.parse(await readFile("package.json", "utf8")).devDependencies["gulp-mu-xxl2js"];
    execFileSync(process.execPath, [npm,"install","--ignore-scripts","--no-audit","--no-fund","gulp-mu-xxl2js@"+peer],
        {cwd:directory, stdio:"inherit", windowsHide:true});
    const options = { cwd: directory, encoding: "utf8", windowsHide: true };
    await writeFile(join(directory, "Demo.cs"), demos[0]);
    await writeFile(join(directory, "bridge.mjs"), bridges[0]);
    await writeFile(join(directory, "counter.mjs"), counters[0]);
    await writeFile(join(directory, "check.mjs"), checks[0]);
    assert.deepEqual(execFileSync(process.execPath, ["check.mjs"], options).trim().split(/\r?\n/), ["php 2", "swift 2"]);
    console.log("Installed archive: README multi-file analysis and PHP/Swift conversion passed.");
    assert.equal(execFileSync(process.execPath, ["counter.mjs"], options).trim(), "Counter, Counter");
    assert.equal(execFileSync(process.execPath, ["bridge.mjs"], options).trim(), "7");
    if (process.env.MU_PHP) {
        assert.equal(execFileSync(process.env.MU_PHP, ["-n", "Demo.php"], options).trim(), "7");
        console.log("Installed archive: C# via annotated JavaScript to PHP returned 7 in both runtimes.");
    }
}
assert.equal(phpSamples.length, locales.active.length);
assert.equal(new Set(phpSamples).size, 1);
await writeFile(join(directory, "generate.mjs"), phpSamples[0]);
execFileSync(process.execPath, ["generate.mjs"], { cwd: directory, windowsHide: true });
assert.match(await readFile(join(directory, "example.php"), "utf8"), /class MuClass_Basket/);
if (process.env.MU_PHP) {
    const output = execFileSync(process.env.MU_PHP, ["-n", "example.php"], { cwd: directory, encoding: "utf8", windowsHide: true });
    assert.equal(output, "12");
    console.log("Installed archive: PHP README example returned 12.");
}
const views = [...readme.matchAll(/\x60{3}php\n([\s\S]*?)\x60{3}/g)]
    .map(match => match[1]).filter(source => source.includes("MuEventTarget::useLiveChromium"));
assert.equal(views.length, locales.active.length);
assert.equal(new Set(views).size, 1);
if (process.env.MU_PHP && process.env.MU_CHROMIUM) {
    await writeFile(join(directory, "view.php"), views[0]);
    execFileSync(process.env.MU_PHP, ["-n", "view.php"], {
        cwd: directory, windowsHide: true, timeout: 45000,
        env: { ...process.env, NODE_BIN: process.execPath, CHROME_BIN: process.env.MU_CHROMIUM }
    });
    const png = await readFile(join(directory, "total.png"));
    assert.equal(png.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [320, 80]);
    console.log("Installed archive: PHP README view rendered at 320 x 80.");
}
const documents = ["docs/microgulp-ready.png", "docs/logo-readme.png"];
for (const locale of locales.active) {
    for (const ext of ["pdf", "docx"]) documents.push("docs/microJS2XXL-" + locales.outputCodes[locale] + "." + ext);
}
for (const file of documents) assert.ok((await readFile(join(packageRoot, file))).equals(await readFile(file)), file);
console.log("Installed archive: README examples, both logos and eight DOCX/PDF pairs passed.");
// Generate all targets via the installed public entry points from a clean consumer.
execFileSync(process.execPath, ["node_modules/gulp-mu-js2xxl/examples/shipping/generate.mjs"], { cwd: directory, stdio: "inherit", windowsHide: true });
assert.deepEqual(JSON.parse(await readFile(join(directory, "build/shipping/expected.json"), "utf8")), [-1,490,1090,790,0,600,1390,1290,1890,-1,-1]);
await writeFile(join(directory, "package-encryption.test.mjs"), await readFile(new URL("../test/package-encryption.test.mjs", import.meta.url)));
execFileSync(process.execPath, ["--test", "package-encryption.test.mjs"], { cwd: directory, stdio: "inherit", windowsHide: true });
await writeFile(join(directory, "Packed.csproj"), '<Project Sdk="Microsoft.NET.Sdk"><PropertyGroup><TargetFramework>net8.0</TargetFramework><EnableDefaultCompileItems>false</EnableDefaultCompileItems></PropertyGroup><ItemGroup><Compile Include="Packed.cs" /></ItemGroup></Project>');
execFileSync("dotnet", ["build", "--nologo"], { cwd: directory, stdio: "inherit", windowsHide: true });
console.log("Installed archive: generated C# compiled successfully in " + directory);
