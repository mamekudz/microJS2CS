<p align="center"><img src="https://raw.githubusercontent.com/mamekudz/microJS2XXL/main/docs/logo-readme.png" alt="µJS2XXL" width="360"></p>

<p align="center"><a href="https://microgulp.dev/en/ready/"><img src="https://raw.githubusercontent.com/mamekudz/microJS2XXL/main/docs/microgulp-ready.png" alt="µGulp Ready" width="110"></a></p>

# µJS2XXL

[English](#english) · [Deutsch](#deutsch) · [Español](#espa%C3%B1ol) · [Français](#fran%C3%A7ais) · [Русский](#%D1%80%D1%83%D1%81%D1%81%D0%BA%D0%B8%D0%B9) · [日本語](#%E6%97%A5%E6%9C%AC%E8%AA%9E) · [한국어](#%ED%95%9C%EA%B5%AD%EC%96%B4) · [简体中文](#%E7%AE%80%E4%BD%93%E4%B8%AD%E6%96%87)

[npm · gulp-mu-js2xxl](https://www.npmjs.com/package/gulp-mu-js2xxl) · 1.9.0 · MIT · [µXXL2JS on npm](https://www.npmjs.com/package/gulp-mu-xxl2js)

---

## English

µJS2XXL converts shared application logic into source code for ten targets. Start with annotated JavaScript or a supported subset of TypeScript. The examples below use C# by default. Chapter 34 shows how to generate and test nine variants.

### Install

Requires Node.js 20 or later.

```sh
npm install --save-dev --save-exact gulp-mu-js2xxl@1.9.0
```

The former package `gulp-mu-js2cs` was renamed to `gulp-mu-js2xxl`. Update package dependencies and import paths when migrating.

### Quick start

```js
import { ConvertMethodSource } from "gulp-mu-js2xxl";

const source = "function(/*#double*/value)/*#double*/ { return value * 2; }";
const csharp = ConvertMethodSource("Scale", source);
console.log(csharp);
```

The default target is C#. Select another supported target with the options argument, for example `{ target: "cpp" }`. The converter returns source text; the consuming project supplies the surrounding application, required companion runtime and compiler toolchain.

### Shipping costs for nine targets

ShippingCents takes the weight in grams, the order subtotal in cents and an express flag. Up to 5 kg, standard shipping is free from 7500 cents. Express adds 600 cents. At 5000 g and 7500 cents, express shipping costs 600 cents. At 5001 g it costs 1890 cents. A result of −1 means the order cannot be shipped.

```js
import { ShippingCents } from
    "./node_modules/gulp-mu-js2xxl/examples/shipping/rates.mjs";
console.log(ShippingCents(5000, 7500, true)); // 600
console.log(ShippingCents(5001, 7500, true)); // 1890
```

From the project directory, run the generator after installing the package. It writes source files to build/shipping. Run the Python example and compare the eleven lines with expected.json in that directory.

```sh
node node_modules/gulp-mu-js2xxl/examples/shipping/generate.mjs
python build/shipping/python/main.py
```

With all toolchains installed, run the verifier. It builds and runs all nine variants, including WebAssembly via Rust. It compares 99 results with JavaScript and fixed expected prices.

```sh
node node_modules/gulp-mu-js2xxl/examples/shipping/verify.mjs
```

[Source files and prerequisites](https://github.com/mamekudz/microJS2XXL/tree/main/examples/shipping)

### TypeScript input and direct output

CompileSource checks the input and returns method fragments. Save the example as a .mjs file and run it with Node.js. The program prints three versions of the same function. The caller adds the runtime from PortableRuntimeSources and builds the application.

```js
import { CompileSource } from "gulp-mu-js2xxl/compiler";
const source = "export function Fee(x: number): number { return x + 600; }";
const result = CompileSource(source, {
    language: "typescript",
    targets: ["python", "kotlin", "go"]
});
for (const output of result.outputs) {
    console.log(output.target, output.methods[0].source);
}
```

For Python, Kotlin and Go, `CompileTypeScriptProject` links named imports and runs `const` and `let` initializers once in dependency order. Type-only imports do not trigger execution. Unary callbacks accept and return numbers, strings and booleans. Maps can also store strings, booleans and object references.

### More practical examples

#### Compile and run WebAssembly

Save this as generate-wasm.mjs and run it with Node.js. This scalar example needs a Rust compiler with the wasm32-unknown-unknown target.

```js
import { ConvertMethodSource } from "gulp-mu-js2xxl";
import { writeFile } from "node:fs/promises";
const source = "function(/*#double*/value)/*#double*/" +
    "{ return value * 2; }";
await writeFile("module.rs",
    ConvertMethodSource("Scale", source, { target: "wasm" }));
```

Compile the generated Rust file:

```sh
rustc --edition=2024 --target wasm32-unknown-unknown --crate-type cdylib module.rs -O -o module.wasm
```

Then run the following Node.js module in the same directory. The result is 6.

```js
import { readFile } from "node:fs/promises";
const { instance } = await WebAssembly.instantiate(
    await readFile("module.wasm"), {});
console.log(instance.exports.mu_Scale(3)); // 6
```

#### Encrypt bytes and recover them unchanged

This local roundtrip demonstrates the separate packaging API. The key exists only for this process. Production key storage and authorized online key delivery are separate responsibilities; do not embed a shared secret in a public client.

```js
import { GenerateKey, EncryptBytes, DecryptBytes }
    from "gulp-mu-js2xxl/package";
const key = GenerateKey();
const metadata = {
    keyId: "demo-key", packageId: "demo-data",
    release: "demo", contentType: "application/octet-stream"
};
try {
    const packed = await EncryptBytes(new Uint8Array([1, 2, 3]),
        { key, metadata });
    const result = await DecryptBytes(packed,
        { key, expected: metadata });
    console.log([...result.bytes].join(",")); // 1,2,3
} finally {
    key.fill(0);
}
```

#### Load an unencrypted user level

In a browser application, replace the example File with the file selected by the user. The plaintext policy is explicit; validate the game's level schema separately. No game code is executed here.

```js
import { LoadBytes } from "gulp-mu-js2xxl/browser";
const file = new File(['{"name":"User room"}'], "room.json",
    { type: "application/json" });
const result = await LoadBytes(file, { policy: "allow-plaintext" });
console.log(result.authenticated); // false
console.log(JSON.parse(new TextDecoder().decode(result.bytes)).name);
// User room
```

### Targets and integrations

| Target | Available path |
| --- | --- |
| C# and C++20 | Direct source output, with documented scalar and reference-runtime contracts |
| Rust and WebAssembly | Rust source output; compile the WASM target with Rust to produce a `.wasm` module |
| Java/JVM | Java source output and companion runtime |
| Swift | Direct source output with a Swift runtime; an alternative native Rust/C-ABI binding is also available |
| Kotlin | Direct source output or a JVM adapter for generated Java |
| Python | Direct source output or a native Rust binding via ctypes |
| Go | Direct source output or a native Rust binding via cgo |
| PHP | Functions, closures, dense arrays, Map, Set and classes (`MuScalar.php`) |
| TypeScript | Type-checked input for supported functions and type declarations for public APIs |

Supported syntax and semantics vary by target. See the [target matrix](https://github.com/mamekudz/microJS2XXL/blob/main/TARGETS.json) and the [compiler guides](https://github.com/mamekudz/microJS2XXL/tree/main/docs/compiler). Direct Swift includes classes, closures, collections and a bounded UTF-16 RegExp engine. Its advanced RegExp features and Apple-device acceptance remain limited as described in the [Swift RegExp contract](https://github.com/mamekudz/microJS2XXL/blob/main/docs/compiler/swift-regexp-018.de-DE.md).

### PHP 8.4 CLI

Save as `generate.mjs` and run `node generate.mjs`. `php example.php` prints `12`.

```js
import { readFileSync, writeFileSync } from "node:fs";
import { CompileTypeScriptProject, PortableRuntimeSources } from "gulp-mu-js2xxl/compiler";

const files = {
    "prices.ts": `export function Minimum(): number { return 0; }
    export default class PriceList {
        constructor(public items: number[]) {}
        get total(): number {
            const prices = new Map<number, number>();
            prices.set(1, 5).set(2, 7);
            let sum = 0;
            for (const id of this.items) sum += prices.get(id) ?? 0;
            return sum;
        }
    }`,
    "source.ts": `import Base, * as catalog from "./prices";
    export async function ReadMinimum(path: string): Promise<number> {
        const prices = await import(path);
        return prices.Minimum();
    }
    export class Basket extends Base {
        #discount = 0;
        constructor(items: number[], rebate: number = 0) {
            super(items);
            this.rebate = rebate;
        }
        #clamp(min: number, value: number): number { return Math.max(min, value); }
        private set rebate(value: number) {
            const limits: [number] = [catalog.Minimum()];
            const clamp = this.#clamp.bind(this, ...limits);
            this.#discount = clamp(value);
        }
        private get rebate(): number { return this.#discount; }
        override get total(): number { return super.total - this.rebate; }
        async delayedTotal(): Promise<number> {
            await new Promise<void>(resolve => setTimeout(resolve, 1));
            return this.total;
        }
        async *[Symbol.asyncIterator]() { yield await this.delayedTotal(); }
    }
    export async function First(basket: Basket): Promise<number> {
        for await (const total of basket) return total;
        return 0;
    }`
};
const [php] = CompileTypeScriptProject("source.ts", files, { targets: ["php"] }).outputs;
const runtime = readFileSync(PortableRuntimeSources.php, "utf8");
const program = [runtime, ...php.methods.map(m => m.source),
    "$basket = new MuClass_Basket(new MuArray([1.0, 2.0]), MuPromise::await(mu_ReadMinimum('./prices')) - 2.0);",
    "echo MuPromise::await(mu_First($basket));"
];
writeFileSync("example.php", program.join("\n"), { flag: "wx" });
```

The basket adds 5 and 7 to produce 12. Chapter 35 explains the PHP runtime and shows how to render a view as a PNG.

#### Layout and live frames

Save this example as view.php next to node_modules. Set NODE_BIN and CHROME_BIN to the absolute paths of Node.js and Chromium. Run php view.php to create a two-column PNG. PHP must allow proc_open.

```php
<?php
$dir = __DIR__ . '/node_modules/gulp-mu-js2xxl/src/runtime/php';
require $dir . '/MuScalar.php';
MuEventTarget::useLiveChromium(
    getenv('NODE_BIN'), getenv('CHROME_BIN'), $dir . '/render.mjs'
);
try {
    MuEventTarget::viewport(320, 80);
    $doc = MuEventTarget::document();
    $row = $doc->createElement('section');
    $row->setAttribute('style',
        'display:grid;grid-template-columns:2fr 1fr;' .
        'background:#e8f4ff;padding:20px;font:24px sans-serif');
    foreach (['3 × 4 EUR', '12 EUR'] as $label) {
        $cell = $doc->createElement('span');
        $cell->put('textContent', $label);
        $row->appendChild($cell);
    }
    $doc->get('body')->appendChild($row);
    file_put_contents('total.png', $doc->renderPng());
} finally {
    MuEventTarget::useGd();
}
```

Chromium handles Flexbox, Grid, multilingual text and open or closed shadow trees with slots. useLiveChromium keeps the browser open across frames. requestAnimationFrame schedules the next callback. renderPng waits for the image data, so frame rates vary. GD is sufficient for simple boxes.

#### Network and files

The application grants network access. configure stays local. connect sends synchronously. connectAsync needs cURL with asynchronous DNS. Both restrict GET and POST to one origin and do not follow redirects.

Load CSS, images and WOFF fonts individually with loadResource. For uploads, the host passes a stream to MuUpload::fromStream and selects the file with selectFiles. A filename alone cannot open a local file.

### From JavaScript to a WASM website

Save both examples in order in demo.mjs. Use Node.js 20 or later, Rust with edition 2024 and the wasm32-unknown-unknown target. Only build trusted sources. The first part doubles 3.5 and prints 7.

```js
import { BuildWasm } from "gulp-mu-js2xxl/wasm";

const source = "function(/*#double*/x)/*#double*/{return 2*x;}";
const { bytes } = await BuildWasm({
  runtime: false, options: { rustCompatibility: false },
  methods: [{ name: "Twice", source }],
  requiredExports: ["mu_Twice"]
});
const { instance } = await WebAssembly.instantiate(bytes);
console.log(instance.exports.mu_Twice(3.5)); // 7
```

#### Using existing Rust code

BuildWasm converts methods and classes. If your build already produces complete Rust source, pass it to CompileWasm. InspectWasm checks existing bytes. Imports are disabled by default. Restrict exports with allowedExports and test signatures by calling the functions.

#### Packaging and loading files

```js
import { PackageSite } from "gulp-mu-js2xxl/site";

const html = `<!doctype html><body><script type="module">
const wasm = await fetch("./core.wasm");
const mod = await WebAssembly.instantiateStreaming(wasm);
document.body.append(String(mod.instance.exports.mu_Twice(3.5)));
</script>`;
await PackageSite({
  project: "demo", version: "1.0.0", outputDir: "demo-release",
  access: "public-anonymous", compression: "auto",
  chunkBytes: 1024 * 1024,
  files: [
    { name: "index.html", bytes: new TextEncoder().encode(html) },
    { name: "core.wasm", bytes }
  ]
});
```

Run node demo.mjs. The demo-release directory must not already exist. Serve it over localhost or HTTPS and open the start page. The service worker delivers the module and the browser displays 7.

For large files use path instead of bytes. With auto, the packager applies gzip before encryption only when it reduces the size of a chunk. For a Range request the worker verifies only the chunks it needs.

With public-anonymous the key is public. For access control use external and validate the session on the server before resolveKey receives the key. Allow plaintext only for separately validated user files.

### File packaging and browser loading

File encryption is separate from conversion. The `/package`, `/node` and `/browser` entry points provide authenticated packaging and loading of arbitrary bytes, including WASM modules and assets. Plaintext user files can be accepted through an explicit loader policy. Encryption does not provide complete copy protection for code or assets used in a browser.

See the [packaging API and format](https://github.com/mamekudz/microJS2XXL/blob/main/docs/compiler/encrypted-packages.de-DE.md).

### From C# to JavaScript, PHP and WASM

The companion project [µXXL2JS](https://github.com/mamekudz/microXXL2JS) (gulp-mu-xxl2js) turns supported C# functions into editable TypeScript and annotated JavaScript for µJS2XXL. Reuse the same calculation in the browser and in other target languages. The annotations distinguish int and uint even though both appear as number in TypeScript.

Install both packages in the same project. For C#, µXXL2JS needs the .NET 8 runtime. Save the class as Demo.cs and the script as bridge.mjs.

```sh
npm install --save-dev gulp-mu-xxl2js@0.1.2
```

```csharp
public static class Demo {
    public static double Twice(double value) => value * 2.0;
}
```

ConvertProject accepts csharp, cs and c# for language, as well as javascript, js, typescript and ts. Case is ignored. Set via to javascript or typescript for the in-memory handoff.

```js
import { readFileSync, writeFileSync } from "node:fs";
import { ConvertProject } from "gulp-mu-js2xxl";
import { PortableRuntimeSources } from "gulp-mu-js2xxl/compiler";

const { contract, outputs } = await ConvertProject({
  source: readFileSync("Demo.cs", "utf8"),
  sourceId: "Demo.cs", language: "C#",
  via: "typescript", targets: ["php", "wasm"]
});
writeFileSync("Demo.mjs", contract.javascript);
const runtime = readFileSync(PortableRuntimeSources.php, "utf8");
writeFileSync("Demo.php", [
  runtime, outputs[0].methods[0].source, "echo mu_Twice(3.5);"
].join("\n"));
const { Twice } = await import("./Demo.mjs");
console.log(Twice(3.5));
```

Run node bridge.mjs and then php Demo.php with PHP 8.4. Both print 7. Only the example imports the generated JavaScript. Use trusted code for this step. The wasm target returns Rust source for a later build.

The aliases below also work for via (JS/TS) and the corresponding output targets. Choose each target only once, even when using aliases such as cs and C#.

```text
JavaScript  js, mjs, cjs, ecmascript     TypeScript  ts, mts, cts
C#          cs, csharp, c-sharp          C++         cpp, cc, cxx, cplusplus
Rust        rs, rustlang                 WebAssembly wasm
Java        java, .java                  Kotlin      kt, kts
Swift       swiftlang, .swift            PHP         php8, .php
Python      py, py3, python3             Go          golang, .go
```

#### Passing classes directly

If you already have the µXXL2JS result, CompileXXL2JS accepts the entire supported class, including its constructor, property and method. Save this example as counter.mjs.

```js
import { compileSource } from "gulp-mu-xxl2js";
import { CompileXXL2JS } from "gulp-mu-js2xxl/compiler";

const source = `public class Counter {
  public double Value { get; set; }
  public Counter(double value) { Value = value; }
  public double Add(double n) { Value += n; return Value; }
}`;
const input = compileSource(source, {
  language: "cs", targets: ["typescript"]
});
const { outputs } = await CompileXXL2JS(input, {
  source, sourceId: "Counter.cs", targets: ["php", "swift"]
});
console.log(outputs.map(o => o.classes[0].name).join(", "));
```

node counter.mjs prints Counter, Counter. Each target exposes PHP or Swift code in classes[0].source. Supported class features vary by target.

contract contains the canonical input language, native types and symbols. The handoff checks type comments against declarations. Keep them when editing. A lost integer type cannot be recovered from number alone.

ProjectDiagnostic reports code, stage and sourceId. A locationBasis of frontend identifies a position reported by the frontend. With declaration it points to the original declaration name. Pass source for this lookup. A position may be absent if no match is available.

#### Check multiple files before converting

Save the code as check.mjs. In files, each relative path maps to its source text. The import of ./math.js resolves to math.ts in the same directory. Use named imports without aliases and unique class and function names.

```js
import { AnalyzeProject, ConvertProject } from "gulp-mu-js2xxl";

const files = {
  "main.ts": `import { twice } from "./math.js";
    export function score(n: number): number {
      return twice(n) + 1;
    }`,
  "math.ts": `export function twice(n: number): number {
      return n * 2;
    }`
};
const options = { files, language: "ts", targets: ["php", "swift"] };
const report = await AnalyzeProject(options);
if (report.compatible) {
  const { outputs } = await ConvertProject(options);
  for (const o of outputs) console.log(o.target, o.methods.length);
} else {
  console.log(JSON.stringify(report.targets, null, 2));
}
```

Run node check.mjs. It prints php 2 and swift 2. Each target receives score and twice. AnalyzeProject checks the generators in memory without compiling or running target programs. If a check fails, report.targets shows the first diagnostic for each affected target. ConvertProject requires all targets to pass.

For C#, µXXL2JS 0.1.2 processes files individually. Cross-file C# references require a projectFrontend adapter that resolves symbols across the project. FrontendLanguages from gulp-mu-js2xxl/languages lists the language identifiers. A locationBasis of expression points to an exact match in the original source.

DescribeNativeType describes types such as Dictionary<string, int?[]> and enums. Target support depends on the generator. PHP (64-bit), Python, Kotlin and Go support simple int and uint return expressions with addition, subtraction, Math.imul, bitwise operations and shifts. Division is outside this profile.

### Controlling downloads and updates

These PackageSite options limit parallel requests to two and cache up to 8 MB of encrypted data. Startup preloads core.wasm unless the browser reports data saver mode.

```js
concurrency: 2, retries: 2, persistentBytes: 8 * 1024 * 1024,
preload: ["core.wasm"],
```

PreloadSite reports progress through onProgress. WatchSiteUpdates signals a release change so the application can save before restarting. Pass previous with the verified manifest digest to reuse unchanged chunks.

### Errors and object state in Swift

Direct Swift output supports try/catch/finally. This example reads a score from a nested object. A score of 0 stays 0. Only a missing or null score triggers the default of 5.

Save the following code as score.mjs in an empty directory with the package installed. Node.js writes the Swift files. The Swift compiler builds the executable.

```js
import { copyFileSync, writeFileSync } from "node:fs";
import {
  ConvertMethodSource, SwiftRuntimeSource
} from "gulp-mu-js2xxl";

const source = `function() /*#int*/ {
  const /*#value*/ state = { player: {} };
  let /*#value*/ score = state.player?.score;
  score ??= 5;
  try {
    if (score < 0) throw new RangeError("score");
    return score;
  } catch ({ name }) {
    return name === "RangeError" ? -1 : -2;
  }
}`;
const swift = ConvertMethodSource("Score", source, {
  target: "swift"
});
copyFileSync(SwiftRuntimeSource, "MuScalar.swift");
writeFileSync("Score.swift", swift);
writeFileSync("main.swift", "print(try mu_ScoreThrowing())");
```

Run these commands in a terminal. Then set player to { score: 0 } or { score: -3 } and repeat all three steps. The results are 0 and −1 respectively.

```sh
node score.mjs
swiftc MuScalar.swift Score.swift main.swift -o score
./score
```

The program prints 5. The mu_ScoreThrowing entry point passes uncaught errors to Swift as MuJSException. Its value property holds the thrown value. An uncaught error at the mu_Score entry point terminates the process.

In the repository, npm run verify:swift-exceptions compares JavaScript results with native Swift. The npm run verify:swift-xxl2js command also checks C# integration through TypeScript and JavaScript. Apple devices require separate tests.

### Documentation and development

- [English manual (PDF)](https://github.com/mamekudz/microJS2XXL/blob/main/docs/microJS2XXL-en.pdf)
- [Release notes and migration details](https://github.com/mamekudz/microJS2XXL/blob/main/RELEASE-NOTES.md)
- [Complete release history](https://github.com/mamekudz/microJS2XXL/blob/main/RELEASES.json) · [GitHub releases](https://github.com/mamekudz/microJS2XXL/releases)
- [Repository initialization and toolchain prerequisites](https://github.com/mamekudz/microJS2XXL/blob/main/dev/PROJECT-INIT.md)

For a repository checkout, `npm run project:init` installs npm dependencies and downloads the pinned native Swift/Rust/Go toolchains for Ubuntu 24.04 x86_64, including WSL on Windows. `npm run project:doctor` checks that setup. Other target compilers have separate prerequisites. These are repository tasks, not installation requirements for every npm consumer.

The repository includes Gulp tasks for initialization, examples and documentation. Run `npm test` for the unit suite and `npm run verify:targets` for native target comparisons once the required compilers are installed. Passing converter tests does not establish full application or game compatibility.

### License

MIT. Copyright © 2026 Meinolf Amekudzi. See [LICENSE](https://github.com/mamekudz/microJS2XXL/blob/main/LICENSE). Converting or packaging third-party code and assets does not change their licenses.

---

## Deutsch

µJS2XXL übersetzt gemeinsame Anwendungslogik in Quellcode für zehn Ziele. Als Eingabe dienen annotiertes JavaScript oder unterstützte Teile von TypeScript. Die ersten Beispiele verwenden standardmäßig C#. Kapitel 34 zeigt die Erzeugung und Prüfung von neun Varianten.

### Installation

Voraussetzung ist Node.js ab Version 20.

```sh
npm install --save-dev --save-exact gulp-mu-js2xxl@1.9.0
```

Das frühere Paket `gulp-mu-js2cs` wurde in `gulp-mu-js2xxl` umbenannt. Bei der Migration müssen Paketabhängigkeiten und Importpfade angepasst werden.

### Schnellstart

```js
import { ConvertMethodSource } from "gulp-mu-js2xxl";

const source = "function(/*#double*/value)/*#double*/ { return value * 2; }";
const csharp = ConvertMethodSource("Scale", source);
console.log(csharp);
```

Das Standardziel ist C#. Ein anderes unterstütztes Ziel lässt sich über das Optionsargument wählen, etwa `{ target: "cpp" }`. Der Konverter liefert Quelltext; das Anwenderprojekt stellt die umgebende Anwendung, die benötigte Begleitlaufzeit und die Compiler bereit.

### Versandkosten für neun Zielplattformen

ShippingCents erhält das Gewicht in Gramm, den Warenwert in Cent und die Wahl des Expressversands. Bis 5 kg ist der Standardversand ab 7500 Cent kostenlos. Express kostet 600 Cent zusätzlich. Bei 5000 g und 7500 Cent Warenwert kostet der Expressversand 600 Cent, bei 5001 g sind es 1890 Cent. Der Rückgabewert −1 bedeutet, dass kein Versand möglich ist.

```js
import { ShippingCents } from
    "./node_modules/gulp-mu-js2xxl/examples/shipping/rates.mjs";
console.log(ShippingCents(5000, 7500, true)); // 600
console.log(ShippingCents(5001, 7500, true)); // 1890
```

Starte nach der Paketinstallation den Generator im Projektverzeichnis. Er schreibt die Quelldateien nach build/shipping. Führe die Python-Variante aus und vergleiche die elf Ausgabezeilen mit expected.json in diesem Verzeichnis.

```sh
node node_modules/gulp-mu-js2xxl/examples/shipping/generate.mjs
python build/shipping/python/main.py
```

Mit allen installierten Werkzeugen kannst du das Prüfskript starten. Es baut und startet alle neun Varianten einschließlich WebAssembly über Rust. Es vergleicht 99 Ergebnisse mit JavaScript und festen Sollpreisen.

```sh
node node_modules/gulp-mu-js2xxl/examples/shipping/verify.mjs
```

[Quelldateien und Voraussetzungen](https://github.com/mamekudz/microJS2XXL/tree/main/examples/shipping)

### TypeScript als Eingabe und direkte Ausgabe

CompileSource prüft die Eingabe und liefert Methodenfragmente. Speichere das Beispiel als .mjs-Datei und starte sie mit Node.js. Das Programm gibt die Funktion in drei Sprachen aus. Die Anwendung ergänzt die Laufzeit aus PortableRuntimeSources und übernimmt die Kompilierung.

```js
import { CompileSource } from "gulp-mu-js2xxl/compiler";
const source = "export function Fee(x: number): number { return x + 600; }";
const result = CompileSource(source, {
    language: "typescript",
    targets: ["python", "kotlin", "go"]
});
for (const output of result.outputs) {
    console.log(output.target, output.methods[0].source);
}
```

Für Python, Kotlin und Go verknüpft `CompileTypeScriptProject` benannte Importe und führt `const`- und `let`-Initialisierer einmal in Abhängigkeitsreihenfolge aus. Reine Typimporte lösen keine Ausführung aus. Unäre Callbacks unterstützen Zahlen, Strings und boolesche Werte als Ein- und Ausgabe. Maps können auch Strings, boolesche Werte und Objektreferenzen speichern.

### Weitere Praxisbeispiele

#### WebAssembly kompilieren und ausführen

Als generate-wasm.mjs speichern und mit Node.js ausführen. Dieses skalare Beispiel benötigt einen Rust-Compiler mit dem Ziel wasm32-unknown-unknown.

```js
import { ConvertMethodSource } from "gulp-mu-js2xxl";
import { writeFile } from "node:fs/promises";
const source = "function(/*#double*/value)/*#double*/" +
    "{ return value * 2; }";
await writeFile("module.rs",
    ConvertMethodSource("Scale", source, { target: "wasm" }));
```

Die erzeugte Rust-Datei kompilieren:

```sh
rustc --edition=2024 --target wasm32-unknown-unknown --crate-type cdylib module.rs -O -o module.wasm
```

Anschließend dieses Node.js-Modul im selben Verzeichnis ausführen. Das Ergebnis ist 6.

```js
import { readFile } from "node:fs/promises";
const { instance } = await WebAssembly.instantiate(
    await readFile("module.wasm"), {});
console.log(instance.exports.mu_Scale(3)); // 6
```

#### Bytes verschlüsseln und unverändert zurückgewinnen

Dieser lokale Durchlauf zeigt die getrennte Paketierungs-API. Der Schlüssel besteht nur für diesen Prozess. Schlüsselspeicherung und berechtigte Onlinefreigabe sind eigene Aufgaben; ein gemeinsames Geheimnis gehört nicht fest in einen öffentlichen Client.

```js
import { GenerateKey, EncryptBytes, DecryptBytes }
    from "gulp-mu-js2xxl/package";
const key = GenerateKey();
const metadata = {
    keyId: "demo-key", packageId: "demo-data",
    release: "demo", contentType: "application/octet-stream"
};
try {
    const packed = await EncryptBytes(new Uint8Array([1, 2, 3]),
        { key, metadata });
    const result = await DecryptBytes(packed,
        { key, expected: metadata });
    console.log([...result.bytes].join(",")); // 1,2,3
} finally {
    key.fill(0);
}
```

#### Unverschlüsselte Anwenderlevel laden

In einer Browseranwendung das beispielhafte File durch die vom Anwender gewählte Datei ersetzen. Klartext wird ausdrücklich zugelassen; das Levelschema des Spiels ist zusätzlich zu prüfen. Hier wird kein Spielcode ausgeführt.

```js
import { LoadBytes } from "gulp-mu-js2xxl/browser";
const file = new File(['{"name":"User room"}'], "room.json",
    { type: "application/json" });
const result = await LoadBytes(file, { policy: "allow-plaintext" });
console.log(result.authenticated); // false
console.log(JSON.parse(new TextDecoder().decode(result.bytes)).name);
// User room
```

### Sprachziele und Anbindungen

| Ziel | Verfügbarer Weg |
| --- | --- |
| C# und C++20 | Direkte Quelltextausgabe mit dokumentierten Verträgen für skalare Werte und Referenzlaufzeiten |
| Rust und WebAssembly | Rust-Quelltext; das WASM-Ziel wird anschließend mit Rust zu einem `.wasm`-Modul kompiliert |
| Java/JVM | Java-Quelltext und Begleitlaufzeit |
| Swift | Direkte Quelltextausgabe mit Swift-Laufzeit; alternativ eine native Rust-Anbindung über die C-ABI |
| Kotlin | Direkte Quelltextausgabe oder JVM-Anbindung an erzeugtes Java |
| Python | Direkte Quelltextausgabe oder native Rust-Anbindung über ctypes |
| Go | Direkte Quelltextausgabe oder native Rust-Anbindung über cgo |
| PHP | Funktionen, Closures, dichte Arrays, Map, Set und Klassen (`MuScalar.php`) |
| TypeScript | Typgeprüfte Eingabe für unterstützte Funktionen und Typdeklarationen für die öffentlichen APIs |

Syntax und Semantik werden je Ziel unterschiedlich weit unterstützt. Maßgeblich sind die [Zielmatrix](https://github.com/mamekudz/microJS2XXL/blob/main/TARGETS.json) und die [Konverterleitfäden](https://github.com/mamekudz/microJS2XXL/tree/main/docs/compiler). Die direkte Swift-Ausgabe umfasst Klassen, Closures, Collections und eine begrenzte UTF-16-RegExp-Engine. Die Grenzen erweiterter RegExp-Funktionen und der Apple-Geräteabnahme beschreibt der [Swift-RegExp-Vertrag](https://github.com/mamekudz/microJS2XXL/blob/main/docs/compiler/swift-regexp-018.de-DE.md).

### PHP 8.4 CLI

Als `generate.mjs` speichern und mit `node generate.mjs` ausführen. `php example.php` gibt `12` aus.

```js
import { readFileSync, writeFileSync } from "node:fs";
import { CompileTypeScriptProject, PortableRuntimeSources } from "gulp-mu-js2xxl/compiler";

const files = {
    "prices.ts": `export function Minimum(): number { return 0; }
    export default class PriceList {
        constructor(public items: number[]) {}
        get total(): number {
            const prices = new Map<number, number>();
            prices.set(1, 5).set(2, 7);
            let sum = 0;
            for (const id of this.items) sum += prices.get(id) ?? 0;
            return sum;
        }
    }`,
    "source.ts": `import Base, * as catalog from "./prices";
    export async function ReadMinimum(path: string): Promise<number> {
        const prices = await import(path);
        return prices.Minimum();
    }
    export class Basket extends Base {
        #discount = 0;
        constructor(items: number[], rebate: number = 0) {
            super(items);
            this.rebate = rebate;
        }
        #clamp(min: number, value: number): number { return Math.max(min, value); }
        private set rebate(value: number) {
            const limits: [number] = [catalog.Minimum()];
            const clamp = this.#clamp.bind(this, ...limits);
            this.#discount = clamp(value);
        }
        private get rebate(): number { return this.#discount; }
        override get total(): number { return super.total - this.rebate; }
        async delayedTotal(): Promise<number> {
            await new Promise<void>(resolve => setTimeout(resolve, 1));
            return this.total;
        }
        async *[Symbol.asyncIterator]() { yield await this.delayedTotal(); }
    }
    export async function First(basket: Basket): Promise<number> {
        for await (const total of basket) return total;
        return 0;
    }`
};
const [php] = CompileTypeScriptProject("source.ts", files, { targets: ["php"] }).outputs;
const runtime = readFileSync(PortableRuntimeSources.php, "utf8");
const program = [runtime, ...php.methods.map(m => m.source),
    "$basket = new MuClass_Basket(new MuArray([1.0, 2.0]), MuPromise::await(mu_ReadMinimum('./prices')) - 2.0);",
    "echo MuPromise::await(mu_First($basket));"
];
writeFileSync("example.php", program.join("\n"), { flag: "wx" });
```

Der Warenkorb addiert 5 und 7 und liefert 12. Kapitel 35 erklärt die PHP-Laufzeit und zeigt, wie du eine Ansicht als PNG ausgibst.

#### Layout und laufende Bilder

Speichere dieses Beispiel als view.php neben node_modules. Lege in der Umgebung NODE_BIN und CHROME_BIN als vollständige Pfade zu Node.js und Chromium fest. php view.php erzeugt eine PNG-Datei mit zwei Spalten. Dafür muss PHP proc_open erlauben.

```php
<?php
$dir = __DIR__ . '/node_modules/gulp-mu-js2xxl/src/runtime/php';
require $dir . '/MuScalar.php';
MuEventTarget::useLiveChromium(
    getenv('NODE_BIN'), getenv('CHROME_BIN'), $dir . '/render.mjs'
);
try {
    MuEventTarget::viewport(320, 80);
    $doc = MuEventTarget::document();
    $row = $doc->createElement('section');
    $row->setAttribute('style',
        'display:grid;grid-template-columns:2fr 1fr;' .
        'background:#e8f4ff;padding:20px;font:24px sans-serif');
    foreach (['3 × 4 EUR', '12 EUR'] as $label) {
        $cell = $doc->createElement('span');
        $cell->put('textContent', $label);
        $row->appendChild($cell);
    }
    $doc->get('body')->appendChild($row);
    file_put_contents('total.png', $doc->renderPng());
} finally {
    MuEventTarget::useGd();
}
```

Der Renderer verwendet Chromium für Flexbox, Grid, mehrsprachigen Text und offene oder geschlossene Shadow-Bäume mit Slots. useLiveChromium hält den Browser für weitere Bilder offen. requestAnimationFrame plant den nächsten Aufruf. renderPng wartet auf die Bilddaten. Eine feste Bildrate ist nicht garantiert. Für einfache Rechtecke genügt GD.

#### Netzwerk und Dateien

Der Host gibt den Netzwerkzugriff frei. configure arbeitet lokal. connect sendet synchron, connectAsync benötigt cURL mit asynchronem DNS. Beide begrenzen GET und POST auf einen Ursprung und folgen keinen Weiterleitungen.

Lade CSS, Bilder und WOFF-Schriften einzeln mit loadResource. Für Uploads übergibt der Host einen Stream an MuUpload::fromStream und wählt die Datei mit selectFiles aus. Ein Dateiname allein öffnet keine lokale Datei.

### Von JavaScript zur WASM-Webseite

Speichere beide Beispiele nacheinander in demo.mjs. Du brauchst Node.js ab 20, Rust mit Edition 2024 und das Ziel wasm32-unknown-unknown. Verwende nur vertrauenswürdige Quellen. Der erste Teil verdoppelt 3,5 und gibt 7 aus.

```js
import { BuildWasm } from "gulp-mu-js2xxl/wasm";

const source = "function(/*#double*/x)/*#double*/{return 2*x;}";
const { bytes } = await BuildWasm({
  runtime: false, options: { rustCompatibility: false },
  methods: [{ name: "Twice", source }],
  requiredExports: ["mu_Twice"]
});
const { instance } = await WebAssembly.instantiate(bytes);
console.log(instance.exports.mu_Twice(3.5)); // 7
```

#### Vorhandenen Rust-Code verwenden

BuildWasm übersetzt Methoden und Klassen. Wenn dein Build bereits vollständigen Rust-Code erzeugt, übergib ihn an CompileWasm. InspectWasm prüft vorhandene Bytes. Standardmäßig sind keine Importe erlaubt. Begrenze Exporte mit allowedExports und teste die Funktionssignaturen durch echte Aufrufe.

#### Dateien verpacken und laden

```js
import { PackageSite } from "gulp-mu-js2xxl/site";

const html = `<!doctype html><body><script type="module">
const wasm = await fetch("./core.wasm");
const mod = await WebAssembly.instantiateStreaming(wasm);
document.body.append(String(mod.instance.exports.mu_Twice(3.5)));
</script>`;
await PackageSite({
  project: "demo", version: "1.0.0", outputDir: "demo-release",
  access: "public-anonymous", compression: "auto",
  chunkBytes: 1024 * 1024,
  files: [
    { name: "index.html", bytes: new TextEncoder().encode(html) },
    { name: "core.wasm", bytes }
  ]
});
```

Führe node demo.mjs aus. Der Ordner demo-release muss neu sein. Stelle ihn über localhost oder HTTPS bereit und öffne die Startseite. Der Service Worker liefert das Modul aus. Im Browser erscheint 7.

Für große Dateien nutze path anstelle von bytes. Bei auto komprimiert der Paketierer jeden Abschnitt vor der Verschlüsselung nur dann mit gzip, wenn er kleiner wird. Der Worker prüft für eine Range-Anfrage nur die benötigten Abschnitte.

Bei public-anonymous ist der Schlüssel öffentlich. Für Zugriffskontrolle nutze external und prüfe die Sitzung auf dem Server, bevor resolveKey den Schlüssel erhält. Erlaube Klartext nur für separat geprüfte Anwenderdateien.

### Dateipaketierung und Browserloader

Dateiverschlüsselung und Konvertierung sind getrennte APIs. Die Einstiege `/package`, `/node` und `/browser` ermöglichen authentifizierte Paketierung und das Laden beliebiger Bytes, etwa von WASM-Modulen und Assets. Unverschlüsselte Anwenderdateien können über eine ausdrückliche Loader-Regel zugelassen werden. Verschlüsselung bietet keinen vollständigen Kopierschutz für Code oder Assets, die im Browser verwendet werden.

Details stehen im [Vertrag zur Paketierungs-API und zum Dateiformat](https://github.com/mamekudz/microJS2XXL/blob/main/docs/compiler/encrypted-packages.de-DE.md).

### Von C# zu JavaScript, PHP und WASM

Das Schwesterprojekt [µXXL2JS](https://github.com/mamekudz/microXXL2JS) (gulp-mu-xxl2js) erzeugt aus unterstützten C#-Funktionen TypeScript zum Weiterbearbeiten und annotiertes JavaScript für µJS2XXL. So lässt sich dieselbe Berechnung im Browser und in anderen Zielsprachen nutzen. Die Annotationen unterscheiden etwa int und uint, die in TypeScript beide als number erscheinen.

Installiere beide Pakete im selben Projekt. Für C# benötigt µXXL2JS die .NET-8-Runtime. Speichere die Klasse als Demo.cs und das Skript als bridge.mjs.

```sh
npm install --save-dev gulp-mu-xxl2js@0.1.2
```

```csharp
public static class Demo {
    public static double Twice(double value) => value * 2.0;
}
```

ConvertProject akzeptiert bei language die Namen csharp, cs und c# sowie javascript, js, typescript und ts unabhängig von Groß- und Kleinschreibung. via wählt javascript oder typescript für die Übergabe im Speicher.

```js
import { readFileSync, writeFileSync } from "node:fs";
import { ConvertProject } from "gulp-mu-js2xxl";
import { PortableRuntimeSources } from "gulp-mu-js2xxl/compiler";

const { contract, outputs } = await ConvertProject({
  source: readFileSync("Demo.cs", "utf8"),
  sourceId: "Demo.cs", language: "C#",
  via: "typescript", targets: ["php", "wasm"]
});
writeFileSync("Demo.mjs", contract.javascript);
const runtime = readFileSync(PortableRuntimeSources.php, "utf8");
writeFileSync("Demo.php", [
  runtime, outputs[0].methods[0].source, "echo mu_Twice(3.5);"
].join("\n"));
const { Twice } = await import("./Demo.mjs");
console.log(Twice(3.5));
```

Führe node bridge.mjs und danach php Demo.php mit PHP 8.4 aus. Beide geben 7 aus. Erst der Beispielaufruf importiert das erzeugte JavaScript. Verwende dafür nur vertrauenswürdigen Code. Das Ziel wasm liefert Rust-Quelltext für den späteren Build.

Die folgenden Varianten gelten auch für via (JS/TS) und die jeweiligen Ausgabeziele. Gleiche Ziele wie cs und C# dürfen nur einmal vorkommen.

```text
JavaScript  js, mjs, cjs, ecmascript     TypeScript  ts, mts, cts
C#          cs, csharp, c-sharp          C++         cpp, cc, cxx, cplusplus
Rust        rs, rustlang                 WebAssembly wasm
Java        java, .java                  Kotlin      kt, kts
Swift       swiftlang, .swift            PHP         php8, .php
Python      py, py3, python3             Go          golang, .go
```

#### Klassen direkt übergeben

Wenn das Ergebnis von µXXL2JS bereits vorliegt, übernimmt CompileXXL2JS die ganze unterstützte Klasse mit Konstruktor, Eigenschaft und Methode. Speichere das Beispiel als counter.mjs.

```js
import { compileSource } from "gulp-mu-xxl2js";
import { CompileXXL2JS } from "gulp-mu-js2xxl/compiler";

const source = `public class Counter {
  public double Value { get; set; }
  public Counter(double value) { Value = value; }
  public double Add(double n) { Value += n; return Value; }
}`;
const input = compileSource(source, {
  language: "cs", targets: ["typescript"]
});
const { outputs } = await CompileXXL2JS(input, {
  source, sourceId: "Counter.cs", targets: ["php", "swift"]
});
console.log(outputs.map(o => o.classes[0].name).join(", "));
```

node counter.mjs gibt Counter, Counter aus. Die Quelltexte für PHP und Swift stehen jeweils in classes[0].source. Die unterstützten Klassenmerkmale hängen vom Ziel ab.

contract enthält die kanonische Eingabesprache, native Typen und Symbole. Die Übergabe prüft die Typkommentare gegen die Deklarationen. Erhalte sie beim Bearbeiten. Ein verlorener Integer-Typ lässt sich aus number allein nicht rekonstruieren.

ProjectDiagnostic nennt code, stage und sourceId. Bei locationBasis frontend stammt die Position vom Frontend. Bei declaration verweist sie auf den Deklarationsnamen im Original. Übergib dazu auch source. Ohne Zuordnung kann die Position fehlen.

#### Mehrere Dateien vor der Konvertierung prüfen

Speichere den Code als check.mjs. files ordnet relativen Pfaden den Quelltext zu. Der Import von ./math.js findet math.ts im selben Verzeichnis. Verwende benannte Importe ohne Alias und eindeutige Namen für Klassen und Funktionen.

```js
import { AnalyzeProject, ConvertProject } from "gulp-mu-js2xxl";

const files = {
  "main.ts": `import { twice } from "./math.js";
    export function score(n: number): number {
      return twice(n) + 1;
    }`,
  "math.ts": `export function twice(n: number): number {
      return n * 2;
    }`
};
const options = { files, language: "ts", targets: ["php", "swift"] };
const report = await AnalyzeProject(options);
if (report.compatible) {
  const { outputs } = await ConvertProject(options);
  for (const o of outputs) console.log(o.target, o.methods.length);
} else {
  console.log(JSON.stringify(report.targets, null, 2));
}
```

node check.mjs gibt php 2 und swift 2 aus. Beide Ziele erhalten die Funktionen score und twice. AnalyzeProject prüft die Generatoren im Speicher, ohne Zielprogramme zu kompilieren oder auszuführen. Bei einem Fehler zeigt report.targets die erste Diagnose je betroffenem Ziel. ConvertProject verlangt, dass alle Ziele geeignet sind.

Für C# verarbeitet µXXL2JS 0.1.2 jede Datei einzeln. Für Verweise zwischen C#-Dateien benötigt projectFrontend einen Adapter mit gemeinsamer Symbolauflösung. FrontendLanguages aus gulp-mu-js2xxl/languages liefert die Sprachkennungen. Bei locationBasis expression verweist die Diagnose auf einen exakt zugeordneten Ausdruck im Original.

DescribeNativeType beschreibt etwa Dictionary<string, int?[]> sowie Enums. Die Typangabe allein garantiert keine Zielunterstützung. PHP (64 Bit), Python, Kotlin und Go unterstützen einfache int- und uint-Rückgaben mit Addition, Subtraktion, Math.imul, Bitoperationen und Verschiebungen. Division liegt außerhalb dieses Profils.

### Downloads und Updates steuern

Mit diesen Optionen in PackageSite lassen sich die parallelen Abrufe auf zwei begrenzen und bis zu 8 MB verschlüsselt zwischenspeichern. Der Start lädt core.wasm vor, sofern der Browser keinen Datensparmodus meldet.

```js
concurrency: 2, retries: 2, persistentBytes: 8 * 1024 * 1024,
preload: ["core.wasm"],
```

PreloadSite meldet den Fortschritt über onProgress. WatchSiteUpdates signalisiert den Versionswechsel, damit die Anwendung vor dem Neustart speichern kann. Mit previous und der geprüften Manifest-Prüfsumme können unveränderte Abschnitte erneut verwendet werden.

### Fehler und Objektzustand in Swift

Die direkte Swift-Ausgabe unterstützt try/catch/finally. Das Beispiel liest die Punktzahl aus einer verschachtelten Struktur. Der Wert 0 bleibt erhalten. Nur wenn der Wert fehlt oder null ist, greift der Ersatzwert 5.

Speichern Sie den folgenden Code als score.mjs in einem leeren Verzeichnis mit installiertem Paket. Node.js erzeugt die Swift-Dateien. Der Swift-Compiler erstellt das ausführbare Programm.

```js
import { copyFileSync, writeFileSync } from "node:fs";
import {
  ConvertMethodSource, SwiftRuntimeSource
} from "gulp-mu-js2xxl";

const source = `function() /*#int*/ {
  const /*#value*/ state = { player: {} };
  let /*#value*/ score = state.player?.score;
  score ??= 5;
  try {
    if (score < 0) throw new RangeError("score");
    return score;
  } catch ({ name }) {
    return name === "RangeError" ? -1 : -2;
  }
}`;
const swift = ConvertMethodSource("Score", source, {
  target: "swift"
});
copyFileSync(SwiftRuntimeSource, "MuScalar.swift");
writeFileSync("Score.swift", swift);
writeFileSync("main.swift", "print(try mu_ScoreThrowing())");
```

Führen Sie diese Befehle im Terminal aus. Setzen Sie danach player auf { score: 0 } oder { score: -3 } und wiederholen Sie alle drei Schritte. Die Ergebnisse sind 0 und −1.

```sh
node score.mjs
swiftc MuScalar.swift Score.swift main.swift -o score
./score
```

Das Programm gibt 5 aus. mu_ScoreThrowing leitet nicht abgefangene Fehler als MuJSException an Swift weiter. Die Eigenschaft value enthält den geworfenen Wert. Der Einstieg mu_Score beendet den Prozess bei einem nicht abgefangenen Fehler.

Im Repository vergleicht npm run verify:swift-exceptions die JavaScript-Ergebnisse mit nativem Swift. npm run verify:swift-xxl2js prüft zusätzlich die C#-Integration über TypeScript und JavaScript. Apple-Geräte erfordern eigene Tests.

### Dokumentation und Entwicklung

- [Deutsches Handbuch (PDF)](https://github.com/mamekudz/microJS2XXL/blob/main/docs/microJS2XXL-de.pdf)
- [Versionshinweise und Migrationsdetails](https://github.com/mamekudz/microJS2XXL/blob/main/RELEASE-NOTES.md)
- [Vollständige Versionshistorie](https://github.com/mamekudz/microJS2XXL/blob/main/RELEASES.json) · [GitHub-Veröffentlichungen](https://github.com/mamekudz/microJS2XXL/releases)
- [Projektinitialisierung und Compiler-Voraussetzungen](https://github.com/mamekudz/microJS2XXL/blob/main/dev/PROJECT-INIT.md)

In einer Repository-Arbeitskopie installiert `npm run project:init` die npm-Abhängigkeiten und lädt die festgelegten nativen Swift-/Rust-/Go-Toolchains für Ubuntu 24.04 x86_64 nach, unter Windows auch über WSL. `npm run project:doctor` prüft diesen Stand. Weitere Sprachziele benötigen zusätzliche Compiler. Diese Aufgaben gehören zur Repository-Entwicklung und sind keine Installationsvoraussetzung für jeden npm-Anwender.

Das Repository enthält Gulp-Aufgaben für Initialisierung, Beispiele und Dokumentation. `npm test` führt die Tests aus; `npm run verify:targets` vergleicht die nativen Sprachziele, sobald die benötigten Compiler installiert sind. Bestandene Konvertertests ersetzen keine vollständige Anwendungs- oder Spieleabnahme.

### Lizenz

MIT. Copyright © 2026 Meinolf Amekudzi. Siehe [LICENSE](https://github.com/mamekudz/microJS2XXL/blob/main/LICENSE). Die Konvertierung oder Paketierung fremder Programme und Assets ändert deren Lizenzen nicht.

---

## Español

µJS2XXL convierte la lógica compartida de una aplicación en código fuente para diez destinos. Admite JavaScript anotado y un subconjunto de TypeScript. Los primeros ejemplos usan C# por defecto. El capítulo 34 explica cómo generar y probar nueve variantes.

### Instalación

El requisito previo es Node.js a partir de la versión 20.

```sh
npm install --save-dev --save-exact gulp-mu-js2xxl@1.9.0
```

El paquete anterior `gulp-mu-js2cs` pasó a llamarse `gulp-mu-js2xxl`. Durante la migración, se deben ajustar las dependencias de los paquetes y las rutas de importación.

### Inicio rápido

```js
import { ConvertMethodSource } from "gulp-mu-js2xxl";

const source = "function(/*#double*/value)/*#double*/ { return value * 2; }";
const csharp = ConvertMethodSource("Scale", source);
console.log(csharp);
```

El destino predeterminado es C#. Se puede elegir otro objetivo compatible mediante el argumento de opción, como `{ target: "cpp" }`. El convertidor proporciona código fuente; el proyecto de usuario proporciona la aplicación circundante, el tiempo de ejecución requerido y el compilador.

### Gastos de envío para nueve destinos

ShippingCents recibe el peso en gramos, el subtotal en céntimos y un indicador de envío urgente. Hasta 5 kg, el envío estándar es gratuito a partir de 7500 céntimos. La entrega urgente añade 600 céntimos. Para un pedido de 7500 céntimos, el envío urgente cuesta 600 céntimos con 5000 g y 1890 con 5001 g. El valor −1 indica que no se puede enviar el pedido.

```js
import { ShippingCents } from
    "./node_modules/gulp-mu-js2xxl/examples/shipping/rates.mjs";
console.log(ShippingCents(5000, 7500, true)); // 600
console.log(ShippingCents(5001, 7500, true)); // 1890
```

Tras instalar el paquete, ejecuta el generador desde el directorio del proyecto. Guarda los archivos en build/shipping. Ejecuta la versión de Python y compara las once líneas con expected.json en ese directorio.

```sh
node node_modules/gulp-mu-js2xxl/examples/shipping/generate.mjs
python build/shipping/python/main.py
```

Con todas las herramientas instaladas, ejecuta el verificador. Compila y ejecuta las nueve variantes, incluida WebAssembly mediante Rust. Compara 99 resultados con JavaScript y con los precios previstos.

```sh
node node_modules/gulp-mu-js2xxl/examples/shipping/verify.mjs
```

[Archivos fuente y requisitos](https://github.com/mamekudz/microJS2XXL/tree/main/examples/shipping)

### Entrada TypeScript y generación directa

CompileSource comprueba la entrada y devuelve fragmentos de métodos. Guarda el ejemplo en un archivo .mjs y ejecútalo con Node.js. El programa imprime la función en tres lenguajes. La aplicación incorpora el entorno de ejecución de PortableRuntimeSources y compila el código.

```js
import { CompileSource } from "gulp-mu-js2xxl/compiler";
const source = "export function Fee(x: number): number { return x + 600; }";
const result = CompileSource(source, {
    language: "typescript",
    targets: ["python", "kotlin", "go"]
});
for (const output of result.outputs) {
    console.log(output.target, output.methods[0].source);
}
```

Para Python, Kotlin y Go, `CompileTypeScriptProject` enlaza importaciones con nombre y ejecuta los inicializadores de `const` y `let` una sola vez en orden de dependencia. Las importaciones solo de tipos no provocan la ejecución. Los callbacks unarios aceptan y devuelven números, cadenas y booleanos. Map también admite cadenas, booleanos y referencias a objetos como valores.

### Más ejemplos prácticos

#### Compile y ejecute WebAssembly

Guarde como generate-wasm.mjs y ejecútelo con Node.js. Este ejemplo escalar requiere un compilador Rust con el objetivo wasm32-unknown-unknown.

```js
import { ConvertMethodSource } from "gulp-mu-js2xxl";
import { writeFile } from "node:fs/promises";
const source = "function(/*#double*/value)/*#double*/" +
    "{ return value * 2; }";
await writeFile("module.rs",
    ConvertMethodSource("Scale", source, { target: "wasm" }));
```

Compile el archivo Rust generado:

```sh
rustc --edition=2024 --target wasm32-unknown-unknown --crate-type cdylib module.rs -O -o module.wasm
```

Luego ejecute este módulo Node.js en el mismo directorio. El resultado es 6.

```js
import { readFile } from "node:fs/promises";
const { instance } = await WebAssembly.instantiate(
    await readFile("module.wasm"), {});
console.log(instance.exports.mu_Scale(3)); // 6
```

#### Cifrar bytes y recuperarlos sin cambios

Este pase local muestra el embalaje desconectado API. La clave existe sólo para este proceso. El almacenamiento de claves y el intercambio autorizado en línea son tareas separadas; un secreto compartido no pertenece permanentemente a un cliente público.

```js
import { GenerateKey, EncryptBytes, DecryptBytes }
    from "gulp-mu-js2xxl/package";
const key = GenerateKey();
const metadata = {
    keyId: "demo-key", packageId: "demo-data",
    release: "demo", contentType: "application/octet-stream"
};
try {
    const packed = await EncryptBytes(new Uint8Array([1, 2, 3]),
        { key, metadata });
    const result = await DecryptBytes(packed,
        { key, expected: metadata });
    console.log([...result.bytes].join(",")); // 1,2,3
} finally {
    key.fill(0);
}
```

#### Cargar niveles de usuario no cifrados

En una aplicación de navegador, reemplace el archivo de ejemplo con el archivo seleccionado por el usuario. Se permite expresamente el texto sin formato; También se debe comprobar el esquema de niveles del juego. Aquí no se ejecuta ningún código de juego.

```js
import { LoadBytes } from "gulp-mu-js2xxl/browser";
const file = new File(['{"name":"User room"}'], "room.json",
    { type: "application/json" });
const result = await LoadBytes(file, { policy: "allow-plaintext" });
console.log(result.authenticated); // false
console.log(JSON.parse(new TextDecoder().decode(result.bytes)).name);
// User room
```

### Lenguajes de destino e integraciones

| Destino | Integración disponible |
| --- | --- |
| C# y C++20 | Salida directa de código fuente con contratos documentados para valores escalares y tiempos de ejecución de referencia |
| Rust y WebAssembly | Código fuente Rust; Luego, el objetivo WASM se compila en un módulo `.wasm` usando Rust |
| Java/JVM | Código fuente Java y tiempo de ejecución que lo acompaña |
| Swift | Salida de código fuente directa con tiempo de ejecución Swift; alternativamente, una conexión Rust nativa a través de C-ABI |
| Kotlin | Generación directa de código o adaptador JVM para el código Java generado |
| Python | Generación directa de código o enlace nativo con Rust mediante ctypes |
| Go | Generación directa de código o enlace nativo con Rust mediante cgo |
| PHP | Funciones, cierres, arrays densos, Map, Set y clases (`MuScalar.php`) |
| TypeScript | Entrada con comprobación de tipos para las funciones admitidas y declaraciones de tipos para las API públicas |

La sintaxis y la semántica se admiten en distintos grados según el objetivo. La [Matriz de destino](https://github.com/mamekudz/microJS2XXL/blob/main/TARGETS.json) y las [Guías de convertidor](https://github.com/mamekudz/microJS2XXL/tree/main/docs/compiler) son relevantes. La salida directa Swift incluye clases, cierres, colecciones y un motor UTF-16-RegExp limitado. Los límites de las funciones ampliadas del RegExp y la aceptación de dispositivos Apple se describen en el [Acuerdo Swift-RegExp](https://github.com/mamekudz/microJS2XXL/blob/main/docs/compiler/swift-regexp-018.de-DE.md).

### PHP 8.4 CLI

Guarda el archivo como `generate.mjs` y ejecuta `node generate.mjs`. El comando `php example.php` muestra `12`.

```js
import { readFileSync, writeFileSync } from "node:fs";
import { CompileTypeScriptProject, PortableRuntimeSources } from "gulp-mu-js2xxl/compiler";

const files = {
    "prices.ts": `export function Minimum(): number { return 0; }
    export default class PriceList {
        constructor(public items: number[]) {}
        get total(): number {
            const prices = new Map<number, number>();
            prices.set(1, 5).set(2, 7);
            let sum = 0;
            for (const id of this.items) sum += prices.get(id) ?? 0;
            return sum;
        }
    }`,
    "source.ts": `import Base, * as catalog from "./prices";
    export async function ReadMinimum(path: string): Promise<number> {
        const prices = await import(path);
        return prices.Minimum();
    }
    export class Basket extends Base {
        #discount = 0;
        constructor(items: number[], rebate: number = 0) {
            super(items);
            this.rebate = rebate;
        }
        #clamp(min: number, value: number): number { return Math.max(min, value); }
        private set rebate(value: number) {
            const limits: [number] = [catalog.Minimum()];
            const clamp = this.#clamp.bind(this, ...limits);
            this.#discount = clamp(value);
        }
        private get rebate(): number { return this.#discount; }
        override get total(): number { return super.total - this.rebate; }
        async delayedTotal(): Promise<number> {
            await new Promise<void>(resolve => setTimeout(resolve, 1));
            return this.total;
        }
        async *[Symbol.asyncIterator]() { yield await this.delayedTotal(); }
    }
    export async function First(basket: Basket): Promise<number> {
        for await (const total of basket) return total;
        return 0;
    }`
};
const [php] = CompileTypeScriptProject("source.ts", files, { targets: ["php"] }).outputs;
const runtime = readFileSync(PortableRuntimeSources.php, "utf8");
const program = [runtime, ...php.methods.map(m => m.source),
    "$basket = new MuClass_Basket(new MuArray([1.0, 2.0]), MuPromise::await(mu_ReadMinimum('./prices')) - 2.0);",
    "echo MuPromise::await(mu_First($basket));"
];
writeFileSync("example.php", program.join("\n"), { flag: "wx" });
```

La cesta suma 5 y 7 y devuelve 12. El capítulo 35 explica el entorno de ejecución de PHP y cómo generar una vista en PNG.

#### Diseño y actualización de imágenes

Guarda el ejemplo como view.php junto a node_modules. Asigna a NODE_BIN y CHROME_BIN las rutas absolutas de Node.js y Chromium. Ejecuta php view.php para crear un PNG de dos columnas. PHP debe permitir proc_open.

```php
<?php
$dir = __DIR__ . '/node_modules/gulp-mu-js2xxl/src/runtime/php';
require $dir . '/MuScalar.php';
MuEventTarget::useLiveChromium(
    getenv('NODE_BIN'), getenv('CHROME_BIN'), $dir . '/render.mjs'
);
try {
    MuEventTarget::viewport(320, 80);
    $doc = MuEventTarget::document();
    $row = $doc->createElement('section');
    $row->setAttribute('style',
        'display:grid;grid-template-columns:2fr 1fr;' .
        'background:#e8f4ff;padding:20px;font:24px sans-serif');
    foreach (['3 × 4 EUR', '12 EUR'] as $label) {
        $cell = $doc->createElement('span');
        $cell->put('textContent', $label);
        $row->appendChild($cell);
    }
    $doc->get('body')->appendChild($row);
    file_put_contents('total.png', $doc->renderPng());
} finally {
    MuEventTarget::useGd();
}
```

Chromium se encarga de Flexbox, Grid, texto multilingüe y árboles Shadow DOM abiertos o cerrados con slots. useLiveChromium mantiene el navegador abierto entre imágenes. requestAnimationFrame programa la siguiente llamada. renderPng espera los datos de imagen y la frecuencia puede variar. Para dibujar rectángulos sencillos basta con GD.

#### Red y archivos

La aplicación autoriza el acceso a la red. configure funciona en local. connect envía de forma síncrona. connectAsync requiere cURL con DNS asíncrono. Ambos limitan GET y POST a un origen y no siguen redirecciones.

Carga por separado los archivos CSS, las imágenes y las fuentes WOFF con loadResource. Para subir archivos, la aplicación entrega un flujo a MuUpload::fromStream y selecciona el archivo con selectFiles. Un nombre por sí solo no abre un archivo local.

### De JavaScript a una web con WASM

Guarda los dos ejemplos en orden en demo.mjs. Usa Node.js 20 o posterior, Rust con la edición 2024 y el destino wasm32-unknown-unknown. Compila solo fuentes fiables. La primera parte duplica 3,5 e imprime 7.

```js
import { BuildWasm } from "gulp-mu-js2xxl/wasm";

const source = "function(/*#double*/x)/*#double*/{return 2*x;}";
const { bytes } = await BuildWasm({
  runtime: false, options: { rustCompatibility: false },
  methods: [{ name: "Twice", source }],
  requiredExports: ["mu_Twice"]
});
const { instance } = await WebAssembly.instantiate(bytes);
console.log(instance.exports.mu_Twice(3.5)); // 7
```

#### Uso de código Rust existente

BuildWasm convierte métodos y clases. Si ya generas código Rust completo, pásalo a CompileWasm. InspectWasm comprueba los bytes existentes. Por defecto no se permiten importaciones. Limita las exportaciones con allowedExports y prueba las firmas llamando a las funciones.

#### Empaquetado y carga de archivos

```js
import { PackageSite } from "gulp-mu-js2xxl/site";

const html = `<!doctype html><body><script type="module">
const wasm = await fetch("./core.wasm");
const mod = await WebAssembly.instantiateStreaming(wasm);
document.body.append(String(mod.instance.exports.mu_Twice(3.5)));
</script>`;
await PackageSite({
  project: "demo", version: "1.0.0", outputDir: "demo-release",
  access: "public-anonymous", compression: "auto",
  chunkBytes: 1024 * 1024,
  files: [
    { name: "index.html", bytes: new TextEncoder().encode(html) },
    { name: "core.wasm", bytes }
  ]
});
```

Ejecuta node demo.mjs. El directorio demo-release no debe existir aún. Sírvelo mediante localhost o HTTPS y abre la página inicial. El service worker entrega el módulo y el navegador muestra 7.

Para archivos grandes usa path en lugar de bytes. Con auto, el empaquetador aplica gzip antes de cifrar solo si reduce el tamaño del bloque. En una solicitud Range, el worker verifica solo los bloques necesarios.

Con public-anonymous la clave es pública. Para controlar el acceso, usa external y valida la sesión en el servidor antes de que resolveKey reciba la clave. Admite datos sin cifrar solo en archivos de usuario validados por separado.

### Empaquetado de archivos y cargador de navegador

El cifrado y la conversión de archivos son API independientes. Las entradas `/package`, `/node` y `/browser` permiten el empaquetado autenticado y la carga de bytes arbitrarios, como módulos y activos WASM. Se pueden permitir archivos de usuario no cifrados mediante una regla de carga explícita. El cifrado no proporciona una protección de copia completa para el código o los activos utilizados en el navegador.

Los detalles se pueden encontrar en el [Acuerdo de empaquetado API y formato de archivo](https://github.com/mamekudz/microJS2XXL/blob/main/docs/compiler/encrypted-packages.de-DE.md).

### De C# a JavaScript, PHP y WASM

El proyecto hermano [µXXL2JS](https://github.com/mamekudz/microXXL2JS) (gulp-mu-xxl2js) convierte funciones C# compatibles en TypeScript editable y JavaScript anotado para µJS2XXL. Así puedes reutilizar un cálculo en el navegador y en otros lenguajes. Las anotaciones distinguen int de uint, aunque ambos se representen como number en TypeScript.

Instala ambos paquetes en el mismo proyecto. Para C#, µXXL2JS requiere el entorno de ejecución de .NET 8. Guarda la clase como Demo.cs y el script como bridge.mjs.

```sh
npm install --save-dev gulp-mu-xxl2js@0.1.2
```

```csharp
public static class Demo {
    public static double Twice(double value) => value * 2.0;
}
```

ConvertProject admite csharp, cs y c# en language, además de javascript, js, typescript y ts. No distingue mayúsculas de minúsculas. Usa javascript o typescript en via para la transferencia en memoria.

```js
import { readFileSync, writeFileSync } from "node:fs";
import { ConvertProject } from "gulp-mu-js2xxl";
import { PortableRuntimeSources } from "gulp-mu-js2xxl/compiler";

const { contract, outputs } = await ConvertProject({
  source: readFileSync("Demo.cs", "utf8"),
  sourceId: "Demo.cs", language: "C#",
  via: "typescript", targets: ["php", "wasm"]
});
writeFileSync("Demo.mjs", contract.javascript);
const runtime = readFileSync(PortableRuntimeSources.php, "utf8");
writeFileSync("Demo.php", [
  runtime, outputs[0].methods[0].source, "echo mu_Twice(3.5);"
].join("\n"));
const { Twice } = await import("./Demo.mjs");
console.log(Twice(3.5));
```

Ejecuta node bridge.mjs y después php Demo.php con PHP 8.4. Ambos imprimen 7. Solo el ejemplo importa el JavaScript generado. Usa código de confianza para este paso. El destino wasm produce código Rust para compilarlo después.

Las variantes siguientes también se admiten en via (JS/TS) y en los destinos correspondientes. Elige cada destino una sola vez, incluso si tiene varios nombres como cs y C#.

```text
JavaScript  js, mjs, cjs, ecmascript     TypeScript  ts, mts, cts
C#          cs, csharp, c-sharp          C++         cpp, cc, cxx, cplusplus
Rust        rs, rustlang                 WebAssembly wasm
Java        java, .java                  Kotlin      kt, kts
Swift       swiftlang, .swift            PHP         php8, .php
Python      py, py3, python3             Go          golang, .go
```

#### Transferencia directa de clases

Si ya tienes el resultado de µXXL2JS, CompileXXL2JS acepta la clase compatible completa con su constructor, propiedad y método. Guarda este ejemplo como counter.mjs.

```js
import { compileSource } from "gulp-mu-xxl2js";
import { CompileXXL2JS } from "gulp-mu-js2xxl/compiler";

const source = `public class Counter {
  public double Value { get; set; }
  public Counter(double value) { Value = value; }
  public double Add(double n) { Value += n; return Value; }
}`;
const input = compileSource(source, {
  language: "cs", targets: ["typescript"]
});
const { outputs } = await CompileXXL2JS(input, {
  source, sourceId: "Counter.cs", targets: ["php", "swift"]
});
console.log(outputs.map(o => o.classes[0].name).join(", "));
```

node counter.mjs imprime Counter, Counter. Cada destino expone el código PHP o Swift en classes[0].source. Las funciones de clase admitidas dependen del destino.

contract contiene el nombre canónico del lenguaje de entrada, los tipos nativos y los símbolos. La transferencia coteja los comentarios de tipo con las declaraciones. Consérvalos al editar. El tipo number por sí solo no permite recuperar un tipo entero perdido.

ProjectDiagnostic indica code, stage y sourceId. Si locationBasis vale frontend, la posición procede del analizador de entrada. Si vale declaration, apunta al nombre de la declaración original. Pasa source para esta búsqueda. Si no hay coincidencia, puede faltar la posición.

#### Comprobar varios archivos antes de la conversión

Guarda el código como check.mjs. En files, cada ruta relativa se asocia a su código fuente. La importación de ./math.js se resuelve en math.ts del mismo directorio. Usa importaciones con nombre sin alias y nombres únicos para clases y funciones.

```js
import { AnalyzeProject, ConvertProject } from "gulp-mu-js2xxl";

const files = {
  "main.ts": `import { twice } from "./math.js";
    export function score(n: number): number {
      return twice(n) + 1;
    }`,
  "math.ts": `export function twice(n: number): number {
      return n * 2;
    }`
};
const options = { files, language: "ts", targets: ["php", "swift"] };
const report = await AnalyzeProject(options);
if (report.compatible) {
  const { outputs } = await ConvertProject(options);
  for (const o of outputs) console.log(o.target, o.methods.length);
} else {
  console.log(JSON.stringify(report.targets, null, 2));
}
```

Ejecuta node check.mjs. Aparecen php 2 y swift 2. Cada destino recibe score y twice. AnalyzeProject comprueba los generadores en memoria sin compilar ni ejecutar los programas de destino. Si hay errores, report.targets muestra el primer diagnóstico de cada destino afectado. ConvertProject exige que todos superen la comprobación.

Para C#, µXXL2JS 0.1.2 procesa cada archivo por separado. Las referencias entre archivos C# requieren un adaptador projectFrontend que resuelva los símbolos de todo el proyecto. FrontendLanguages de gulp-mu-js2xxl/languages enumera los identificadores de lenguaje. El valor expression de locationBasis señala una expresión localizada con precisión en el original.

DescribeNativeType describe tipos como Dictionary<string, int?[]> y enumeraciones. La compatibilidad depende del generador. PHP (64 bits), Python, Kotlin y Go admiten expresiones simples de retorno int y uint con suma, resta, Math.imul, operaciones de bits y desplazamientos. Este perfil excluye la división.

### Control de descargas y actualizaciones

Estas opciones de PackageSite limitan las solicitudes paralelas a dos y almacenan hasta 8 MB de datos cifrados en caché. Se precarga core.wasm salvo que el navegador indique ahorro de datos.

```js
concurrency: 2, retries: 2, persistentBytes: 8 * 1024 * 1024,
preload: ["core.wasm"],
```

PreloadSite informa del progreso mediante onProgress. WatchSiteUpdates avisa del cambio de versión para que la aplicación pueda guardar el estado antes de reiniciarse. Usa previous con el resumen verificado del manifiesto para reutilizar bloques sin cambios.

### Errores y estado de los objetos en Swift

La salida directa en Swift admite try/catch/finally. El ejemplo lee una puntuación de un objeto anidado. El valor 0 se conserva. Solo se usa 5 si falta la puntuación o es null.

Guarde el código como score.mjs en un directorio vacío con el paquete instalado. Node.js escribe los archivos Swift. El compilador de Swift genera el ejecutable.

```js
import { copyFileSync, writeFileSync } from "node:fs";
import {
  ConvertMethodSource, SwiftRuntimeSource
} from "gulp-mu-js2xxl";

const source = `function() /*#int*/ {
  const /*#value*/ state = { player: {} };
  let /*#value*/ score = state.player?.score;
  score ??= 5;
  try {
    if (score < 0) throw new RangeError("score");
    return score;
  } catch ({ name }) {
    return name === "RangeError" ? -1 : -2;
  }
}`;
const swift = ConvertMethodSource("Score", source, {
  target: "swift"
});
copyFileSync(SwiftRuntimeSource, "MuScalar.swift");
writeFileSync("Score.swift", swift);
writeFileSync("main.swift", "print(try mu_ScoreThrowing())");
```

Ejecute estos comandos en la terminal. Después asigne a player el valor { score: 0 } o { score: -3 } y repita los tres pasos. Los resultados son 0 y −1, respectivamente.

```sh
node score.mjs
swiftc MuScalar.swift Score.swift main.swift -o score
./score
```

El programa imprime 5. mu_ScoreThrowing transmite los errores sin capturar a Swift como MuJSException. Su propiedad value contiene el valor lanzado. En mu_Score, un error sin capturar termina el proceso.

En el repositorio, npm run verify:swift-exceptions compara JavaScript con Swift nativo. El comando npm run verify:swift-xxl2js comprueba además la integración de C# mediante TypeScript y JavaScript. Los dispositivos Apple requieren pruebas propias.

### Documentación y desarrollo

- [Manual en español (PDF)](https://github.com/mamekudz/microJS2XXL/blob/main/docs/microJS2XXL-es.pdf)
- [Notas de la versión y detalles de la migración](https://github.com/mamekudz/microJS2XXL/blob/main/RELEASE-NOTES.md)
- [Historial de versiones completo](https://github.com/mamekudz/microJS2XXL/blob/main/RELEASES.json) · [Versiones GitHub](https://github.com/mamekudz/microJS2XXL/releases)
- [Inicialización del proyecto y requisitos del compilador](https://github.com/mamekudz/microJS2XXL/blob/main/dev/PROJECT-INIT.md)

En una copia de trabajo del repositorio, `npm run project:init` instala las dependencias de npm y recarga las cadenas de herramientas nativas especificadas Swift/Rust/Go para Ubuntu 24.04 x86_64, en Windows también a través de WSL. `npm run project:doctor` comprueba este estado. Los destinos de lenguaje adicionales requieren compiladores adicionales. Estas tareas son parte del desarrollo del repositorio y no son un requisito de instalación para todos los usuarios de npm.

El repositorio contiene tareas Gulp para inicialización, ejemplos y documentación. `npm test` ejecuta las pruebas; `npm run verify:targets` compara los destinos nativos una vez que se instalan los compiladores necesarios. Las pruebas de conversión aprobadas no reemplazan la aceptación completa de la aplicación o del juego.

### Licencia

MIT. Copyright © 2026 Meinolf Amekudzi. Consulte [LICENCIA](https://github.com/mamekudz/microJS2XXL/blob/main/LICENSE). La conversión o empaquetado de programas y activos de terceros no cambia sus licencias.

---

## Français

µJS2XXL traduit la logique partagée d’une application en code source pour dix cibles. Il accepte du JavaScript annoté et un sous-ensemble de TypeScript. Les premiers exemples utilisent C# par défaut. Le chapitre 34 montre comment générer et tester neuf variantes.

### Installation

Le prérequis est Node.js à partir de la version 20.

```sh
npm install --save-dev --save-exact gulp-mu-js2xxl@1.9.0
```

L'ancien package `gulp-mu-js2cs` a été renommé `gulp-mu-js2xxl`. Pendant la migration, les dépendances des packages et les chemins d’importation doivent être ajustés.

### Démarrage rapide

```js
import { ConvertMethodSource } from "gulp-mu-js2xxl";

const source = "function(/*#double*/value)/*#double*/ { return value * 2; }";
const csharp = ConvertMethodSource("Scale", source);
console.log(csharp);
```

La destination par défaut est C#. Une autre cible prise en charge peut être choisie via l'argument d'option, telle que `{ target: "cpp" }`. Le convertisseur fournit le code source ; le projet utilisateur fournit l'application environnante, le runtime d'accompagnement requis et le compilateur.

### Frais de port pour neuf cibles

ShippingCents reçoit le poids en grammes, le sous-total en centimes et un indicateur de livraison express. Jusqu’à 5 kg, le port standard est gratuit dès 7500 centimes. Le supplément express est de 600 centimes. Pour une commande de 7500 centimes, la livraison express coûte 600 centimes à 5000 g et 1890 à 5001 g. La valeur −1 indique que l’envoi est impossible.

```js
import { ShippingCents } from
    "./node_modules/gulp-mu-js2xxl/examples/shipping/rates.mjs";
console.log(ShippingCents(5000, 7500, true)); // 600
console.log(ShippingCents(5001, 7500, true)); // 1890
```

Après installation du paquet, lancez le générateur depuis le répertoire du projet. Il écrit les sources dans build/shipping. Exécutez la version Python et comparez les onze lignes avec expected.json dans ce répertoire.

```sh
node node_modules/gulp-mu-js2xxl/examples/shipping/generate.mjs
python build/shipping/python/main.py
```

Une fois tous les outils installés, lancez le script de vérification. Il compile et exécute les neuf variantes, dont WebAssembly via Rust. Il compare 99 résultats à ceux de JavaScript et aux tarifs attendus.

```sh
node node_modules/gulp-mu-js2xxl/examples/shipping/verify.mjs
```

[Sources et prérequis](https://github.com/mamekudz/microJS2XXL/tree/main/examples/shipping)

### Entrée TypeScript et génération directe

CompileSource vérifie l’entrée et renvoie des fragments de méthodes. Enregistrez l’exemple dans un fichier .mjs et lancez-le avec Node.js. Le programme affiche la fonction dans trois langages. L’application ajoute le support d’exécution fourni par PortableRuntimeSources et compile le code.

```js
import { CompileSource } from "gulp-mu-js2xxl/compiler";
const source = "export function Fee(x: number): number { return x + 600; }";
const result = CompileSource(source, {
    language: "typescript",
    targets: ["python", "kotlin", "go"]
});
for (const output of result.outputs) {
    console.log(output.target, output.methods[0].source);
}
```

Pour Python, Kotlin et Go, `CompileTypeScriptProject` relie les imports nommés et exécute une seule fois les initialisations de `const` et `let` dans l’ordre des dépendances. Les imports de types seuls ne déclenchent aucune exécution. Les fonctions de rappel unaires acceptent et renvoient des nombres, des chaînes et des booléens. Les Map peuvent aussi stocker des chaînes, des booléens et des références à des objets.

### Autres exemples pratiques

#### Compilez et exécutez WebAssembly

Enregistrez sous generate-wasm.mjs et exécutez avec Node.js. Cet exemple scalaire nécessite un compilateur Rust avec la cible wasm32-unknown-unknown.

```js
import { ConvertMethodSource } from "gulp-mu-js2xxl";
import { writeFile } from "node:fs/promises";
const source = "function(/*#double*/value)/*#double*/" +
    "{ return value * 2; }";
await writeFile("module.rs",
    ConvertMethodSource("Scale", source, { target: "wasm" }));
```

Compilez le fichier Rust généré :

```sh
rustc --edition=2024 --target wasm32-unknown-unknown --crate-type cdylib module.rs -O -o module.wasm
```

Exécutez ensuite ce module Node.js dans le même répertoire. Le résultat est 6.

```js
import { readFile } from "node:fs/promises";
const { instance } = await WebAssembly.instantiate(
    await readFile("module.wasm"), {});
console.log(instance.exports.mu_Scale(3)); // 6
```

#### Chiffrer les octets et les récupérer inchangés

Ce pass local montre l'emballage déconnecté API. La clé n'existe que pour ce processus. Le stockage des clés et le partage en ligne autorisé sont des tâches distinctes ; un secret partagé n'appartient pas de manière permanente à un client public.

```js
import { GenerateKey, EncryptBytes, DecryptBytes }
    from "gulp-mu-js2xxl/package";
const key = GenerateKey();
const metadata = {
    keyId: "demo-key", packageId: "demo-data",
    release: "demo", contentType: "application/octet-stream"
};
try {
    const packed = await EncryptBytes(new Uint8Array([1, 2, 3]),
        { key, metadata });
    const result = await DecryptBytes(packed,
        { key, expected: metadata });
    console.log([...result.bytes].join(",")); // 1,2,3
} finally {
    key.fill(0);
}
```

#### Charger les niveaux utilisateur non chiffrés

Dans une application de navigateur, remplacez le fichier d'exemple par le fichier sélectionné par l'utilisateur. Le texte brut est expressément autorisé ; Le schéma de niveaux du jeu doit également être vérifié. Aucun code de jeu n'est exécuté ici.

```js
import { LoadBytes } from "gulp-mu-js2xxl/browser";
const file = new File(['{"name":"User room"}'], "room.json",
    { type: "application/json" });
const result = await LoadBytes(file, { policy: "allow-plaintext" });
console.log(result.authenticated); // false
console.log(JSON.parse(new TextDecoder().decode(result.bytes)).name);
// User room
```

### Langages cibles et intégrations

| Cible | Manière disponible |
| --- | --- |
| C# et C++20 | Sortie directe du code source avec des contrats documentés pour les valeurs scalaires et les temps d'exécution de référence |
| Rust et WebAssembly | Code source Rust ; la cible WASM est ensuite compilée dans un module `.wasm` à l'aide de Rust |
| Java/JVM | Code source Java et runtime associé |
| Swift | Sortie directe du code source avec le runtime Swift ; alternativement une connexion native Rust via le C-ABI |
| Kotlin | Génération directe du code source ou adaptateur JVM pour le code Java généré |
| Python | Génération directe du code source ou liaison native avec Rust via ctypes |
| Go | Génération directe du code source ou liaison native avec Rust via cgo |
| PHP | Fonctions, fermetures, tableaux denses, Map, Set et classes (`MuScalar.php`) |
| TypeScript | Entrée avec contrôle des types pour les fonctions prises en charge et déclarations de types pour les API publiques |

La syntaxe et la sémantique sont prises en charge à des degrés divers en fonction de la cible. La [Matrice cible](https://github.com/mamekudz/microJS2XXL/blob/main/TARGETS.json) et les [Guides du convertisseur](https://github.com/mamekudz/microJS2XXL/tree/main/docs/compiler) sont pertinents. La sortie directe Swift comprend des classes, des fermetures, des collections et un moteur UTF-16-RegExp limité. Les limites des fonctions étendues du RegExp et de l'acceptation des appareils Apple sont décrites dans l'[Accord Swift-RegExp] (https://github.com/mamekudz/microJS2XXL/blob/main/docs/compiler/swift-regexp-018.de-DE.md).

### PHP 8.4 CLI

Enregistrez le fichier sous `generate.mjs` et exécutez `node generate.mjs`. La commande `php example.php` affiche `12`.

```js
import { readFileSync, writeFileSync } from "node:fs";
import { CompileTypeScriptProject, PortableRuntimeSources } from "gulp-mu-js2xxl/compiler";

const files = {
    "prices.ts": `export function Minimum(): number { return 0; }
    export default class PriceList {
        constructor(public items: number[]) {}
        get total(): number {
            const prices = new Map<number, number>();
            prices.set(1, 5).set(2, 7);
            let sum = 0;
            for (const id of this.items) sum += prices.get(id) ?? 0;
            return sum;
        }
    }`,
    "source.ts": `import Base, * as catalog from "./prices";
    export async function ReadMinimum(path: string): Promise<number> {
        const prices = await import(path);
        return prices.Minimum();
    }
    export class Basket extends Base {
        #discount = 0;
        constructor(items: number[], rebate: number = 0) {
            super(items);
            this.rebate = rebate;
        }
        #clamp(min: number, value: number): number { return Math.max(min, value); }
        private set rebate(value: number) {
            const limits: [number] = [catalog.Minimum()];
            const clamp = this.#clamp.bind(this, ...limits);
            this.#discount = clamp(value);
        }
        private get rebate(): number { return this.#discount; }
        override get total(): number { return super.total - this.rebate; }
        async delayedTotal(): Promise<number> {
            await new Promise<void>(resolve => setTimeout(resolve, 1));
            return this.total;
        }
        async *[Symbol.asyncIterator]() { yield await this.delayedTotal(); }
    }
    export async function First(basket: Basket): Promise<number> {
        for await (const total of basket) return total;
        return 0;
    }`
};
const [php] = CompileTypeScriptProject("source.ts", files, { targets: ["php"] }).outputs;
const runtime = readFileSync(PortableRuntimeSources.php, "utf8");
const program = [runtime, ...php.methods.map(m => m.source),
    "$basket = new MuClass_Basket(new MuArray([1.0, 2.0]), MuPromise::await(mu_ReadMinimum('./prices')) - 2.0);",
    "echo MuPromise::await(mu_First($basket));"
];
writeFileSync("example.php", program.join("\n"), { flag: "wx" });
```

Le panier additionne 5 et 7 et renvoie 12. Le chapitre 35 présente l’environnement PHP et montre comment obtenir une vue au format PNG.

#### Mise en page et rendu continu

Enregistrez cet exemple dans view.php à côté de node_modules. Définissez NODE_BIN et CHROME_BIN avec les chemins absolus de Node.js et Chromium. Exécutez php view.php pour créer un PNG à deux colonnes. PHP doit autoriser proc_open.

```php
<?php
$dir = __DIR__ . '/node_modules/gulp-mu-js2xxl/src/runtime/php';
require $dir . '/MuScalar.php';
MuEventTarget::useLiveChromium(
    getenv('NODE_BIN'), getenv('CHROME_BIN'), $dir . '/render.mjs'
);
try {
    MuEventTarget::viewport(320, 80);
    $doc = MuEventTarget::document();
    $row = $doc->createElement('section');
    $row->setAttribute('style',
        'display:grid;grid-template-columns:2fr 1fr;' .
        'background:#e8f4ff;padding:20px;font:24px sans-serif');
    foreach (['3 × 4 EUR', '12 EUR'] as $label) {
        $cell = $doc->createElement('span');
        $cell->put('textContent', $label);
        $row->appendChild($cell);
    }
    $doc->get('body')->appendChild($row);
    file_put_contents('total.png', $doc->renderPng());
} finally {
    MuEventTarget::useGd();
}
```

Chromium gère Flexbox, Grid, le texte multilingue et les arbres Shadow DOM ouverts ou fermés avec des slots. useLiveChromium garde le navigateur ouvert entre les images. requestAnimationFrame planifie le prochain rappel. renderPng attend les données de l’image, donc la cadence varie. GD suffit pour de simples rectangles.

#### Réseau et fichiers

L’application autorise l’accès au réseau. configure fonctionne en local. connect est synchrone. connectAsync nécessite cURL avec DNS asynchrone. Les deux modes limitent GET et POST à une origine et ne suivent pas les redirections.

Chargez séparément les feuilles CSS, les images et les polices WOFF avec loadResource. Pour envoyer un fichier, l’hôte passe un flux à MuUpload::fromStream puis choisit le fichier avec selectFiles. Le nom seul ne donne pas accès au fichier local.

### De JavaScript à un site WASM

Enregistre les deux exemples à la suite dans demo.mjs. Utilise Node.js 20 ou plus récent, Rust édition 2024 et la cible wasm32-unknown-unknown. Compile uniquement des sources fiables. La première partie double 3,5 et affiche 7.

```js
import { BuildWasm } from "gulp-mu-js2xxl/wasm";

const source = "function(/*#double*/x)/*#double*/{return 2*x;}";
const { bytes } = await BuildWasm({
  runtime: false, options: { rustCompatibility: false },
  methods: [{ name: "Twice", source }],
  requiredExports: ["mu_Twice"]
});
const { instance } = await WebAssembly.instantiate(bytes);
console.log(instance.exports.mu_Twice(3.5)); // 7
```

#### Utiliser du code Rust existant

BuildWasm convertit les méthodes et les classes. Si tu génères déjà une source Rust complète, transmets-la à CompileWasm. InspectWasm vérifie les octets existants. Les imports sont interdits par défaut. Limite les exports avec allowedExports et teste les signatures en appelant les fonctions.

#### Empaqueter et charger les fichiers

```js
import { PackageSite } from "gulp-mu-js2xxl/site";

const html = `<!doctype html><body><script type="module">
const wasm = await fetch("./core.wasm");
const mod = await WebAssembly.instantiateStreaming(wasm);
document.body.append(String(mod.instance.exports.mu_Twice(3.5)));
</script>`;
await PackageSite({
  project: "demo", version: "1.0.0", outputDir: "demo-release",
  access: "public-anonymous", compression: "auto",
  chunkBytes: 1024 * 1024,
  files: [
    { name: "index.html", bytes: new TextEncoder().encode(html) },
    { name: "core.wasm", bytes }
  ]
});
```

Exécute node demo.mjs. Le dossier demo-release ne doit pas encore exister. Sers son contenu via localhost ou HTTPS et ouvre la page d’accueil. Le service worker fournit le module et le navigateur affiche 7.

Pour les gros fichiers, utilise path au lieu de bytes. Avec auto, le programme applique gzip avant le chiffrement uniquement si la taille du bloc diminue. Pour une requête Range, le worker vérifie uniquement les blocs nécessaires.

Avec public-anonymous, la clé est publique. Pour contrôler l’accès, utilise external et valide la session sur le serveur avant que resolveKey reçoive la clé. Réserve le chargement en clair aux fichiers utilisateur validés séparément.

### Packaging de fichiers et chargeur de navigateur

Le cryptage et la conversion des fichiers sont des API distincts. Les entrées `/package`, `/node` et `/browser` permettent le packaging authentifié et le chargement d'octets arbitraires, tels que les modules et actifs WASM. Les fichiers utilisateur non chiffrés peuvent être autorisés via une règle de chargement explicite. Le cryptage ne fournit pas une protection complète contre la copie du code ou des actifs utilisés dans le navigateur.

Les détails peuvent être trouvés dans le [Emballage API et accord de format de fichier] (https://github.com/mamekudz/microJS2XXL/blob/main/docs/compiler/encrypted-packages.de-DE.md).

### De C# à JavaScript, PHP et WASM

Le projet complémentaire [µXXL2JS](https://github.com/mamekudz/microXXL2JS) (gulp-mu-xxl2js) transforme les fonctions C# prises en charge en TypeScript modifiable et en JavaScript annoté pour µJS2XXL. Un même calcul peut ainsi servir dans le navigateur et dans d’autres langages. Les annotations distinguent int et uint, tous deux représentés par number en TypeScript.

Installe les deux paquets dans le même projet. Pour C#, µXXL2JS nécessite le runtime .NET 8. Enregistre la classe dans Demo.cs et le script dans bridge.mjs.

```sh
npm install --save-dev gulp-mu-xxl2js@0.1.2
```

```csharp
public static class Demo {
    public static double Twice(double value) => value * 2.0;
}
```

Pour language, ConvertProject accepte csharp, cs et c# ainsi que javascript, js, typescript et ts, sans tenir compte de la casse. Choisis javascript ou typescript dans via pour le transfert en mémoire.

```js
import { readFileSync, writeFileSync } from "node:fs";
import { ConvertProject } from "gulp-mu-js2xxl";
import { PortableRuntimeSources } from "gulp-mu-js2xxl/compiler";

const { contract, outputs } = await ConvertProject({
  source: readFileSync("Demo.cs", "utf8"),
  sourceId: "Demo.cs", language: "C#",
  via: "typescript", targets: ["php", "wasm"]
});
writeFileSync("Demo.mjs", contract.javascript);
const runtime = readFileSync(PortableRuntimeSources.php, "utf8");
writeFileSync("Demo.php", [
  runtime, outputs[0].methods[0].source, "echo mu_Twice(3.5);"
].join("\n"));
const { Twice } = await import("./Demo.mjs");
console.log(Twice(3.5));
```

Lance node bridge.mjs puis php Demo.php avec PHP 8.4. Les deux affichent 7. Seul l’exemple importe le JavaScript généré. Utilise du code de confiance pour cette étape. La cible wasm produit du code Rust à compiler ensuite.

Les variantes ci-dessous sont aussi acceptées pour via (JS/TS) et les cibles correspondantes. Ne sélectionne chaque cible qu’une fois, même si elle possède plusieurs noms comme cs et C#.

```text
JavaScript  js, mjs, cjs, ecmascript     TypeScript  ts, mts, cts
C#          cs, csharp, c-sharp          C++         cpp, cc, cxx, cplusplus
Rust        rs, rustlang                 WebAssembly wasm
Java        java, .java                  Kotlin      kt, kts
Swift       swiftlang, .swift            PHP         php8, .php
Python      py, py3, python3             Go          golang, .go
```

#### Transfert direct de classes

Si tu disposes déjà du résultat de µXXL2JS, CompileXXL2JS accepte la classe prise en charge avec son constructeur, sa propriété et sa méthode. Enregistre cet exemple dans counter.mjs.

```js
import { compileSource } from "gulp-mu-xxl2js";
import { CompileXXL2JS } from "gulp-mu-js2xxl/compiler";

const source = `public class Counter {
  public double Value { get; set; }
  public Counter(double value) { Value = value; }
  public double Add(double n) { Value += n; return Value; }
}`;
const input = compileSource(source, {
  language: "cs", targets: ["typescript"]
});
const { outputs } = await CompileXXL2JS(input, {
  source, sourceId: "Counter.cs", targets: ["php", "swift"]
});
console.log(outputs.map(o => o.classes[0].name).join(", "));
```

node counter.mjs affiche Counter, Counter. Chaque cible fournit le code PHP ou Swift dans classes[0].source. Les fonctionnalités de classe prises en charge dépendent de la cible.

contract contient le nom canonique du langage source, les types natifs et les symboles. Le transfert vérifie les commentaires de type par rapport aux déclarations. Conserve-les lors des modifications. Le type number seul ne permet pas de retrouver un type entier perdu.

ProjectDiagnostic indique code, stage et sourceId. Si locationBasis vaut frontend, la position vient de l’analyseur. Si sa valeur est declaration, elle désigne le nom de la déclaration d’origine. Fournis source pour cette recherche. Sans correspondance, la position peut manquer.

#### Vérifier plusieurs fichiers avant la conversion

Enregistrez le code dans check.mjs. Dans files, chaque chemin relatif correspond au texte source. L’import de ./math.js désigne math.ts dans le même répertoire. Utilisez des imports nommés sans alias et des noms uniques pour les classes et les fonctions.

```js
import { AnalyzeProject, ConvertProject } from "gulp-mu-js2xxl";

const files = {
  "main.ts": `import { twice } from "./math.js";
    export function score(n: number): number {
      return twice(n) + 1;
    }`,
  "math.ts": `export function twice(n: number): number {
      return n * 2;
    }`
};
const options = { files, language: "ts", targets: ["php", "swift"] };
const report = await AnalyzeProject(options);
if (report.compatible) {
  const { outputs } = await ConvertProject(options);
  for (const o of outputs) console.log(o.target, o.methods.length);
} else {
  console.log(JSON.stringify(report.targets, null, 2));
}
```

Exécutez node check.mjs. La commande affiche php 2 et swift 2. Chaque cible reçoit score et twice. AnalyzeProject vérifie les générateurs en mémoire sans compiler ni exécuter les programmes cibles. En cas d’échec, report.targets indique le premier diagnostic de chaque cible concernée. ConvertProject exige la réussite de toutes les vérifications.

Pour C#, µXXL2JS 0.1.2 traite les fichiers séparément. Les références entre fichiers C# nécessitent un adaptateur projectFrontend qui résout les symboles du projet entier. FrontendLanguages dans gulp-mu-js2xxl/languages répertorie les identifiants de langage. La valeur expression de locationBasis désigne une expression précisément localisée dans le code source.

DescribeNativeType décrit des types tels que Dictionary<string, int?[]> et les énumérations. La prise en charge dépend du générateur. PHP (64 bits), Python, Kotlin et Go acceptent les expressions de retour simples de type int ou uint avec addition, soustraction, Math.imul, opérations bit à bit et décalages. La division reste hors de ce profil.

### Gérer les téléchargements et les mises à jour

Ces options de PackageSite limitent à deux les requêtes simultanées et mettent en cache jusqu’à 8 Mo de données chiffrées. Le démarrage précharge core.wasm sauf si le navigateur signale le mode économie de données.

```js
concurrency: 2, retries: 2, persistentBytes: 8 * 1024 * 1024,
preload: ["core.wasm"],
```

PreloadSite indique la progression via onProgress. WatchSiteUpdates signale un changement de version pour que l’application puisse sauvegarder son état avant le redémarrage. Utilise previous avec l’empreinte vérifiée du manifeste pour réutiliser les blocs inchangés.

### Erreurs et état des objets en Swift

La sortie Swift directe prend en charge try/catch/finally. Cet exemple lit un score dans un objet imbriqué. Le score 0 est conservé. La valeur par défaut 5 ne s’applique que si le score manque ou vaut null.

Enregistrez le code sous score.mjs dans un répertoire vide où le paquet est installé. Node.js écrit les fichiers Swift. Le compilateur Swift produit l’exécutable.

```js
import { copyFileSync, writeFileSync } from "node:fs";
import {
  ConvertMethodSource, SwiftRuntimeSource
} from "gulp-mu-js2xxl";

const source = `function() /*#int*/ {
  const /*#value*/ state = { player: {} };
  let /*#value*/ score = state.player?.score;
  score ??= 5;
  try {
    if (score < 0) throw new RangeError("score");
    return score;
  } catch ({ name }) {
    return name === "RangeError" ? -1 : -2;
  }
}`;
const swift = ConvertMethodSource("Score", source, {
  target: "swift"
});
copyFileSync(SwiftRuntimeSource, "MuScalar.swift");
writeFileSync("Score.swift", swift);
writeFileSync("main.swift", "print(try mu_ScoreThrowing())");
```

Exécutez ces commandes dans un terminal. Donnez ensuite à player la valeur { score: 0 } ou { score: -3 } et répétez les trois étapes. Vous obtenez respectivement 0 et −1.

```sh
node score.mjs
swiftc MuScalar.swift Score.swift main.swift -o score
./score
```

Le programme affiche 5. mu_ScoreThrowing transmet à Swift les erreurs non interceptées sous forme de MuJSException. La propriété value contient la valeur levée. Avec mu_Score, une erreur non interceptée arrête le processus.

Dans le dépôt, npm run verify:swift-exceptions compare JavaScript et Swift natif. La commande npm run verify:swift-xxl2js teste aussi l’intégration C# via TypeScript et JavaScript. Les appareils Apple nécessitent des tests distincts.

### Documentation et développement

- [Manuel en français (PDF)](https://github.com/mamekudz/microJS2XXL/blob/main/docs/microJS2XXL-fr.pdf)
- [Notes de version et détails de la migration](https://github.com/mamekudz/microJS2XXL/blob/main/RELEASE-NOTES.md)
- [Historique complet des versions](https://github.com/mamekudz/microJS2XXL/blob/main/RELEASES.json) · [Versions GitHub](https://github.com/mamekudz/microJS2XXL/releases)
- [Exigences d'initialisation du projet et du compilateur](https://github.com/mamekudz/microJS2XXL/blob/main/dev/PROJECT-INIT.md)

Dans une copie de travail du référentiel, `npm run project:init` installe les dépendances npm et recharge les chaînes d'outils natives Swift/Rust/Go spécifiées pour Ubuntu 24.04 x86_64, sous Windows également via WSL. `npm run project:doctor` vérifie cet état. Des cibles de langage supplémentaires nécessitent des compilateurs supplémentaires. Ces tâches font partie du développement du référentiel et ne constituent pas une condition d'installation pour chaque utilisateur npm.

Le référentiel contient des tâches Gulp pour l'initialisation, des exemples et de la documentation. `npm test` exécute les tests ; `npm run verify:targets` compare les cibles du langage natif une fois les compilateurs requis installés. Les tests de conversion réussis ne remplacent pas l’acceptation complète de l’application ou du jeu.

### Licence

MIT. Copyright © 2026 Meinolf Amekudzi. Voir [LICENCE](https://github.com/mamekudz/microJS2XXL/blob/main/LICENSE). La conversion ou le regroupement de programmes et d’actifs tiers ne modifie pas leurs licences.

---

## Русский

µJS2XXL переводит общую логику приложения в исходный код для десяти целей. На вход подают JavaScript с аннотациями или поддерживаемое подмножество TypeScript. Первые примеры используют C# по умолчанию. В главе 34 показано, как создать и проверить девять вариантов.

### Установка

Необходимым условием является Node.js версии 20.

```sh
npm install --save-dev --save-exact gulp-mu-js2xxl@1.9.0
```

Бывший пакет `gulp-mu-js2cs` был переименован в `gulp-mu-js2xxl`. Во время миграции необходимо настроить зависимости пакетов и пути импорта.

### Быстрый старт

```js
import { ConvertMethodSource } from "gulp-mu-js2xxl";

const source = "function(/*#double*/value)/*#double*/ { return value * 2; }";
const csharp = ConvertMethodSource("Scale", source);
console.log(csharp);
```

Назначением по умолчанию является C#. Другой поддерживаемый целевой объект можно выбрать с помощью аргумента опции, например `{ target: "cpp" }`. Конвертер предоставляет исходный код; пользовательский проект предоставляет окружающее приложение, необходимую сопутствующую среду выполнения и компилятор.

### Расчёт стоимости доставки для девяти платформ

ShippingCents принимает вес в граммах, сумму заказа в центах и признак экспресс-доставки. При весе до 5 кг включительно стандартная доставка бесплатна от 7500 центов. За срочность добавляется 600 центов. Для заказа на 7500 центов экспресс-доставка стоит 600 центов при весе 5000 г и 1890 при 5001 г. Результат −1 означает, что доставка невозможна.

```js
import { ShippingCents } from
    "./node_modules/gulp-mu-js2xxl/examples/shipping/rates.mjs";
console.log(ShippingCents(5000, 7500, true)); // 600
console.log(ShippingCents(5001, 7500, true)); // 1890
```

Установите пакет и запустите генератор из каталога проекта. Он запишет исходный код в build/shipping. Запустите пример на Python и сравните одиннадцать строк с файлом expected.json в этом каталоге.

```sh
node node_modules/gulp-mu-js2xxl/examples/shipping/generate.mjs
python build/shipping/python/main.py
```

Установив все инструменты, запустите проверку. Скрипт собирает и запускает девять вариантов, включая WebAssembly через Rust. Он сравнивает 99 результатов с JavaScript и контрольными тарифами.

```sh
node node_modules/gulp-mu-js2xxl/examples/shipping/verify.mjs
```

[Исходные файлы и требования](https://github.com/mamekudz/microJS2XXL/tree/main/examples/shipping)

### Входной код TypeScript и прямая генерация

CompileSource проверяет входной код и возвращает фрагменты методов. Сохраните пример в файле .mjs и запустите его через Node.js. Программа выведет функцию на трёх языках. Для сборки приложения добавьте код среды выполнения из PortableRuntimeSources.

```js
import { CompileSource } from "gulp-mu-js2xxl/compiler";
const source = "export function Fee(x: number): number { return x + 600; }";
const result = CompileSource(source, {
    language: "typescript",
    targets: ["python", "kotlin", "go"]
});
for (const output of result.outputs) {
    console.log(output.target, output.methods[0].source);
}
```

Для Python, Kotlin и Go функция `CompileTypeScriptProject` связывает именованные импорты и однократно выполняет инициализаторы `const` и `let` в порядке зависимостей. Импорт только типов не запускает код. Функции обратного вызова с одним аргументом принимают и возвращают числа, строки и логические значения. Map также хранит строки, логические значения и ссылки на объекты.

### Больше практических примеров

#### Скомпилируйте и запустите WebAssembly

Сохраните как generate-wasm.mjs и запустите с Node.js. Для этого скалярного примера требуется компилятор Rust с целевым адресом wasm32-unknown-unknown.

```js
import { ConvertMethodSource } from "gulp-mu-js2xxl";
import { writeFile } from "node:fs/promises";
const source = "function(/*#double*/value)/*#double*/" +
    "{ return value * 2; }";
await writeFile("module.rs",
    ConvertMethodSource("Scale", source, { target: "wasm" }));
```

Скомпилируйте сгенерированный файл Rust:

```sh
rustc --edition=2024 --target wasm32-unknown-unknown --crate-type cdylib module.rs -O -o module.wasm
```

Затем запустите этот модуль Node.js в том же каталоге. Результат — 6.

```js
import { readFile } from "node:fs/promises";
const { instance } = await WebAssembly.instantiate(
    await readFile("module.wasm"), {});
console.log(instance.exports.mu_Scale(3)); // 6
```

#### Шифрование байтов и восстановление их без изменений

На этом локальном пропуске показана отключенная упаковка API. Ключ существует только для этого процесса. Хранение ключей и авторизованный обмен ими в Интернете — это отдельные задачи; общий секрет не принадлежит постоянно общедоступному клиенту.

```js
import { GenerateKey, EncryptBytes, DecryptBytes }
    from "gulp-mu-js2xxl/package";
const key = GenerateKey();
const metadata = {
    keyId: "demo-key", packageId: "demo-data",
    release: "demo", contentType: "application/octet-stream"
};
try {
    const packed = await EncryptBytes(new Uint8Array([1, 2, 3]),
        { key, metadata });
    const result = await DecryptBytes(packed,
        { key, expected: metadata });
    console.log([...result.bytes].join(",")); // 1,2,3
} finally {
    key.fill(0);
}
```

#### Загрузка незашифрованных уровней пользователя

В приложении браузера замените файл примера файлом, выбранным пользователем. Простой текст явно разрешен; Также необходимо проверить схему уровней игры. Никакой игровой код здесь не выполняется.

```js
import { LoadBytes } from "gulp-mu-js2xxl/browser";
const file = new File(['{"name":"User room"}'], "room.json",
    { type: "application/json" });
const result = await LoadBytes(file, { policy: "allow-plaintext" });
console.log(result.authenticated); // false
console.log(JSON.parse(new TextDecoder().decode(result.bytes)).name);
// User room
```

### Целевые языки и интеграции

| Цель | Доступный способ |
| --- | --- |
| C# и C++20 | Прямой вывод исходного кода с документированными контрактами для скалярных значений и эталонных сред выполнения |
| Rust и WebAssembly | Исходный код Rust; цель WASM затем компилируется в модуль `.wasm` с использованием Rust |
| Java/JVM | Исходный код Java и сопутствующая среда выполнения |
| Swift | Прямой вывод исходного кода с помощью среды выполнения Swift; альтернативно родное соединение Rust через C-ABI |
| Kotlin | Прямая генерация кода или адаптер JVM для сгенерированного кода Java |
| Python | Прямая генерация кода или подключение ядра Rust через ctypes |
| Go | Прямая генерация кода или подключение ядра Rust через cgo |
| PHP | Функции, замыкания, плотные массивы, Map, Set и классы (`MuScalar.php`) |
| TypeScript | Проверка типов входных функций и объявления типов для открытых API |

Синтаксис и семантика поддерживаются в различной степени в зависимости от цели. [Целевая матрица] (https://github.com/mamekudz/microJS2XXL/blob/main/TARGETS.json) и [Руководства по конвертированию] (https://github.com/mamekudz/microJS2XXL/tree/main/docs/compiler) имеют отношение к делу. Прямой вывод Swift включает классы, замыкания, коллекции и ограниченный движок UTF-16-RegExp. Ограничения расширенных функций RegExp и приемка устройств Apple описаны в [Соглашении Swift-RegExp](https://github.com/mamekudz/microJS2XXL/blob/main/docs/compiler/swift-regexp-018.de-DE.md).

### PHP 8.4 CLI

Сохраните код в `generate.mjs` и выполните `node generate.mjs`. Команда `php example.php` выведет `12`.

```js
import { readFileSync, writeFileSync } from "node:fs";
import { CompileTypeScriptProject, PortableRuntimeSources } from "gulp-mu-js2xxl/compiler";

const files = {
    "prices.ts": `export function Minimum(): number { return 0; }
    export default class PriceList {
        constructor(public items: number[]) {}
        get total(): number {
            const prices = new Map<number, number>();
            prices.set(1, 5).set(2, 7);
            let sum = 0;
            for (const id of this.items) sum += prices.get(id) ?? 0;
            return sum;
        }
    }`,
    "source.ts": `import Base, * as catalog from "./prices";
    export async function ReadMinimum(path: string): Promise<number> {
        const prices = await import(path);
        return prices.Minimum();
    }
    export class Basket extends Base {
        #discount = 0;
        constructor(items: number[], rebate: number = 0) {
            super(items);
            this.rebate = rebate;
        }
        #clamp(min: number, value: number): number { return Math.max(min, value); }
        private set rebate(value: number) {
            const limits: [number] = [catalog.Minimum()];
            const clamp = this.#clamp.bind(this, ...limits);
            this.#discount = clamp(value);
        }
        private get rebate(): number { return this.#discount; }
        override get total(): number { return super.total - this.rebate; }
        async delayedTotal(): Promise<number> {
            await new Promise<void>(resolve => setTimeout(resolve, 1));
            return this.total;
        }
        async *[Symbol.asyncIterator]() { yield await this.delayedTotal(); }
    }
    export async function First(basket: Basket): Promise<number> {
        for await (const total of basket) return total;
        return 0;
    }`
};
const [php] = CompileTypeScriptProject("source.ts", files, { targets: ["php"] }).outputs;
const runtime = readFileSync(PortableRuntimeSources.php, "utf8");
const program = [runtime, ...php.methods.map(m => m.source),
    "$basket = new MuClass_Basket(new MuArray([1.0, 2.0]), MuPromise::await(mu_ReadMinimum('./prices')) - 2.0);",
    "echo MuPromise::await(mu_First($basket));"
];
writeFileSync("example.php", program.join("\n"), { flag: "wx" });
```

Корзина складывает 5 и 7 и возвращает 12. В главе 35 описаны среда PHP и вывод изображения в PNG.

#### Вёрстка и обновление кадров

Сохраните пример в view.php рядом с node_modules. Задайте в NODE_BIN и CHROME_BIN абсолютные пути к Node.js и Chromium. Команда php view.php создаст PNG с двумя столбцами. В PHP должна быть разрешена функция proc_open.

```php
<?php
$dir = __DIR__ . '/node_modules/gulp-mu-js2xxl/src/runtime/php';
require $dir . '/MuScalar.php';
MuEventTarget::useLiveChromium(
    getenv('NODE_BIN'), getenv('CHROME_BIN'), $dir . '/render.mjs'
);
try {
    MuEventTarget::viewport(320, 80);
    $doc = MuEventTarget::document();
    $row = $doc->createElement('section');
    $row->setAttribute('style',
        'display:grid;grid-template-columns:2fr 1fr;' .
        'background:#e8f4ff;padding:20px;font:24px sans-serif');
    foreach (['3 × 4 EUR', '12 EUR'] as $label) {
        $cell = $doc->createElement('span');
        $cell->put('textContent', $label);
        $row->appendChild($cell);
    }
    $doc->get('body')->appendChild($row);
    file_put_contents('total.png', $doc->renderPng());
} finally {
    MuEventTarget::useGd();
}
```

Chromium поддерживает Flexbox, Grid, многоязычную вёрстку и открытые или закрытые деревья Shadow DOM со слотами. useLiveChromium сохраняет браузер между кадрами. requestAnimationFrame планирует следующий вызов. renderPng ждёт данные изображения, поэтому частота кадров меняется. Для простых прямоугольников достаточно GD.

#### Сеть и файлы

Приложение разрешает сетевой доступ. configure работает локально. connect отправляет запросы синхронно. Для connectAsync нужен cURL с асинхронным DNS. Оба режима ограничивают GET и POST одним источником и не следуют перенаправлениям.

Загружайте CSS, изображения и шрифты WOFF по отдельности через loadResource. Для отправки файла приложение передаёт поток в MuUpload::fromStream и выбирает файл через selectFiles. Одного имени недостаточно для доступа к локальному файлу.

### От JavaScript к сайту на WASM

Сохраните оба примера по порядку в demo.mjs. Нужны Node.js 20 или новее, Rust редакции 2024 и целевая платформа wasm32-unknown-unknown. Используйте только проверенные исходники. Первая часть удваивает 3,5 и выводит 7.

```js
import { BuildWasm } from "gulp-mu-js2xxl/wasm";

const source = "function(/*#double*/x)/*#double*/{return 2*x;}";
const { bytes } = await BuildWasm({
  runtime: false, options: { rustCompatibility: false },
  methods: [{ name: "Twice", source }],
  requiredExports: ["mu_Twice"]
});
const { instance } = await WebAssembly.instantiate(bytes);
console.log(instance.exports.mu_Twice(3.5)); // 7
```

#### Готовый код Rust

BuildWasm преобразует методы и классы. Если сборка уже создаёт полный исходный код Rust, передайте его в CompileWasm. InspectWasm проверяет готовые байты. По умолчанию импорт запрещён. Ограничьте экспорт через allowedExports и проверьте сигнатуры вызовами функций.

#### Упаковка и загрузка файлов

```js
import { PackageSite } from "gulp-mu-js2xxl/site";

const html = `<!doctype html><body><script type="module">
const wasm = await fetch("./core.wasm");
const mod = await WebAssembly.instantiateStreaming(wasm);
document.body.append(String(mod.instance.exports.mu_Twice(3.5)));
</script>`;
await PackageSite({
  project: "demo", version: "1.0.0", outputDir: "demo-release",
  access: "public-anonymous", compression: "auto",
  chunkBytes: 1024 * 1024,
  files: [
    { name: "index.html", bytes: new TextEncoder().encode(html) },
    { name: "core.wasm", bytes }
  ]
});
```

Запустите node demo.mjs. Каталог demo-release должен быть новым. Откройте его стартовую страницу через localhost или HTTPS. Сервис-воркер передаст модуль, и браузер покажет 7.

Для больших файлов используйте path вместо bytes. В режиме auto упаковщик применяет gzip перед шифрованием, только если размер блока уменьшается. При запросе Range воркер проверяет лишь нужные блоки.

В режиме public-anonymous ключ общедоступен. Для контроля доступа выберите external и проверьте сеанс на сервере до передачи ключа в resolveKey. Разрешайте открытый формат только для отдельно проверенных файлов пользователя.

### Упаковка файлов и загрузчик браузера

Шифрование и преобразование файлов — это отдельные API. Записи `/package`, `/node` и `/browser` позволяют аутентифицированную упаковку и загрузку произвольных байтов, таких как модули и ресурсы WASM. Незашифрованные пользовательские файлы можно разрешить с помощью явного правила загрузчика. Шифрование не обеспечивает полную защиту от копирования кода или ресурсов, используемых в браузере.

Подробности можно найти в [Соглашении об упаковке API и формате файла] (https://github.com/mamekudz/microJS2XXL/blob/main/docs/compiler/encrypted-packages.de-DE.md).

### Из C# в JavaScript, PHP и WASM

Родственный проект [µXXL2JS](https://github.com/mamekudz/microXXL2JS) (gulp-mu-xxl2js) преобразует поддерживаемые функции C# в редактируемый TypeScript и JavaScript с аннотациями для µJS2XXL. Один расчёт можно использовать в браузере и на других языках. Аннотации различают int и uint, хотя в TypeScript оба имеют тип number.

Установите оба пакета в одном проекте. Для C# нужна среда выполнения .NET 8. Сохраните класс в Demo.cs, а скрипт в bridge.mjs.

```sh
npm install --save-dev gulp-mu-xxl2js@0.1.2
```

```csharp
public static class Demo {
    public static double Twice(double value) => value * 2.0;
}
```

В параметре language функция ConvertProject принимает csharp, cs и c#, а также javascript, js, typescript и ts без учёта регистра. Для передачи в памяти укажите в via значение javascript или typescript.

```js
import { readFileSync, writeFileSync } from "node:fs";
import { ConvertProject } from "gulp-mu-js2xxl";
import { PortableRuntimeSources } from "gulp-mu-js2xxl/compiler";

const { contract, outputs } = await ConvertProject({
  source: readFileSync("Demo.cs", "utf8"),
  sourceId: "Demo.cs", language: "C#",
  via: "typescript", targets: ["php", "wasm"]
});
writeFileSync("Demo.mjs", contract.javascript);
const runtime = readFileSync(PortableRuntimeSources.php, "utf8");
writeFileSync("Demo.php", [
  runtime, outputs[0].methods[0].source, "echo mu_Twice(3.5);"
].join("\n"));
const { Twice } = await import("./Demo.mjs");
console.log(Twice(3.5));
```

Выполните node bridge.mjs, затем php Demo.php с PHP 8.4. Обе команды выводят 7. Только пример импортирует созданный JavaScript. На этом шаге используйте доверенный код. Для цели wasm генерируется код Rust для последующей сборки.

Эти варианты также действуют для via (JS/TS) и соответствующих целей. Указывайте каждую цель только один раз, даже если у неё несколько имён, например cs и C#.

```text
JavaScript  js, mjs, cjs, ecmascript     TypeScript  ts, mts, cts
C#          cs, csharp, c-sharp          C++         cpp, cc, cxx, cplusplus
Rust        rs, rustlang                 WebAssembly wasm
Java        java, .java                  Kotlin      kt, kts
Swift       swiftlang, .swift            PHP         php8, .php
Python      py, py3, python3             Go          golang, .go
```

#### Прямая передача классов

Если результат µXXL2JS уже готов, CompileXXL2JS принимает поддерживаемый класс целиком вместе с конструктором, свойством и методом. Сохраните пример в counter.mjs.

```js
import { compileSource } from "gulp-mu-xxl2js";
import { CompileXXL2JS } from "gulp-mu-js2xxl/compiler";

const source = `public class Counter {
  public double Value { get; set; }
  public Counter(double value) { Value = value; }
  public double Add(double n) { Value += n; return Value; }
}`;
const input = compileSource(source, {
  language: "cs", targets: ["typescript"]
});
const { outputs } = await CompileXXL2JS(input, {
  source, sourceId: "Counter.cs", targets: ["php", "swift"]
});
console.log(outputs.map(o => o.classes[0].name).join(", "));
```

Команда node counter.mjs выводит Counter, Counter. Код PHP и Swift находится в classes[0].source соответствующего результата. Поддержка элементов класса зависит от цели.

Объект contract содержит каноническое имя исходного языка, нативные типы и символы. При передаче комментарии типов сверяются с объявлениями. Сохраняйте их при редактировании. По одному лишь number нельзя восстановить утраченный целочисленный тип.

ProjectDiagnostic сообщает code, stage и sourceId. Значение frontend в locationBasis означает позицию от входного анализатора, а declaration указывает на имя исходного объявления. Передайте source для поиска. Если совпадения нет, позиция может отсутствовать.

#### Проверка нескольких файлов перед преобразованием

Сохраните код в check.mjs. В объекте files каждому относительному пути соответствует исходный текст. Импорт ./math.js указывает на math.ts в том же каталоге. Используйте именованный импорт без псевдонимов и уникальные имена классов и функций.

```js
import { AnalyzeProject, ConvertProject } from "gulp-mu-js2xxl";

const files = {
  "main.ts": `import { twice } from "./math.js";
    export function score(n: number): number {
      return twice(n) + 1;
    }`,
  "math.ts": `export function twice(n: number): number {
      return n * 2;
    }`
};
const options = { files, language: "ts", targets: ["php", "swift"] };
const report = await AnalyzeProject(options);
if (report.compatible) {
  const { outputs } = await ConvertProject(options);
  for (const o of outputs) console.log(o.target, o.methods.length);
} else {
  console.log(JSON.stringify(report.targets, null, 2));
}
```

Команда node check.mjs выводит php 2 и swift 2. Для каждого языка генерируются функции score и twice. AnalyzeProject проверяет генераторы в памяти без компиляции и запуска целевых программ. При сбое report.targets показывает первую ошибку для каждого проблемного языка. Для ConvertProject все проверки должны пройти успешно.

Для C# µXXL2JS 0.1.2 обрабатывает файлы по отдельности. Для ссылок между файлами C# нужен адаптер projectFrontend с разрешением символов во всём проекте. Список идентификаторов языков доступен в FrontendLanguages из gulp-mu-js2xxl/languages. Значение expression в locationBasis указывает на точно сопоставленное выражение в исходном коде.

DescribeNativeType описывает типы вроде Dictionary<string, int?[]> и перечисления. Поддержка зависит от генератора. PHP (64 бита), Python, Kotlin и Go поддерживают простые выражения возврата int и uint со сложением, вычитанием, Math.imul, побитовыми операциями и сдвигами. Деление в этот профиль не входит.

### Управление загрузками и обновлениями

Эти параметры PackageSite ограничивают число одновременных запросов двумя и позволяют хранить в кеше до 8 МБ зашифрованных данных. При запуске core.wasm загружается заранее, если браузер не сообщает об экономии трафика.

```js
concurrency: 2, retries: 2, persistentBytes: 8 * 1024 * 1024,
preload: ["core.wasm"],
```

PreloadSite передаёт ход загрузки через onProgress. WatchSiteUpdates сообщает о смене версии, чтобы приложение успело сохранить состояние перед перезапуском. Передайте previous с проверенным хешем манифеста для повторного использования неизменённых блоков.

### Ошибки и состояние объектов в Swift

Прямая генерация Swift поддерживает try/catch/finally. Пример считывает число очков из вложенного объекта. Значение 0 сохраняется. Значение 5 подставляется только при отсутствии поля или значении null.

Сохраните код в файле score.mjs в пустом каталоге с установленным пакетом. Node.js создаст файлы Swift. Компилятор Swift соберёт исполняемый файл.

```js
import { copyFileSync, writeFileSync } from "node:fs";
import {
  ConvertMethodSource, SwiftRuntimeSource
} from "gulp-mu-js2xxl";

const source = `function() /*#int*/ {
  const /*#value*/ state = { player: {} };
  let /*#value*/ score = state.player?.score;
  score ??= 5;
  try {
    if (score < 0) throw new RangeError("score");
    return score;
  } catch ({ name }) {
    return name === "RangeError" ? -1 : -2;
  }
}`;
const swift = ConvertMethodSource("Score", source, {
  target: "swift"
});
copyFileSync(SwiftRuntimeSource, "MuScalar.swift");
writeFileSync("Score.swift", swift);
writeFileSync("main.swift", "print(try mu_ScoreThrowing())");
```

Выполните эти команды в терминале. Затем задайте для player значение { score: 0 } или { score: -3 } и повторите все три шага. Результаты — 0 и −1 соответственно.

```sh
node score.mjs
swiftc MuScalar.swift Score.swift main.swift -o score
./score
```

Программа выводит 5. Точка входа mu_ScoreThrowing передаёт неперехваченные ошибки в Swift как MuJSException. Свойство value содержит исходное значение. Вызов mu_Score при неперехваченной ошибке завершает процесс.

В репозитории npm run verify:swift-exceptions сравнивает результаты JavaScript и нативного Swift. Команда npm run verify:swift-xxl2js также проверяет интеграцию C# через TypeScript и JavaScript. Для устройств Apple нужны отдельные испытания.

### Документация и разработка

- [Руководство на русском (PDF)](https://github.com/mamekudz/microJS2XXL/blob/main/docs/microJS2XXL-ru.pdf)
- [Примечания к выпуску и сведения о миграции] (https://github.com/mamekudz/microJS2XXL/blob/main/RELEASE-NOTES.md)
- [Полная история версий](https://github.com/mamekudz/microJS2XXL/blob/main/RELEASES.json) · [Выпуски GitHub](https://github.com/mamekudz/microJS2XXL/releases)
- [Требования к инициализации проекта и компилятору](https://github.com/mamekudz/microJS2XXL/blob/main/dev/PROJECT-INIT.md)

В рабочей копии репозитория `npm run project:init` устанавливает зависимости npm и перезагружает указанные собственные наборы инструментов Swift/Rust/Go для Ubuntu 24.04 x86_64, в Windows также через WSL. `npm run project:doctor` проверяет этот статус. Дополнительные языковые цели требуют дополнительных компиляторов. Эти задачи являются частью разработки репозитория и не являются обязательными для установки для каждого пользователя npm.

Репозиторий содержит задачи Gulp для инициализации, примеры и документацию. `npm test` запускает тесты; `npm run verify:targets` сравнивает целевые объекты на родном языке после установки необходимых компиляторов. Пройденные тесты конвертера не заменяют полную приемку приложения или игры.

### Лицензия

MIT. Copyright © 2026 Мейнольф Амекудзи. См. [ЛИЦЕНЗИЯ](https://github.com/mamekudz/microJS2XXL/blob/main/LICENSE). Преобразование или упаковка сторонних программ и ресурсов не приводит к изменению их лицензий.

---

## 日本語

µJS2XXL は共通のアプリケーションロジックを 10 種類のターゲット向けに変換します。入力には注釈付き JavaScript または対応範囲内の TypeScript を使います。最初の例では既定の C# を使い、第 34 章では 9 種類のターゲットの生成と検証を説明します。この例はスカラー値を使います。

### インストール

前提条件はバージョン 20 の Node.js です。

```sh
npm install --save-dev --save-exact gulp-mu-js2xxl@1.9.0
```

以前のパッケージ `gulp-mu-js2cs` は、`gulp-mu-js2xxl` に名前が変更されました。移行中に、パッケージの依存関係とインポート パスを調整する必要があります。

### クイックスタート

```js
import { ConvertMethodSource } from "gulp-mu-js2xxl";

const source = "function(/*#double*/value)/*#double*/ { return value * 2; }";
const csharp = ConvertMethodSource("Scale", source);
console.log(csharp);
```

デフォルトの宛先は C# です。サポートされている別のターゲットは、`{ target: "cpp" }` などのオプション引数を介して選択できます。コンバーターはソース コードを提供します。ユーザー プロジェクトは、周囲のアプリケーション、必要な付随ランタイム、およびコンパイラーを提供します。

### 9 種類のターゲットで送料を計算する

ShippingCents は重量（グラム）、注文小計（セント）、速達の指定を受け取ります。5 kg 以下で小計が 7500 セント以上なら通常送料は無料です。速達は 600 セント加算されます。小計が 7500 セントの場合、速達送料は 5000 g で 600 セント、5001 g で 1890 セントです。−1 は配送不可を表します。

```js
import { ShippingCents } from
    "./node_modules/gulp-mu-js2xxl/examples/shipping/rates.mjs";
console.log(ShippingCents(5000, 7500, true)); // 600
console.log(ShippingCents(5001, 7500, true)); // 1890
```

パッケージのインストール後、プロジェクトのディレクトリで生成コマンドを実行します。ソースは build/shipping に出力されます。Python 版を実行し、出力の 11 行を同じディレクトリの expected.json と比較します。

```sh
node node_modules/gulp-mu-js2xxl/examples/shipping/generate.mjs
python build/shipping/python/main.py
```

必要なツールをすべてインストールしたら、検証スクリプトを実行します。Rust 経由の WebAssembly を含む全 9 種類をビルドして実行し、99 件の結果を JavaScript の実行結果と規定の料金に照らして確認します。

```sh
node node_modules/gulp-mu-js2xxl/examples/shipping/verify.mjs
```

[ソースと実行条件](https://github.com/mamekudz/microJS2XXL/tree/main/examples/shipping)

### TypeScript 入力とソースコードの直接生成

CompileSource は入力を検査してメソッドのコード片を返します。例を .mjs ファイルに保存して Node.js で実行すると、同じ関数が 3 言語で出力されます。アプリケーション側で PortableRuntimeSources のランタイムを追加してビルドします。

```js
import { CompileSource } from "gulp-mu-js2xxl/compiler";
const source = "export function Fee(x: number): number { return x + 600; }";
const result = CompileSource(source, {
    language: "typescript",
    targets: ["python", "kotlin", "go"]
});
for (const output of result.outputs) {
    console.log(output.target, output.methods[0].source);
}
```

Python、Kotlin、Go では、`CompileTypeScriptProject` が名前付きインポートを解決し、依存関係の順に `const` と `let` の初期化を一度だけ実行します。型だけのインポートでは実行しません。引数が一つのコールバックは数値、文字列、真偽値を受け取り、これらの型の値を返せます。Map には文字列、真偽値、オブジェクト参照も格納できます。

### より実践的な例

#### WebAssembly をコンパイルして実行します

generate-wasm.mjs として保存し、Node.js で実行します。このスカラー例には、ターゲット wasm32-unknown-unknown を備えた Rust コンパイラーが必要です。

```js
import { ConvertMethodSource } from "gulp-mu-js2xxl";
import { writeFile } from "node:fs/promises";
const source = "function(/*#double*/value)/*#double*/" +
    "{ return value * 2; }";
await writeFile("module.rs",
    ConvertMethodSource("Scale", source, { target: "wasm" }));
```

生成された Rust ファイルをコンパイルします。

```sh
rustc --edition=2024 --target wasm32-unknown-unknown --crate-type cdylib module.rs -O -o module.wasm
```

次に、同じディレクトリでこの Node.js モジュールを実行します。結果は6です。

```js
import { readFile } from "node:fs/promises";
const { instance } = await WebAssembly.instantiate(
    await readFile("module.wasm"), {});
console.log(instance.exports.mu_Scale(3)); // 6
```

#### バイトを暗号化して変更せずに復元する

このローカル パスは、切断されたパッケージ API を示しています。キーはこのプロセスに対してのみ存在します。キーの保管と承認されたオンライン共有は別のタスクです。共有秘密は、パブリック クライアントに永続的に属するわけではありません。

```js
import { GenerateKey, EncryptBytes, DecryptBytes }
    from "gulp-mu-js2xxl/package";
const key = GenerateKey();
const metadata = {
    keyId: "demo-key", packageId: "demo-data",
    release: "demo", contentType: "application/octet-stream"
};
try {
    const packed = await EncryptBytes(new Uint8Array([1, 2, 3]),
        { key, metadata });
    const result = await DecryptBytes(packed,
        { key, expected: metadata });
    console.log([...result.bytes].join(",")); // 1,2,3
} finally {
    key.fill(0);
}
```

#### 暗号化されていないユーザー レベルをロードする

ブラウザ アプリケーションでは、サンプル ファイルをユーザーが選択したファイルに置き換えます。プレーンテキストは明示的に許可されています。ゲームのレベルスキームも確認する必要があります。ここではゲームコードは実行されません。

```js
import { LoadBytes } from "gulp-mu-js2xxl/browser";
const file = new File(['{"name":"User room"}'], "room.json",
    { type: "application/json" });
const result = await LoadBytes(file, { policy: "allow-plaintext" });
console.log(result.authenticated); // false
console.log(JSON.parse(new TextDecoder().decode(result.bytes)).name);
// User room
```

### 出力先言語と連携

|ターゲット |利用可能な方法 |
| --- | --- |
| C# および C++20 |スカラー値と参照ランタイムの文書化された契約を含むソース コードの直接出力 |
| Rust および WebAssembly | Rust ソースコード; WASM ターゲットは、Rust | を使用して `.wasm` モジュールにコンパイルされます。
| Java/JVM | Java ソース コードと付随するランタイム |
| Swift | ソースコードの直接生成 / または Rust とのネイティブ連携 (C ABI) |
| Kotlin | ソースコードの直接生成 または生成した Java コード用の JVM アダプター |
| Python | ソースコードの直接生成 / または Rust とのネイティブ連携 (ctypes) |
| Go | ソースコードの直接生成 / または Rust とのネイティブ連携 (cgo) |
| PHP | 関数、クロージャ、密な配列、Map、Set、クラス (`MuScalar.php`) |
| TypeScript | 対応する入力関数の型検査と公開 API の型宣言 |

構文とセマンティクスは、ターゲットに応じてさまざまな程度でサポートされます。 [ターゲット マトリクス](https://github.com/mamekudz/microJS2XXL/blob/main/TARGETS.json)と[コンバータ ガイド](https://github.com/mamekudz/microJS2XXL/tree/main/docs/compiler)が該当します。直接の Swift 出力には、クラス、クロージャ、コレクション、および限定された UTF-16 ～ RegExp エンジンが含まれます。拡張された RegExp 機能の制限と Apple デバイスの受け入れについては、[Swift-RegExp 契約](https://github.com/mamekudz/microJS2XXL/blob/main/docs/compiler/swift-regexp-018.de-DE.md) に記載されています。

### PHP 8.4 CLI

`generate.mjs` として保存し、`node generate.mjs` を実行します。`php example.php` を実行すると `12` が表示されます。

```js
import { readFileSync, writeFileSync } from "node:fs";
import { CompileTypeScriptProject, PortableRuntimeSources } from "gulp-mu-js2xxl/compiler";

const files = {
    "prices.ts": `export function Minimum(): number { return 0; }
    export default class PriceList {
        constructor(public items: number[]) {}
        get total(): number {
            const prices = new Map<number, number>();
            prices.set(1, 5).set(2, 7);
            let sum = 0;
            for (const id of this.items) sum += prices.get(id) ?? 0;
            return sum;
        }
    }`,
    "source.ts": `import Base, * as catalog from "./prices";
    export async function ReadMinimum(path: string): Promise<number> {
        const prices = await import(path);
        return prices.Minimum();
    }
    export class Basket extends Base {
        #discount = 0;
        constructor(items: number[], rebate: number = 0) {
            super(items);
            this.rebate = rebate;
        }
        #clamp(min: number, value: number): number { return Math.max(min, value); }
        private set rebate(value: number) {
            const limits: [number] = [catalog.Minimum()];
            const clamp = this.#clamp.bind(this, ...limits);
            this.#discount = clamp(value);
        }
        private get rebate(): number { return this.#discount; }
        override get total(): number { return super.total - this.rebate; }
        async delayedTotal(): Promise<number> {
            await new Promise<void>(resolve => setTimeout(resolve, 1));
            return this.total;
        }
        async *[Symbol.asyncIterator]() { yield await this.delayedTotal(); }
    }
    export async function First(basket: Basket): Promise<number> {
        for await (const total of basket) return total;
        return 0;
    }`
};
const [php] = CompileTypeScriptProject("source.ts", files, { targets: ["php"] }).outputs;
const runtime = readFileSync(PortableRuntimeSources.php, "utf8");
const program = [runtime, ...php.methods.map(m => m.source),
    "$basket = new MuClass_Basket(new MuArray([1.0, 2.0]), MuPromise::await(mu_ReadMinimum('./prices')) - 2.0);",
    "echo MuPromise::await(mu_First($basket));"
];
writeFileSync("example.php", program.join("\n"), { flag: "wx" });
```

カートは 5 と 7 を加算して 12 を返します。第 35 章では PHP ランタイムと PNG への描画方法を説明します。

#### レイアウトと連続描画

node_modules と同じ階層に view.php を保存し、環境変数 NODE_BIN と CHROME_BIN に Node.js と Chromium の絶対パスを設定します。php view.php を実行すると 2 列の PNG が生成されます。PHP で proc_open を許可してください。

```php
<?php
$dir = __DIR__ . '/node_modules/gulp-mu-js2xxl/src/runtime/php';
require $dir . '/MuScalar.php';
MuEventTarget::useLiveChromium(
    getenv('NODE_BIN'), getenv('CHROME_BIN'), $dir . '/render.mjs'
);
try {
    MuEventTarget::viewport(320, 80);
    $doc = MuEventTarget::document();
    $row = $doc->createElement('section');
    $row->setAttribute('style',
        'display:grid;grid-template-columns:2fr 1fr;' .
        'background:#e8f4ff;padding:20px;font:24px sans-serif');
    foreach (['3 × 4 EUR', '12 EUR'] as $label) {
        $cell = $doc->createElement('span');
        $cell->put('textContent', $label);
        $row->appendChild($cell);
    }
    $doc->get('body')->appendChild($row);
    file_put_contents('total.png', $doc->renderPng());
} finally {
    MuEventTarget::useGd();
}
```

Chromium は Flexbox、Grid、多言語の組版、スロット付きの開いた Shadow DOM と閉じた Shadow DOM を処理します。useLiveChromium はフレーム間でブラウザーを維持します。requestAnimationFrame で次の呼び出しを予約します。renderPng は画像データを待つため、フレームレートは一定ではありません。単純な矩形には GD を使えます。

#### 通信とファイル

通信はアプリケーション側で許可します。configure はローカルで動作します。connect は同期送信を行い、connectAsync は非同期 DNS 対応の cURL を必要とします。どちらも GET と POST を単一のオリジンに制限し、リダイレクトを追跡しません。

CSS、画像、WOFF フォントは loadResource で個別に読み込みます。アップロード時にはホストが MuUpload::fromStream にストリームを渡し、selectFiles でファイルを選択します。ファイル名だけでローカルファイルが開くことはありません。

### JavaScript から WASM サイトを作る

2 つの例を順番に demo.mjs に保存します。Node.js 20 以降、Rust の 2024 エディション、ターゲット wasm32-unknown-unknown が必要です。信頼できるソースだけをビルドしてください。前半は 3.5 を 2 倍して 7 を表示します。

```js
import { BuildWasm } from "gulp-mu-js2xxl/wasm";

const source = "function(/*#double*/x)/*#double*/{return 2*x;}";
const { bytes } = await BuildWasm({
  runtime: false, options: { rustCompatibility: false },
  methods: [{ name: "Twice", source }],
  requiredExports: ["mu_Twice"]
});
const { instance } = await WebAssembly.instantiate(bytes);
console.log(instance.exports.mu_Twice(3.5)); // 7
```

#### 既存の Rust コードを使う

BuildWasm はメソッドとクラスを変換します。完全な Rust ソースを生成済みなら CompileWasm に渡します。InspectWasm は既存のバイト列を検査します。既定ではインポートは禁止です。allowedExports でエクスポートを制限し、実際に関数を呼び出してシグネチャを確認します。

#### ファイルのパッケージ化と読み込み

```js
import { PackageSite } from "gulp-mu-js2xxl/site";

const html = `<!doctype html><body><script type="module">
const wasm = await fetch("./core.wasm");
const mod = await WebAssembly.instantiateStreaming(wasm);
document.body.append(String(mod.instance.exports.mu_Twice(3.5)));
</script>`;
await PackageSite({
  project: "demo", version: "1.0.0", outputDir: "demo-release",
  access: "public-anonymous", compression: "auto",
  chunkBytes: 1024 * 1024,
  files: [
    { name: "index.html", bytes: new TextEncoder().encode(html) },
    { name: "core.wasm", bytes }
  ]
});
```

demo-release がまだ存在しない状態で node demo.mjs を実行します。生成したディレクトリを localhost または HTTPS で配信し、開始ページを開きます。サービスワーカーがモジュールを配信し、ブラウザーに 7 が表示されます。

大きなファイルには bytes の代わりに path を使います。auto では暗号化前にチャンクが小さくなる場合だけ gzip を適用します。Range リクエストでは必要なチャンクだけを検証します。

public-anonymous では鍵が公開されます。アクセス制御には external を使い、resolveKey に鍵を渡す前にサーバーでセッションを検証します。平文は別途検証したユーザーファイルだけに許可します。

### ファイルのパッケージ化とブラウザー ローダー

ファイルの暗号化と変換は別の API です。 `/package`、`/node`、および `/browser` エントリにより、認証されたパッケージ化と、WASM モジュールやアセットなどの任意のバイトのロードが可能になります。暗号化されていないユーザー ファイルは、明示的なローダー ルールを介して許可できます。暗号化は、ブラウザで使用されるコードやアセットに対する完全なコピー保護を提供しません。

詳細については、[API のパッケージングおよびファイル形式の契約](https://github.com/mamekudz/microJS2XXL/blob/main/docs/compiler/encrypted-packages.de-DE.md) を参照してください。

### C# から JavaScript、PHP、WASM へ

姉妹プロジェクト [µXXL2JS](https://github.com/mamekudz/microXXL2JS) (gulp-mu-xxl2js) は対応する C# 関数から編集用の TypeScript と µJS2XXL 用の注釈付き JavaScript を生成します。同じ計算をブラウザーや他の言語で再利用できます。TypeScript では共に number になる int と uint も注釈で区別できます。

両方のパッケージを同じプロジェクトにインストールします。C# には .NET 8 ランタイムが必要です。クラスを Demo.cs、スクリプトを bridge.mjs として保存します。

```sh
npm install --save-dev gulp-mu-xxl2js@0.1.2
```

```csharp
public static class Demo {
    public static double Twice(double value) => value * 2.0;
}
```

ConvertProject の language には csharp、cs、c# のほか、javascript、js、typescript、ts を指定できます。大文字と小文字は区別されません。メモリ上で受け渡す言語を via で javascript または typescript に指定します。

```js
import { readFileSync, writeFileSync } from "node:fs";
import { ConvertProject } from "gulp-mu-js2xxl";
import { PortableRuntimeSources } from "gulp-mu-js2xxl/compiler";

const { contract, outputs } = await ConvertProject({
  source: readFileSync("Demo.cs", "utf8"),
  sourceId: "Demo.cs", language: "C#",
  via: "typescript", targets: ["php", "wasm"]
});
writeFileSync("Demo.mjs", contract.javascript);
const runtime = readFileSync(PortableRuntimeSources.php, "utf8");
writeFileSync("Demo.php", [
  runtime, outputs[0].methods[0].source, "echo mu_Twice(3.5);"
].join("\n"));
const { Twice } = await import("./Demo.mjs");
console.log(Twice(3.5));
```

node bridge.mjs を実行し、次に PHP 8.4 で php Demo.php を実行します。どちらも 7 を出力します。生成した JavaScript を読み込むのはこの実行例だけです。信頼できるコードを使ってください。wasm を選ぶと、後でビルドする Rust ソースが生成されます。

次の別名は via（JS/TS）と対応する出力先でも使えます。cs と C# のように別名があっても、同じ出力先は一度だけ指定します。

```text
JavaScript  js, mjs, cjs, ecmascript     TypeScript  ts, mts, cts
C#          cs, csharp, c-sharp          C++         cpp, cc, cxx, cplusplus
Rust        rs, rustlang                 WebAssembly wasm
Java        java, .java                  Kotlin      kt, kts
Swift       swiftlang, .swift            PHP         php8, .php
Python      py, py3, python3             Go          golang, .go
```

#### クラスを直接渡す

µXXL2JS の結果がすでにある場合、CompileXXL2JS にコンストラクター、プロパティ、メソッドを含む対応クラス全体を渡せます。この例を counter.mjs として保存します。

```js
import { compileSource } from "gulp-mu-xxl2js";
import { CompileXXL2JS } from "gulp-mu-js2xxl/compiler";

const source = `public class Counter {
  public double Value { get; set; }
  public Counter(double value) { Value = value; }
  public double Add(double n) { Value += n; return Value; }
}`;
const input = compileSource(source, {
  language: "cs", targets: ["typescript"]
});
const { outputs } = await CompileXXL2JS(input, {
  source, sourceId: "Counter.cs", targets: ["php", "swift"]
});
console.log(outputs.map(o => o.classes[0].name).join(", "));
```

node counter.mjs は Counter, Counter を出力します。各出力の classes[0].source に PHP または Swift のコードが入ります。対応するクラス機能は出力先によって異なります。

contract には正規化した入力言語名、ネイティブ型、シンボルが含まれます。受け渡し時に型コメントと宣言を照合するため、編集時にもコメントを残してください。失われた整数型は number だけでは復元できません。

ProjectDiagnostic は code、stage、sourceId を返します。locationBasis が frontend なら入力解析時の位置、declaration なら元の宣言名の位置を示します。検索には source を渡します。一致しない場合は位置が省略されます。

#### 変換前に複数のファイルを確認する

コードを check.mjs に保存します。files では各相対パスにソーステキストを対応付けます。./math.js のインポート先は同じディレクトリの math.ts です。別名を使わずに名前付きインポートを行い、クラス名と関数名が重複しないようにします。

```js
import { AnalyzeProject, ConvertProject } from "gulp-mu-js2xxl";

const files = {
  "main.ts": `import { twice } from "./math.js";
    export function score(n: number): number {
      return twice(n) + 1;
    }`,
  "math.ts": `export function twice(n: number): number {
      return n * 2;
    }`
};
const options = { files, language: "ts", targets: ["php", "swift"] };
const report = await AnalyzeProject(options);
if (report.compatible) {
  const { outputs } = await ConvertProject(options);
  for (const o of outputs) console.log(o.target, o.methods.length);
} else {
  console.log(JSON.stringify(report.targets, null, 2));
}
```

node check.mjs を実行すると php 2 と swift 2 が表示されます。両方の出力に score と twice が含まれます。AnalyzeProject は出力プログラムをコンパイルも実行もせず、メモリ上でジェネレーターを検査します。失敗した場合、report.targets に対象ごとの最初の診断が表示されます。ConvertProject ではすべての対象が検査に合格する必要があります。

µXXL2JS 0.1.2 は C# ファイルを個別に処理します。ファイル間の参照には、プロジェクト全体でシンボルを解決する projectFrontend アダプターが必要です。言語 ID は gulp-mu-js2xxl/languages の FrontendLanguages で確認できます。locationBasis が expression の場合、診断は元のソースで正確に対応する式を指します。

DescribeNativeType は Dictionary<string, int?[]> や列挙型などの型を記述します。対応状況はジェネレーターによって異なります。PHP（64 ビット）、Python、Kotlin、Go では、加算、減算、Math.imul、ビット演算、シフトを使う単純な int と uint の戻り式に対応しています。除算は対象外です。

### ダウンロードと更新の制御

この PackageSite の設定では同時リクエスト数を 2 に制限し、暗号化したデータを最大 8 MB キャッシュします。ブラウザーがデータ節約モードを通知しない限り、起動時に core.wasm を先読みします。

```js
concurrency: 2, retries: 2, persistentBytes: 8 * 1024 * 1024,
preload: ["core.wasm"],
```

PreloadSite は onProgress で進捗を通知します。WatchSiteUpdates がバージョン変更を知らせるため、再起動前に状態を保存できます。previous に検証済みのマニフェストのハッシュを渡すと未変更のチャンクを再利用できます。

### Swift の例外処理とオブジェクトの状態

Swift の直接出力は try/catch/finally に対応します。次の例では入れ子のオブジェクトから得点を読み取ります。0 はそのまま残し、値がない場合または null の場合だけ 5 を使います。

パッケージをインストールした空のディレクトリに次のコードを score.mjs として保存します。Node.js が Swift ファイルを書き出し、Swift コンパイラが実行ファイルを生成します。

```js
import { copyFileSync, writeFileSync } from "node:fs";
import {
  ConvertMethodSource, SwiftRuntimeSource
} from "gulp-mu-js2xxl";

const source = `function() /*#int*/ {
  const /*#value*/ state = { player: {} };
  let /*#value*/ score = state.player?.score;
  score ??= 5;
  try {
    if (score < 0) throw new RangeError("score");
    return score;
  } catch ({ name }) {
    return name === "RangeError" ? -1 : -2;
  }
}`;
const swift = ConvertMethodSource("Score", source, {
  target: "swift"
});
copyFileSync(SwiftRuntimeSource, "MuScalar.swift");
writeFileSync("Score.swift", swift);
writeFileSync("main.swift", "print(try mu_ScoreThrowing())");
```

ターミナルで次のコマンドを実行します。次に player を { score: 0 } または { score: -3 } に変更し、3 つの手順を繰り返します。結果はそれぞれ 0 と −1 です。

```sh
node score.mjs
swiftc MuScalar.swift Score.swift main.swift -o score
./score
```

実行結果は 5 です。mu_ScoreThrowing は捕捉されなかった例外を MuJSException として Swift に渡します。value プロパティに元の値が入ります。mu_Score では未捕捉の例外でプロセスが終了します。

リポジトリで npm run verify:swift-exceptions を実行すると JavaScript とネイティブ Swift の結果を比較できます。npm run verify:swift-xxl2js では TypeScript と JavaScript を経由した C# 連携も検証します。Apple 実機の検証は別途必要です。

### ドキュメントと開発

- [日本語マニュアル (PDF)](https://github.com/mamekudz/microJS2XXL/blob/main/docs/microJS2XXL-ja.pdf)
- [リリースノートと移行の詳細](https://github.com/mamekudz/microJS2XXL/blob/main/RELEASE-NOTES.md)
- [完全なバージョン履歴](https://github.com/mamekudz/microJS2XXL/blob/main/RELEASES.json) · [GitHub リリース](https://github.com/mamekudz/microJS2XXL/releases)
- [プロジェクトの初期化とコンパイラの要件](https://github.com/mamekudz/microJS2XXL/blob/main/dev/PROJECT-INIT.md)

リポジトリの作業コピーで、`npm run project:init` は npm 依存関係をインストールし、Ubuntu 24.04 x86_64 用の指定されたネイティブ Swift/Rust/Go ツールチェーンを Windows 上でも WSL 経由で再ロードします。 `npm run project:doctor` はこのステータスをチェックします。追加の言語ターゲットには追加のコンパイラが必要です。これらのタスクはリポジトリ開発の一部であり、すべての npm ユーザーにとってインストール要件ではありません。

リポジトリには、初期化用の Gulp タスク、サンプル、ドキュメントが含まれています。 `npm test` はテストを実行します。 `npm run verify:targets` は、必要なコンパイラーがインストールされると、ネイティブ言語ターゲットを比較します。コンバータ テストに合格したことは、アプリケーションやゲームの完全な承認に代わるものではありません。

### ライセンス

MIT。著作権 © 2026 Meinolf Amekudzi. [ライセンス](https://github.com/mamekudz/microJS2XXL/blob/main/LICENSE)を参照してください。サードパーティのプログラムやアセットを変換またはパッケージ化しても、ライセンスは変更されません。

---

## 한국어

µJS2XXL은 공통 애플리케이션 로직을 열 가지 대상의 소스 코드로 변환합니다. 주석이 있는 JavaScript 또는 지원 범위 내의 TypeScript를 입력합니다. 첫 예제에서는 기본 대상인 C#을 사용합니다. 34장에서는 아홉 가지 결과물을 생성하고 검증하는 방법을 설명합니다.

### 설치

전제 조건은 버전 20부터 Node.js입니다.

```sh
npm install --save-dev --save-exact gulp-mu-js2xxl@1.9.0
```

이전 패키지 `gulp-mu-js2cs`는 `gulp-mu-js2xxl`로 이름이 변경되었습니다. 마이그레이션 중에 패키지 종속성과 가져오기 경로를 조정해야 합니다.

### 빠른 시작

```js
import { ConvertMethodSource } from "gulp-mu-js2xxl";

const source = "function(/*#double*/value)/*#double*/ { return value * 2; }";
const csharp = ConvertMethodSource("Scale", source);
console.log(csharp);
```

기본 대상은 C#입니다. `{ target: "cpp" }`와 같은 옵션 인수를 통해 지원되는 다른 대상을 선택할 수 있습니다. 변환기는 소스 코드를 제공합니다. 사용자 프로젝트는 주변 애플리케이션, 필수 동반 런타임 및 컴파일러를 제공합니다.

### 아홉 가지 대상에서 배송비 계산하기

ShippingCents는 무게(g), 주문 소계(센트), 특급 배송 여부를 받습니다. 무게가 5 kg 이하이고 주문액이 7500센트 이상이면 일반 배송은 무료입니다. 특급 배송은 600센트를 추가합니다. 주문액이 7500센트라면 특급 배송비는 5000 g에서 600센트이고 5001 g에서 1890센트입니다. −1은 배송할 수 없다는 뜻입니다.

```js
import { ShippingCents } from
    "./node_modules/gulp-mu-js2xxl/examples/shipping/rates.mjs";
console.log(ShippingCents(5000, 7500, true)); // 600
console.log(ShippingCents(5001, 7500, true)); // 1890
```

패키지를 설치한 뒤 프로젝트 디렉터리에서 생성기를 실행합니다. 소스 파일은 build/shipping에 저장됩니다. Python 예제를 실행하고 출력된 11줄을 같은 디렉터리의 expected.json과 비교합니다.

```sh
node node_modules/gulp-mu-js2xxl/examples/shipping/generate.mjs
python build/shipping/python/main.py
```

도구를 모두 설치한 뒤 검증 스크립트를 실행합니다. Rust를 거쳐 생성한 WebAssembly를 포함해 아홉 가지 결과물을 빌드하고 실행합니다. 99개 결과를 JavaScript의 계산 결과 및 예상 요금과 비교합니다.

```sh
node node_modules/gulp-mu-js2xxl/examples/shipping/verify.mjs
```

[소스 파일 및 요구 사항](https://github.com/mamekudz/microJS2XXL/tree/main/examples/shipping)

### TypeScript 입력과 소스 코드 직접 생성

CompileSource는 입력을 검사하고 메서드 코드 조각을 반환합니다. 예제를 .mjs 파일로 저장하고 Node.js로 실행하면 같은 함수가 세 가지 언어로 출력됩니다. 애플리케이션에서 PortableRuntimeSources의 런타임을 추가하고 빌드합니다.

```js
import { CompileSource } from "gulp-mu-js2xxl/compiler";
const source = "export function Fee(x: number): number { return x + 600; }";
const result = CompileSource(source, {
    language: "typescript",
    targets: ["python", "kotlin", "go"]
});
for (const output of result.outputs) {
    console.log(output.target, output.methods[0].source);
}
```

Python, Kotlin, Go에서 `CompileTypeScriptProject`는 이름 있는 가져오기를 연결하고 의존성 순서에 따라 `const`와 `let` 초기화 코드를 한 번씩 실행합니다. 타입만 가져오면 코드가 실행되지 않습니다. 인수가 하나인 콜백은 숫자, 문자열, 불리언을 받고 반환할 수 있습니다. Map에는 문자열, 불리언, 객체 참조도 저장할 수 있습니다.

### 더 실제적인 예

#### WebAssembly 컴파일 및 실행

generate-wasm.mjs로 저장하고 Node.js로 실행합니다. 이 스칼라 예제에는 대상 wasm32-unknown-unknown가 있는 Rust 컴파일러가 필요합니다.

```js
import { ConvertMethodSource } from "gulp-mu-js2xxl";
import { writeFile } from "node:fs/promises";
const source = "function(/*#double*/value)/*#double*/" +
    "{ return value * 2; }";
await writeFile("module.rs",
    ConvertMethodSource("Scale", source, { target: "wasm" }));
```

생성된 Rust 파일을 컴파일합니다.

```sh
rustc --edition=2024 --target wasm32-unknown-unknown --crate-type cdylib module.rs -O -o module.wasm
```

그런 다음 동일한 디렉토리에서 이 Node.js 모듈을 실행하십시오. 결과는 6입니다.

```js
import { readFile } from "node:fs/promises";
const { instance } = await WebAssembly.instantiate(
    await readFile("module.wasm"), {});
console.log(instance.exports.mu_Scale(3)); // 6
```

#### 바이트를 암호화하고 변경되지 않은 상태로 복구

이 로컬 패스는 연결이 끊어진 패키징 API를 보여줍니다. 키는 이 프로세스에만 존재합니다. 키 저장과 승인된 온라인 공유는 별도의 작업입니다. 공유 비밀은 공개 클라이언트에 영구적으로 속하지 않습니다.

```js
import { GenerateKey, EncryptBytes, DecryptBytes }
    from "gulp-mu-js2xxl/package";
const key = GenerateKey();
const metadata = {
    keyId: "demo-key", packageId: "demo-data",
    release: "demo", contentType: "application/octet-stream"
};
try {
    const packed = await EncryptBytes(new Uint8Array([1, 2, 3]),
        { key, metadata });
    const result = await DecryptBytes(packed,
        { key, expected: metadata });
    console.log([...result.bytes].join(",")); // 1,2,3
} finally {
    key.fill(0);
}
```

#### 암호화되지 않은 사용자 레벨 로드

브라우저 애플리케이션에서 예제 파일을 사용자가 선택한 파일로 바꿉니다. 일반 텍스트는 명시적으로 허용됩니다. 게임의 레벨 체계도 확인해야 합니다. 여기서는 게임 코드가 실행되지 않습니다.

```js
import { LoadBytes } from "gulp-mu-js2xxl/browser";
const file = new File(['{"name":"User room"}'], "room.json",
    { type: "application/json" });
const result = await LoadBytes(file, { policy: "allow-plaintext" });
console.log(result.authenticated); // false
console.log(JSON.parse(new TextDecoder().decode(result.bytes)).name);
// User room
```

### 대상 언어 및 연동

| 대상 | 사용 가능한 방법 |
| --- | --- |
| C# 및 C++20 | 스칼라 값 및 참조 런타임에 대한 문서화된 계약이 포함된 직접 소스 코드 출력 |
| Rust 및 WebAssembly | Rust 소스 코드; 그런 다음 WASM 대상은 Rust |를 사용하여 `.wasm` 모듈로 컴파일됩니다.
| Java/JVM | Java 소스 코드 및 관련 런타임 |
| Swift | 소스 코드 직접 생성 / 또는 Rust 네이티브 연동 (C ABI) |
| Kotlin | 소스 코드 직접 생성 또는 생성된 Java 코드용 JVM 어댑터 |
| Python | 소스 코드 직접 생성 / 또는 Rust 네이티브 연동 (ctypes) |
| Go | 소스 코드 직접 생성 / 또는 Rust 네이티브 연동 (cgo) |
| PHP | 함수, 클로저, 빈 슬롯이 없는 배열, Map, Set, 클래스 (`MuScalar.php`) |
| TypeScript | 지원되는 입력 함수의 타입 검사 및 공개 API 타입 선언 |

구문과 의미는 대상에 따라 다양한 수준으로 지원됩니다. [대상 매트릭스](https://github.com/mamekudz/microJS2XXL/blob/main/TARGETS.json) 및 [변환기 가이드](https://github.com/mamekudz/microJS2XXL/tree/main/docs/compiler)가 관련됩니다. 직접 Swift 출력에는 클래스, 클로저, 컬렉션 및 제한된 UTF-16-RegExp 엔진이 포함됩니다. 확장된 RegExp 기능 및 Apple 장치 승인의 제한은 [Swift-RegExp 계약](https://github.com/mamekudz/microJS2XXL/blob/main/docs/compiler/swift-regexp-018.de-DE.md)에 설명되어 있습니다.

### PHP 8.4 CLI

`generate.mjs`로 저장한 다음 `node generate.mjs`를 실행합니다. `php example.php`를 실행하면 `12`가 출력됩니다.

```js
import { readFileSync, writeFileSync } from "node:fs";
import { CompileTypeScriptProject, PortableRuntimeSources } from "gulp-mu-js2xxl/compiler";

const files = {
    "prices.ts": `export function Minimum(): number { return 0; }
    export default class PriceList {
        constructor(public items: number[]) {}
        get total(): number {
            const prices = new Map<number, number>();
            prices.set(1, 5).set(2, 7);
            let sum = 0;
            for (const id of this.items) sum += prices.get(id) ?? 0;
            return sum;
        }
    }`,
    "source.ts": `import Base, * as catalog from "./prices";
    export async function ReadMinimum(path: string): Promise<number> {
        const prices = await import(path);
        return prices.Minimum();
    }
    export class Basket extends Base {
        #discount = 0;
        constructor(items: number[], rebate: number = 0) {
            super(items);
            this.rebate = rebate;
        }
        #clamp(min: number, value: number): number { return Math.max(min, value); }
        private set rebate(value: number) {
            const limits: [number] = [catalog.Minimum()];
            const clamp = this.#clamp.bind(this, ...limits);
            this.#discount = clamp(value);
        }
        private get rebate(): number { return this.#discount; }
        override get total(): number { return super.total - this.rebate; }
        async delayedTotal(): Promise<number> {
            await new Promise<void>(resolve => setTimeout(resolve, 1));
            return this.total;
        }
        async *[Symbol.asyncIterator]() { yield await this.delayedTotal(); }
    }
    export async function First(basket: Basket): Promise<number> {
        for await (const total of basket) return total;
        return 0;
    }`
};
const [php] = CompileTypeScriptProject("source.ts", files, { targets: ["php"] }).outputs;
const runtime = readFileSync(PortableRuntimeSources.php, "utf8");
const program = [runtime, ...php.methods.map(m => m.source),
    "$basket = new MuClass_Basket(new MuArray([1.0, 2.0]), MuPromise::await(mu_ReadMinimum('./prices')) - 2.0);",
    "echo MuPromise::await(mu_First($basket));"
];
writeFileSync("example.php", program.join("\n"), { flag: "wx" });
```

장바구니에서 5와 7을 더해 12를 반환합니다. 35장에서는 PHP 런타임과 PNG로 렌더링하는 방법을 설명합니다.

#### 레이아웃과 연속 렌더링

node_modules와 같은 위치에 view.php를 저장하고 NODE_BIN과 CHROME_BIN에 Node.js와 Chromium의 절대 경로를 지정하세요. php view.php를 실행하면 두 열로 구성된 PNG가 생성됩니다. PHP에서 proc_open을 허용해야 합니다.

```php
<?php
$dir = __DIR__ . '/node_modules/gulp-mu-js2xxl/src/runtime/php';
require $dir . '/MuScalar.php';
MuEventTarget::useLiveChromium(
    getenv('NODE_BIN'), getenv('CHROME_BIN'), $dir . '/render.mjs'
);
try {
    MuEventTarget::viewport(320, 80);
    $doc = MuEventTarget::document();
    $row = $doc->createElement('section');
    $row->setAttribute('style',
        'display:grid;grid-template-columns:2fr 1fr;' .
        'background:#e8f4ff;padding:20px;font:24px sans-serif');
    foreach (['3 × 4 EUR', '12 EUR'] as $label) {
        $cell = $doc->createElement('span');
        $cell->put('textContent', $label);
        $row->appendChild($cell);
    }
    $doc->get('body')->appendChild($row);
    file_put_contents('total.png', $doc->renderPng());
} finally {
    MuEventTarget::useGd();
}
```

Chromium은 Flexbox, Grid, 다국어 조판과 슬롯을 포함한 개방형 및 폐쇄형 Shadow DOM을 처리합니다. useLiveChromium은 프레임 사이에 브라우저를 유지합니다. requestAnimationFrame은 다음 호출을 예약합니다. renderPng는 이미지 데이터를 기다리므로 프레임 속도가 달라집니다. 단순한 사각형에는 GD로 충분합니다.

#### 네트워크와 파일

애플리케이션이 네트워크 접근을 허용합니다. configure는 로컬에서 동작합니다. connect는 동기식으로 전송하며 connectAsync에는 비동기 DNS를 지원하는 cURL이 필요합니다. 두 방식 모두 GET과 POST를 하나의 출처로 제한하며 리디렉션을 따르지 않습니다.

CSS, 이미지, WOFF 글꼴은 loadResource로 각각 불러오세요. 업로드할 때 호스트는 MuUpload::fromStream에 스트림을 전달하고 selectFiles로 파일을 선택합니다. 이름만으로는 로컬 파일을 열 수 없습니다.

### JavaScript로 WASM 웹사이트 만들기

두 예제를 순서대로 demo.mjs에 저장합니다. Node.js 20 이상, Rust 2024 에디션과 wasm32-unknown-unknown 대상이 필요합니다. 신뢰할 수 있는 소스만 빌드하세요. 첫 부분은 3.5를 두 배로 계산해 7을 출력합니다.

```js
import { BuildWasm } from "gulp-mu-js2xxl/wasm";

const source = "function(/*#double*/x)/*#double*/{return 2*x;}";
const { bytes } = await BuildWasm({
  runtime: false, options: { rustCompatibility: false },
  methods: [{ name: "Twice", source }],
  requiredExports: ["mu_Twice"]
});
const { instance } = await WebAssembly.instantiate(bytes);
console.log(instance.exports.mu_Twice(3.5)); // 7
```

#### 기존 Rust 코드 사용

BuildWasm은 메서드와 클래스를 변환합니다. 완전한 Rust 소스를 이미 생성했다면 CompileWasm에 전달합니다. InspectWasm은 기존 바이트를 검사합니다. 기본적으로 가져오기는 허용되지 않습니다. allowedExports로 내보내기를 제한하고 함수를 직접 호출하여 시그니처를 확인합니다.

#### 파일 패키징 및 로드

```js
import { PackageSite } from "gulp-mu-js2xxl/site";

const html = `<!doctype html><body><script type="module">
const wasm = await fetch("./core.wasm");
const mod = await WebAssembly.instantiateStreaming(wasm);
document.body.append(String(mod.instance.exports.mu_Twice(3.5)));
</script>`;
await PackageSite({
  project: "demo", version: "1.0.0", outputDir: "demo-release",
  access: "public-anonymous", compression: "auto",
  chunkBytes: 1024 * 1024,
  files: [
    { name: "index.html", bytes: new TextEncoder().encode(html) },
    { name: "core.wasm", bytes }
  ]
});
```

demo-release 폴더가 없는 상태에서 node demo.mjs를 실행합니다. 생성된 폴더를 localhost 또는 HTTPS로 제공하고 시작 페이지를 엽니다. 서비스 워커가 모듈을 전달하면 브라우저에 7이 표시됩니다.

큰 파일에는 bytes 대신 path를 사용합니다. auto 설정에서는 각 청크의 크기가 줄어들 때만 암호화 전에 gzip을 적용합니다. Range 요청 시 필요한 청크만 검증합니다.

public-anonymous에서는 키가 공개됩니다. 접근을 제어하려면 external을 사용하고 resolveKey에 키를 전달하기 전에 서버에서 세션을 검증합니다. 별도로 검증한 사용자 파일에만 평문을 허용합니다.

### 파일 패키징 및 브라우저 로더

파일 암호화 및 변환은 별도의 API입니다. `/package`, `/node` 및 `/browser` 항목을 사용하면 인증된 패키징과 WASM 모듈 및 자산과 같은 임의 바이트의 로드가 가능합니다. 암호화되지 않은 사용자 파일은 명시적 로더 규칙을 통해 허용될 수 있습니다. 암호화는 브라우저에서 사용되는 코드나 자산에 대한 완전한 복사 방지 기능을 제공하지 않습니다.

자세한 내용은 [패키징 API 및 파일 형식 계약](https://github.com/mamekudz/microJS2XXL/blob/main/docs/compiler/encrypted-packages.de-DE.md)에서 확인할 수 있습니다.

### C#에서 JavaScript, PHP, WASM으로

자매 프로젝트 [µXXL2JS](https://github.com/mamekudz/microXXL2JS) (gulp-mu-xxl2js)는 지원되는 C# 함수에서 편집용 TypeScript와 µJS2XXL용 주석이 있는 JavaScript를 생성합니다. 같은 계산을 브라우저와 다른 언어에서 재사용할 수 있습니다. TypeScript에서는 모두 number로 표시되는 int와 uint도 주석으로 구분합니다.

두 패키지를 같은 프로젝트에 설치합니다. C#에는 .NET 8 런타임이 필요합니다. 클래스는 Demo.cs로, 스크립트는 bridge.mjs로 저장합니다.

```sh
npm install --save-dev gulp-mu-xxl2js@0.1.2
```

```csharp
public static class Demo {
    public static double Twice(double value) => value * 2.0;
}
```

ConvertProject의 language는 csharp, cs, c#과 javascript, js, typescript, ts를 허용하며 대소문자를 구분하지 않습니다. 메모리에서 전달할 언어는 via에 javascript 또는 typescript로 지정합니다.

```js
import { readFileSync, writeFileSync } from "node:fs";
import { ConvertProject } from "gulp-mu-js2xxl";
import { PortableRuntimeSources } from "gulp-mu-js2xxl/compiler";

const { contract, outputs } = await ConvertProject({
  source: readFileSync("Demo.cs", "utf8"),
  sourceId: "Demo.cs", language: "C#",
  via: "typescript", targets: ["php", "wasm"]
});
writeFileSync("Demo.mjs", contract.javascript);
const runtime = readFileSync(PortableRuntimeSources.php, "utf8");
writeFileSync("Demo.php", [
  runtime, outputs[0].methods[0].source, "echo mu_Twice(3.5);"
].join("\n"));
const { Twice } = await import("./Demo.mjs");
console.log(Twice(3.5));
```

node bridge.mjs를 실행하고 PHP 8.4에서 php Demo.php를 실행합니다. 둘 다 7을 출력합니다. 생성된 JavaScript는 예제에서만 가져오므로 이 단계에서는 신뢰할 수 있는 코드를 사용하세요. wasm 대상은 나중에 빌드할 Rust 소스를 생성합니다.

아래 별칭은 via(JS/TS) 및 해당 출력 대상에도 사용할 수 있습니다. cs와 C#처럼 이름이 달라도 같은 대상은 한 번만 지정하세요.

```text
JavaScript  js, mjs, cjs, ecmascript     TypeScript  ts, mts, cts
C#          cs, csharp, c-sharp          C++         cpp, cc, cxx, cplusplus
Rust        rs, rustlang                 WebAssembly wasm
Java        java, .java                  Kotlin      kt, kts
Swift       swiftlang, .swift            PHP         php8, .php
Python      py, py3, python3             Go          golang, .go
```

#### 클래스 직접 전달

µXXL2JS 결과가 이미 있다면 생성자, 속성, 메서드를 포함한 지원 클래스 전체를 CompileXXL2JS에 전달할 수 있습니다. 예제를 counter.mjs로 저장합니다.

```js
import { compileSource } from "gulp-mu-xxl2js";
import { CompileXXL2JS } from "gulp-mu-js2xxl/compiler";

const source = `public class Counter {
  public double Value { get; set; }
  public Counter(double value) { Value = value; }
  public double Add(double n) { Value += n; return Value; }
}`;
const input = compileSource(source, {
  language: "cs", targets: ["typescript"]
});
const { outputs } = await CompileXXL2JS(input, {
  source, sourceId: "Counter.cs", targets: ["php", "swift"]
});
console.log(outputs.map(o => o.classes[0].name).join(", "));
```

node counter.mjs는 Counter, Counter를 출력합니다. 각 결과의 classes[0].source에 PHP 또는 Swift 코드가 들어 있습니다. 지원되는 클래스 기능은 대상에 따라 다릅니다.

contract에는 표준 입력 언어 이름, 네이티브 타입과 기호가 포함됩니다. 전달할 때 타입 주석과 선언을 대조하므로 편집 시 주석을 보존하세요. number만으로는 사라진 정수 타입을 복원할 수 없습니다.

ProjectDiagnostic은 code, stage, sourceId를 제공합니다. locationBasis가 frontend이면 입력 분석기가 보고한 위치이며 declaration이면 원래 선언 이름의 위치입니다. 검색하려면 source를 전달하세요. 일치하는 선언이 없으면 위치가 생략될 수 있습니다.

#### 변환 전에 여러 파일 검사하기

코드를 check.mjs로 저장합니다. files에서 각 상대 경로에 소스 텍스트를 연결합니다. ./math.js를 가져오면 같은 디렉터리의 math.ts를 찾습니다. 별칭 없이 이름으로 가져오고 클래스와 함수 이름이 중복되지 않도록 합니다.

```js
import { AnalyzeProject, ConvertProject } from "gulp-mu-js2xxl";

const files = {
  "main.ts": `import { twice } from "./math.js";
    export function score(n: number): number {
      return twice(n) + 1;
    }`,
  "math.ts": `export function twice(n: number): number {
      return n * 2;
    }`
};
const options = { files, language: "ts", targets: ["php", "swift"] };
const report = await AnalyzeProject(options);
if (report.compatible) {
  const { outputs } = await ConvertProject(options);
  for (const o of outputs) console.log(o.target, o.methods.length);
} else {
  console.log(JSON.stringify(report.targets, null, 2));
}
```

node check.mjs를 실행하면 php 2와 swift 2가 출력됩니다. 두 대상 모두 score와 twice를 받습니다. AnalyzeProject는 대상 프로그램을 컴파일하거나 실행하지 않고 메모리에서 생성기를 검사합니다. 실패하면 report.targets에 해당 대상별로 첫 번째 진단이 표시됩니다. ConvertProject를 사용하려면 모든 대상이 검사를 통과해야 합니다.

µXXL2JS 0.1.2는 C# 파일을 개별적으로 처리합니다. C# 파일 간 참조에는 프로젝트 전체에서 기호를 확인하는 projectFrontend 어댑터가 필요합니다. 언어 식별자는 gulp-mu-js2xxl/languages의 FrontendLanguages에서 확인할 수 있습니다. locationBasis가 expression이면 진단이 원본에서 정확히 대응하는 식을 가리킵니다.

DescribeNativeType은 Dictionary<string, int?[]> 등의 형식과 열거형을 설명합니다. 지원 범위는 생성기에 따라 다릅니다. PHP(64비트), Python, Kotlin, Go에서는 덧셈, 뺄셈, Math.imul, 비트 연산 및 시프트를 사용하는 간단한 int 및 uint 반환식을 지원합니다. 나눗셈은 이 범위에 포함되지 않습니다.

### 다운로드와 업데이트 제어

이 PackageSite 설정은 동시 요청을 두 개로 제한하고 암호화된 데이터를 최대 8 MB까지 캐시합니다. 브라우저가 데이터 절약 모드를 알리지 않으면 시작할 때 core.wasm을 미리 로드합니다.

```js
concurrency: 2, retries: 2, persistentBytes: 8 * 1024 * 1024,
preload: ["core.wasm"],
```

PreloadSite는 onProgress로 진행 상황을 알립니다. WatchSiteUpdates가 버전 변경을 알리면 재시작 전에 상태를 저장할 수 있습니다. previous에 검증된 매니페스트 해시를 전달하면 변경되지 않은 청크를 재사용할 수 있습니다.

### Swift의 오류 처리와 객체 상태

Swift 직접 출력은 try/catch/finally를 지원합니다. 예제는 중첩된 객체에서 점수를 읽습니다. 0은 그대로 유지하며 점수가 없거나 null인 경우에만 5를 사용합니다.

패키지를 설치한 빈 디렉터리에 다음 코드를 score.mjs로 저장하세요. Node.js가 Swift 파일을 작성하고 Swift 컴파일러가 실행 파일을 생성합니다.

```js
import { copyFileSync, writeFileSync } from "node:fs";
import {
  ConvertMethodSource, SwiftRuntimeSource
} from "gulp-mu-js2xxl";

const source = `function() /*#int*/ {
  const /*#value*/ state = { player: {} };
  let /*#value*/ score = state.player?.score;
  score ??= 5;
  try {
    if (score < 0) throw new RangeError("score");
    return score;
  } catch ({ name }) {
    return name === "RangeError" ? -1 : -2;
  }
}`;
const swift = ConvertMethodSource("Score", source, {
  target: "swift"
});
copyFileSync(SwiftRuntimeSource, "MuScalar.swift");
writeFileSync("Score.swift", swift);
writeFileSync("main.swift", "print(try mu_ScoreThrowing())");
```

터미널에서 다음 명령을 실행하세요. 그런 다음 player를 { score: 0 } 또는 { score: -3 }으로 바꾸고 세 단계를 반복하세요. 결과는 각각 0과 −1입니다.

```sh
node score.mjs
swiftc MuScalar.swift Score.swift main.swift -o score
./score
```

프로그램은 5를 출력합니다. mu_ScoreThrowing은 처리되지 않은 오류를 MuJSException으로 Swift에 전달합니다. value 속성에 원래 값이 들어 있습니다. mu_Score에서는 처리되지 않은 오류가 프로세스를 종료합니다.

저장소에서 npm run verify:swift-exceptions를 실행하면 JavaScript와 네이티브 Swift 결과를 비교합니다. npm run verify:swift-xxl2js는 TypeScript 및 JavaScript를 거치는 C# 통합도 확인합니다. Apple 기기는 별도로 테스트해야 합니다.

### 문서화 및 개발

- [한국어 설명서 (PDF)](https://github.com/mamekudz/microJS2XXL/blob/main/docs/microJS2XXL-ko.pdf)
- [릴리스 노트 및 마이그레이션 세부 정보](https://github.com/mamekudz/microJS2XXL/blob/main/RELEASE-NOTES.md)
- [전체 버전 내역](https://github.com/mamekudz/microJS2XXL/blob/main/RELEASES.json) · [GitHub 출시](https://github.com/mamekudz/microJS2XXL/releases)
- [프로젝트 초기화 및 컴파일러 요구사항](https://github.com/mamekudz/microJS2XXL/blob/main/dev/PROJECT-INIT.md)

저장소 작업 복사본에서 `npm run project:init`는 npm 종속성을 설치하고 WSL을 통해 Windows에서 Ubuntu 24.04 x86_64용 지정된 기본 Swift/Rust/Go 도구 체인을 다시 로드합니다. `npm run project:doctor`는 이 상태를 확인합니다. 추가 언어 대상에는 추가 컴파일러가 필요합니다. 이러한 작업은 저장소 개발의 일부이며 모든 npm 사용자의 설치 요구 사항은 아닙니다.

저장소에는 초기화, 예제 및 문서화를 위한 Gulp 작업이 포함되어 있습니다. `npm test`가 테스트를 실행합니다. `npm run verify:targets`는 필수 컴파일러가 설치되면 모국어 대상을 비교합니다. 통과한 변환기 테스트는 전체 응용 프로그램 또는 게임 승인을 대체하지 않습니다.

### 라이센스

MIT. 저작권 © 2026 Meinolf Amekudzi. [라이센스](https://github.com/mamekudz/microJS2XXL/blob/main/LICENSE)를 참조하세요. 타사 프로그램 및 자산을 변환하거나 패키징해도 해당 라이선스는 변경되지 않습니다.

---

## 简体中文

µJS2XXL 将共用的应用逻辑转换为十种目标代码。输入可以是带注释的 JavaScript 或支持范围内的 TypeScript。前面的示例默认使用 C#。第 34 章介绍如何生成并验证九种结果。

### 安装

先决条件是版本 20 中的 Node.js。

```sh
npm install --save-dev --save-exact gulp-mu-js2xxl@1.9.0
```

之前的封装 `gulp-mu-js2cs` 已更名为 `gulp-mu-js2xxl`。在迁移过程中，必须调整包依赖关系和导入路径。

### 快速开始

```js
import { ConvertMethodSource } from "gulp-mu-js2xxl";

const source = "function(/*#double*/value)/*#double*/ { return value * 2; }";
const csharp = ConvertMethodSource("Scale", source);
console.log(csharp);
```

默认目的地是 C#。可以通过选项参数选择另一个支持的目标，例如 `{ target: "cpp" }`。转换器提供源代码；用户项目提供周围的应用程序、所需的附带运行时和编译器。

### 在九种目标环境中计算运费

ShippingCents 接收重量（克）、订单小计（美分）和加急标志。重量不超过 5 千克且小计达到 7500 美分时，普通配送免费。加急配送另加 600 美分。订单小计为 7500 美分时，5000 克的加急运费为 600 美分，5001 克则为 1890 美分。返回 −1 表示无法配送。

```js
import { ShippingCents } from
    "./node_modules/gulp-mu-js2xxl/examples/shipping/rates.mjs";
console.log(ShippingCents(5000, 7500, true)); // 600
console.log(ShippingCents(5001, 7500, true)); // 1890
```

安装包后，在项目目录运行生成器。源文件将写入 build/shipping。运行 Python 示例，将输出的 11 行与该目录中的 expected.json 比较。

```sh
node node_modules/gulp-mu-js2xxl/examples/shipping/generate.mjs
python build/shipping/python/main.py
```

安装所有工具后，运行验证脚本。它会构建并运行全部九种版本，包括由 Rust 编译的 WebAssembly，并将 99 个结果与 JavaScript 计算结果和预定运费逐一核对。

```sh
node node_modules/gulp-mu-js2xxl/examples/shipping/verify.mjs
```

[源文件和运行条件](https://github.com/mamekudz/microJS2XXL/tree/main/examples/shipping)

### TypeScript 输入与直接生成代码

CompileSource 检查输入并返回方法代码片段。将示例保存为 .mjs 文件并用 Node.js 运行，即可看到同一函数的三种语言版本。应用程序需要加入 PortableRuntimeSources 提供的运行时并完成构建。

```js
import { CompileSource } from "gulp-mu-js2xxl/compiler";
const source = "export function Fee(x: number): number { return x + 600; }";
const result = CompileSource(source, {
    language: "typescript",
    targets: ["python", "kotlin", "go"]
});
for (const output of result.outputs) {
    console.log(output.target, output.methods[0].source);
}
```

对于 Python、Kotlin 和 Go，`CompileTypeScriptProject` 会链接具名导入，并按依赖顺序执行 `const` 和 `let` 的初始化，每项只执行一次。仅导入类型不会触发执行。单参数回调支持以数字、字符串和布尔值作为参数和返回值。Map 还可存储字符串、布尔值和对象引用。

### 更多实际例子

#### 编译并运行WebAssembly

保存为 generate-wasm.mjs 并使用 Node.js 运行。此标量示例需要带有目标 wasm32-unknown-unknown 的 Rust 编译器。

```js
import { ConvertMethodSource } from "gulp-mu-js2xxl";
import { writeFile } from "node:fs/promises";
const source = "function(/*#double*/value)/*#double*/" +
    "{ return value * 2; }";
await writeFile("module.rs",
    ConvertMethodSource("Scale", source, { target: "wasm" }));
```

编译生成的Rust文件：

```sh
rustc --edition=2024 --target wasm32-unknown-unknown --crate-type cdylib module.rs -O -o module.wasm
```

然后在同一目录中运行这个Node.js模块。结果是 6。

```js
import { readFile } from "node:fs/promises";
const { instance } = await WebAssembly.instantiate(
    await readFile("module.wasm"), {});
console.log(instance.exports.mu_Scale(3)); // 6
```

#### 加密字节并按原样恢复它们

此本地通行证显示断开连接的包装 API。密钥仅针对此过程而存在。密钥存储和授权在线共享是独立的任务；共享秘密并不永久属于公共客户端。

```js
import { GenerateKey, EncryptBytes, DecryptBytes }
    from "gulp-mu-js2xxl/package";
const key = GenerateKey();
const metadata = {
    keyId: "demo-key", packageId: "demo-data",
    release: "demo", contentType: "application/octet-stream"
};
try {
    const packed = await EncryptBytes(new Uint8Array([1, 2, 3]),
        { key, metadata });
    const result = await DecryptBytes(packed,
        { key, expected: metadata });
    console.log([...result.bytes].join(",")); // 1,2,3
} finally {
    key.fill(0);
}
```

#### 加载未加密的用户级别

在浏览器应用程序中，将示例文件替换为用户选择的文件。明确允许使用纯文本；还必须检查游戏的关卡方案。这里没有执行任何游戏代码。

```js
import { LoadBytes } from "gulp-mu-js2xxl/browser";
const file = new File(['{"name":"User room"}'], "room.json",
    { type: "application/json" });
const result = await LoadBytes(file, { policy: "allow-plaintext" });
console.log(result.authenticated); // false
console.log(JSON.parse(new TextDecoder().decode(result.bytes)).name);
// User room
```

### 目标语言与集成

|目标|可用方式|
| --- | --- |
| C# 和 C++20 |直接源代码输出，带有标量值和参考运行时的记录合同 |
| Rust 和 WebAssembly | Rust源代码；然后使用 Rust 将 WASM 目标编译为 `.wasm` 模块 |
| Java/JVM | Java 源代码和随附的运行时 |
| Swift | 直接生成源代码 / 或通过原生接口调用 Rust (C ABI) |
| Kotlin | 直接生成源代码 或为生成的 Java 代码提供 JVM 适配器 |
| Python | 直接生成源代码 / 或通过原生接口调用 Rust (ctypes) |
| Go | 直接生成源代码 / 或通过原生接口调用 Rust (cgo) |
| PHP | 函数、闭包、密集数组、Map、Set 和类 (`MuScalar.php`) |
| TypeScript | 对支持的输入函数进行类型检查，并为公共 API 提供类型声明 |

根据目标不同程度地支持语法和语义。 [目标矩阵](https://github.com/mamekudz/microJS2XXL/blob/main/TARGETS.json) 和[转换器指南](https://github.com/mamekudz/microJS2XXL/tree/main/docs/compiler) 相关。直接 Swift 输出包括类、闭包、集合和有限的 UTF-16-RegExp 引擎。扩展的 RegExp 功能和 Apple 设备接受的限制在 [Swift-RegExp 协议](https://github.com/mamekudz/microJS2XXL/blob/main/docs/compiler/swift-regexp-018.de-DE.md) 中描述。

### PHP 8.4 CLI

保存为 `generate.mjs` 并运行 `node generate.mjs`。执行 `php example.php` 会输出 `12`。

```js
import { readFileSync, writeFileSync } from "node:fs";
import { CompileTypeScriptProject, PortableRuntimeSources } from "gulp-mu-js2xxl/compiler";

const files = {
    "prices.ts": `export function Minimum(): number { return 0; }
    export default class PriceList {
        constructor(public items: number[]) {}
        get total(): number {
            const prices = new Map<number, number>();
            prices.set(1, 5).set(2, 7);
            let sum = 0;
            for (const id of this.items) sum += prices.get(id) ?? 0;
            return sum;
        }
    }`,
    "source.ts": `import Base, * as catalog from "./prices";
    export async function ReadMinimum(path: string): Promise<number> {
        const prices = await import(path);
        return prices.Minimum();
    }
    export class Basket extends Base {
        #discount = 0;
        constructor(items: number[], rebate: number = 0) {
            super(items);
            this.rebate = rebate;
        }
        #clamp(min: number, value: number): number { return Math.max(min, value); }
        private set rebate(value: number) {
            const limits: [number] = [catalog.Minimum()];
            const clamp = this.#clamp.bind(this, ...limits);
            this.#discount = clamp(value);
        }
        private get rebate(): number { return this.#discount; }
        override get total(): number { return super.total - this.rebate; }
        async delayedTotal(): Promise<number> {
            await new Promise<void>(resolve => setTimeout(resolve, 1));
            return this.total;
        }
        async *[Symbol.asyncIterator]() { yield await this.delayedTotal(); }
    }
    export async function First(basket: Basket): Promise<number> {
        for await (const total of basket) return total;
        return 0;
    }`
};
const [php] = CompileTypeScriptProject("source.ts", files, { targets: ["php"] }).outputs;
const runtime = readFileSync(PortableRuntimeSources.php, "utf8");
const program = [runtime, ...php.methods.map(m => m.source),
    "$basket = new MuClass_Basket(new MuArray([1.0, 2.0]), MuPromise::await(mu_ReadMinimum('./prices')) - 2.0);",
    "echo MuPromise::await(mu_First($basket));"
];
writeFileSync("example.php", program.join("\n"), { flag: "wx" });
```

购物篮将 5 和 7 相加得到 12。第 35 章介绍 PHP 运行时及将视图渲染为 PNG 的方法。

#### 布局与连续渲染

将示例保存为与 node_modules 同级的 view.php。将 NODE_BIN 和 CHROME_BIN 分别设为 Node.js 和 Chromium 的绝对路径。运行 php view.php 可生成两列布局的 PNG。PHP 必须允许调用 proc_open。

```php
<?php
$dir = __DIR__ . '/node_modules/gulp-mu-js2xxl/src/runtime/php';
require $dir . '/MuScalar.php';
MuEventTarget::useLiveChromium(
    getenv('NODE_BIN'), getenv('CHROME_BIN'), $dir . '/render.mjs'
);
try {
    MuEventTarget::viewport(320, 80);
    $doc = MuEventTarget::document();
    $row = $doc->createElement('section');
    $row->setAttribute('style',
        'display:grid;grid-template-columns:2fr 1fr;' .
        'background:#e8f4ff;padding:20px;font:24px sans-serif');
    foreach (['3 × 4 EUR', '12 EUR'] as $label) {
        $cell = $doc->createElement('span');
        $cell->put('textContent', $label);
        $row->appendChild($cell);
    }
    $doc->get('body')->appendChild($row);
    file_put_contents('total.png', $doc->renderPng());
} finally {
    MuEventTarget::useGd();
}
```

Chromium 负责 Flexbox、Grid、多语言排版以及带插槽的开放和封闭 Shadow DOM。useLiveChromium 在帧之间保持浏览器运行。requestAnimationFrame 安排下一次回调。renderPng 需要等待图像数据，帧率会随之变化。简单矩形可用 GD 绘制。

#### 网络与文件

应用程序负责授权网络访问。configure 仅在本地工作。connect 同步发送请求。connectAsync 需要支持异步 DNS 的 cURL。两种模式都将 GET 和 POST 限制在同一个源内，且不跟随重定向。

使用 loadResource 分别加载 CSS、图像和 WOFF 字体。上传时，宿主程序将数据流传给 MuUpload::fromStream，再用 selectFiles 选择文件。仅提供文件名无法打开本地文件。

### 从 JavaScript 到 WASM 网站

将两段示例依次保存到 demo.mjs。需要 Node.js 20 或更高版本、支持 2024 版的 Rust 和 wasm32-unknown-unknown 目标。只构建可信的源代码。第一段将 3.5 乘以 2，输出 7。

```js
import { BuildWasm } from "gulp-mu-js2xxl/wasm";

const source = "function(/*#double*/x)/*#double*/{return 2*x;}";
const { bytes } = await BuildWasm({
  runtime: false, options: { rustCompatibility: false },
  methods: [{ name: "Twice", source }],
  requiredExports: ["mu_Twice"]
});
const { instance } = await WebAssembly.instantiate(bytes);
console.log(instance.exports.mu_Twice(3.5)); // 7
```

#### 使用现有 Rust 代码

BuildWasm 转换方法和类。如果构建流程已生成完整的 Rust 源代码，请将其传给 CompileWasm。InspectWasm 检查已有的字节数据。默认禁止导入。用 allowedExports 限制导出，并实际调用函数来验证签名。

#### 打包和加载文件

```js
import { PackageSite } from "gulp-mu-js2xxl/site";

const html = `<!doctype html><body><script type="module">
const wasm = await fetch("./core.wasm");
const mod = await WebAssembly.instantiateStreaming(wasm);
document.body.append(String(mod.instance.exports.mu_Twice(3.5)));
</script>`;
await PackageSite({
  project: "demo", version: "1.0.0", outputDir: "demo-release",
  access: "public-anonymous", compression: "auto",
  chunkBytes: 1024 * 1024,
  files: [
    { name: "index.html", bytes: new TextEncoder().encode(html) },
    { name: "core.wasm", bytes }
  ]
});
```

确保 demo-release 目录尚不存在，然后运行 node demo.mjs。通过 localhost 或 HTTPS 提供生成的目录并打开首页。服务工作线程会提供模块，浏览器将显示 7。

对于大文件，请用 path 代替 bytes。使用 auto 时，只有在 gzip 能缩小分块体积的情况下，打包程序才会在加密前压缩该分块。收到 Range 请求时，服务工作线程只验证所需的分块。

在 public-anonymous 模式下，密钥是公开的。如需控制访问，请使用 external，在 resolveKey 收到密钥之前由服务器验证会话。只允许加载经过单独验证的明文用户文件。

### 文件打包和浏览器加载器

文件加密和转换是单独的 API。 `/package`、`/node` 和 `/browser` 条目支持经过身份验证的打包和任意字节的加载，例如 WASM 模块和资产。可以通过显式加载器规则允许未加密的用户文件。加密不能为浏览器中使用的代码或资产提供完整的复制保护。

详情请参见【打包API及文件格式协议】(https://github.com/mamekudz/microJS2XXL/blob/main/docs/compiler/encrypted-packages.de-DE.md)。

### 从 C# 转换到 JavaScript、PHP 和 WASM

姊妹项目 [µXXL2JS](https://github.com/mamekudz/microXXL2JS) (gulp-mu-xxl2js) 可将支持的 C# 函数转换为便于编辑的 TypeScript 和供 µJS2XXL 使用的带注释 JavaScript。同一计算逻辑可在浏览器和其他语言中复用。虽然 int 和 uint 在 TypeScript 中都表示为 number，注释仍能区分它们。

在同一个项目中安装这两个包。处理 C# 需要 .NET 8 运行时。将类保存为 Demo.cs，将脚本保存为 bridge.mjs。

```sh
npm install --save-dev gulp-mu-xxl2js@0.1.2
```

```csharp
public static class Demo {
    public static double Twice(double value) => value * 2.0;
}
```

ConvertProject 的 language 参数接受 csharp、cs、c# 以及 javascript、js、typescript、ts，不区分大小写。将 via 设为 javascript 或 typescript 即可在内存中传递对应的代码。

```js
import { readFileSync, writeFileSync } from "node:fs";
import { ConvertProject } from "gulp-mu-js2xxl";
import { PortableRuntimeSources } from "gulp-mu-js2xxl/compiler";

const { contract, outputs } = await ConvertProject({
  source: readFileSync("Demo.cs", "utf8"),
  sourceId: "Demo.cs", language: "C#",
  via: "typescript", targets: ["php", "wasm"]
});
writeFileSync("Demo.mjs", contract.javascript);
const runtime = readFileSync(PortableRuntimeSources.php, "utf8");
writeFileSync("Demo.php", [
  runtime, outputs[0].methods[0].source, "echo mu_Twice(3.5);"
].join("\n"));
const { Twice } = await import("./Demo.mjs");
console.log(Twice(3.5));
```

运行 node bridge.mjs，然后使用 PHP 8.4 运行 php Demo.php。两者都输出 7。只有示例会导入生成的 JavaScript，请在此步骤中使用可信代码。wasm 目标生成供后续构建使用的 Rust 源码。

以下别名也适用于 via（JS/TS）和相应的输出目标。即使有 cs 和 C# 等不同写法，同一目标也只能指定一次。

```text
JavaScript  js, mjs, cjs, ecmascript     TypeScript  ts, mts, cts
C#          cs, csharp, c-sharp          C++         cpp, cc, cxx, cplusplus
Rust        rs, rustlang                 WebAssembly wasm
Java        java, .java                  Kotlin      kt, kts
Swift       swiftlang, .swift            PHP         php8, .php
Python      py, py3, python3             Go          golang, .go
```

#### 直接传递类

如果已有 µXXL2JS 的结果，可以将受支持的整个类连同构造函数、属性和方法一起传给 CompileXXL2JS。请将示例保存为 counter.mjs。

```js
import { compileSource } from "gulp-mu-xxl2js";
import { CompileXXL2JS } from "gulp-mu-js2xxl/compiler";

const source = `public class Counter {
  public double Value { get; set; }
  public Counter(double value) { Value = value; }
  public double Add(double n) { Value += n; return Value; }
}`;
const input = compileSource(source, {
  language: "cs", targets: ["typescript"]
});
const { outputs } = await CompileXXL2JS(input, {
  source, sourceId: "Counter.cs", targets: ["php", "swift"]
});
console.log(outputs.map(o => o.classes[0].name).join(", "));
```

node counter.mjs 输出 Counter, Counter。每个结果的 classes[0].source 包含 PHP 或 Swift 代码。不同目标支持的类功能各有差异。

contract 包含输入语言的规范名称、原生类型和符号。传递时会核对类型注释和声明，请在编辑时保留这些注释。仅凭 number 无法恢复丢失的整数类型。

ProjectDiagnostic 提供 code、stage 和 sourceId。locationBasis 为 frontend 时，位置由前端报告。为 declaration 时，位置指向原始声明的名称。请传入 source 以便查找。没有匹配项时可能不提供位置。

#### 转换前检查多个文件

将代码保存为 check.mjs。files 将每个相对路径映射到源代码。导入 ./math.js 时会找到同一目录下的 math.ts。请使用不带别名的具名导入，并确保类名和函数名唯一。

```js
import { AnalyzeProject, ConvertProject } from "gulp-mu-js2xxl";

const files = {
  "main.ts": `import { twice } from "./math.js";
    export function score(n: number): number {
      return twice(n) + 1;
    }`,
  "math.ts": `export function twice(n: number): number {
      return n * 2;
    }`
};
const options = { files, language: "ts", targets: ["php", "swift"] };
const report = await AnalyzeProject(options);
if (report.compatible) {
  const { outputs } = await ConvertProject(options);
  for (const o of outputs) console.log(o.target, o.methods.length);
} else {
  console.log(JSON.stringify(report.targets, null, 2));
}
```

运行 node check.mjs 会输出 php 2 和 swift 2。两个目标都包含 score 和 twice。AnalyzeProject 在内存中检查生成器，无需编译或运行目标程序。如果检查失败，report.targets 会显示每个受影响目标的首条诊断信息。ConvertProject 要求所有目标均通过检查。

µXXL2JS 0.1.2 单独处理每个 C# 文件。跨文件引用需要使用能在整个项目中解析符号的 projectFrontend 适配器。可通过 gulp-mu-js2xxl/languages 中的 FrontendLanguages 查看语言标识符。locationBasis 为 expression 时，诊断信息指向原始代码中精确匹配的表达式。

DescribeNativeType 可描述 Dictionary<string, int?[]> 等类型及枚举。实际支持范围取决于生成器。PHP（64 位）、Python、Kotlin 和 Go 支持使用加法、减法、Math.imul、按位运算和移位的简单 int 和 uint 返回表达式。此范围不包括除法。

### 管理下载和更新

以下 PackageSite 配置将并发请求限制为两个，最多缓存 8 MB 的加密数据。除非浏览器报告已启用流量节省模式，否则启动时会预加载 core.wasm。

```js
concurrency: 2, retries: 2, persistentBytes: 8 * 1024 * 1024,
preload: ["core.wasm"],
```

PreloadSite 通过 onProgress 报告进度。WatchSiteUpdates 会通知版本变化，应用可在重启前保存状态。通过 previous 传入已验证的清单哈希，即可复用未变更的分块。

### Swift 中的异常处理与对象状态

直接生成的 Swift 代码支持 try/catch/finally。此示例从嵌套对象中读取分数。分数为 0 时保留原值，仅在分数缺失或为 null 时使用默认值 5。

将以下代码保存为 score.mjs，放在已安装该包的空目录中。Node.js 写入 Swift 文件，Swift 编译器生成可执行文件。

```js
import { copyFileSync, writeFileSync } from "node:fs";
import {
  ConvertMethodSource, SwiftRuntimeSource
} from "gulp-mu-js2xxl";

const source = `function() /*#int*/ {
  const /*#value*/ state = { player: {} };
  let /*#value*/ score = state.player?.score;
  score ??= 5;
  try {
    if (score < 0) throw new RangeError("score");
    return score;
  } catch ({ name }) {
    return name === "RangeError" ? -1 : -2;
  }
}`;
const swift = ConvertMethodSource("Score", source, {
  target: "swift"
});
copyFileSync(SwiftRuntimeSource, "MuScalar.swift");
writeFileSync("Score.swift", swift);
writeFileSync("main.swift", "print(try mu_ScoreThrowing())");
```

在终端运行以下命令。然后将 player 改为 { score: 0 } 或 { score: -3 }，重复这三个步骤。结果分别为 0 和 −1。

```sh
node score.mjs
swiftc MuScalar.swift Score.swift main.swift -o score
./score
```

程序输出 5。mu_ScoreThrowing 将未捕获的异常以 MuJSException 形式传递给 Swift，value 属性保留原始值。调用 mu_Score 时，未捕获的异常会终止进程。

在仓库中运行 npm run verify:swift-exceptions 可比较 JavaScript 与原生 Swift 的结果。npm run verify:swift-xxl2js 还会通过 TypeScript 和 JavaScript 验证 C# 集成。Apple 设备需要单独测试。

### 文档和开发

- [简体中文手册 (PDF)](https://github.com/mamekudz/microJS2XXL/blob/main/docs/microJS2XXL-zh.pdf)
- [发行说明和迁移详细信息](https://github.com/mamekudz/microJS2XXL/blob/main/RELEASE-NOTES.md)
- [完整版本历史记录](https://github.com/mamekudz/microJS2XXL/blob/main/RELEASES.json) · [GitHub 发布](https://github.com/mamekudz/microJS2XXL/releases)
- [项目初始化和编译要求](https://github.com/mamekudz/microJS2XXL/blob/main/dev/PROJECT-INIT.md)

在存储库工作副本中，`npm run project:init` 安装 npm 依赖项并重新加载适用于 Ubuntu 24.04 x86_64 的指定本机 Swift/Rust/Go 工具链（在 Windows 上也通过 WSL）。 `npm run project:doctor` 检查此状态。额外的语言目标需要额外的编译器。这些任务是存储库开发的一部分，并不是每个 npm 用户的安装要求。

该存储库包含用于初始化、示例和文档的 Gulp 任务。 `npm test` 运行测试；一旦安装了所需的编译器，`npm run verify:targets` 就会比较本机语言目标。通过的转换器测试并不取代完整的应用程序或游戏验收。

### 许可证

MIT。版权所有 © 2026 迈诺夫·阿梅库兹。请参阅[许可证](https://github.com/mamekudz/microJS2XXL/blob/main/LICENSE)。第三方程序和资产的转换或打包不会改变其许可证。
