## English

µJS2XXL converts shared application logic into source code for ten targets. Start with annotated JavaScript or a supported subset of TypeScript. The examples below use C# by default. Chapter 34 shows how to generate and test nine variants.

### Install

Requires Node.js 20 or later.

```sh
npm install --save-dev --save-exact gulp-mu-js2xxl@+++VERSION+++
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
