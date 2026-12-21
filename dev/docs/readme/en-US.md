# µJS2CS

<p align="center"><a href="https://microgulp.dev/en/ready/"><img src="https://microgulp.dev/assets/media/microgulp-ready.png" alt="µGulp Ready" width="110"></a></p>

µJS2CS 0.2.0 generates C# from annotated JavaScript functions. Install with Node.js 20 or later:

```sh
npm install --save-dev gulp-mu-js2cs@0.2.0
```

µJS2CS is a general JS-to-C# converter; Unity is one application. Version 0.1.0 exports individual methods with a limited shared language subset.

`ConvertMethod(name, fn)` returns a public C# instance method. Pass an ordinary function before minification. Annotate each parameter as in `/*#int*/_value`. Place the return type after the parameter list (default `void`). Supply valid C# identifiers and types. Simple names, qualified types and arrays are supported.

Example `game/Meter.mjs`

```javascript
export function Meter() {}

Meter.prototype.Scale = function (/*#int*/_value)/*#int*/ {
    const /*#int*/factor = 2;
    return _value * factor;
};
```

Use this exported task in a `gulpfile.mjs` with µGulp.

```javascript
import { writeFile } from "node:fs/promises";
import { ConvertMethod } from "gulp-mu-js2cs";
import { Meter } from "./game/Meter.mjs";

export async function ExportMeter() {
    const method = ConvertMethod("Scale", Meter.prototype.Scale);
    await writeFile("Meter.cs", "public class Meter {\n" + method + "\n}\n");
}
```

In a local declaration such as `const /*#int*/factor = 2;`, the comment sets the C# type and emits `int factor = 2;`. Simple returns using known names, nonnegative decimal numbers and `+`, `-` and `*` share one body. Use one statement per line. The converter does not perform C# type checking; compile the output in the target project.

Alternatively, put metadata on separate lines at the beginning of the function body:

```javascript
function Scale(_value) {
    //@CS:{types:{_value:"double",factor:"double"},returnType:"double"}
    const factor = 2;
    return _value * factor;
}
```

```csharp
public double Scale(double _value) {
    double factor = 2;
    return _value * factor;
}
```

Use `//@CS:` for method metadata. Its keys are `types` and `returnType`. Metadata overrides inline type markers. For repeated entries the last value wins. Keys may be JSON strings or bare identifiers. Values use JSON syntax.

Use separate `ConvertMethod` calls for prototype methods from multiple modules and supply the containing C# class. The basic examples require only `gulp-mu-js2cs`. The handbook also shows the optional combination with `gulp-mu-build-filter`.

The handbook uses runnable functions to illustrate array lengths, square roots, lists, queues, stacks, dictionaries and strings in JavaScript and C#.

## Manual and demo

[Manual (PDF)](docs/microJS2CS-en.pdf) · [Manual (Word)](docs/microJS2CS-en.docx)

In the cloned repository, run `npm ci` and `npm run demo` for the demo conversion. `npm test` checks the API. `npm run verify:examples` generates the C# validation examples; `dotnet run --project build/verification` compiles and executes them using the .NET SDK. For the optional filter check, set `MU_BUILD_FILTER` to the absolute path of the locally installed filter entry module.

Run `npm run docs:manual` to rebuild both editions with LibreOffice.

Edit the manual in `dev/docs/handbook/de-DE.src.docx`. The build refreshes contents on working copies. For translation, compare the German source with `de-DE.docx`, update `en-US.docx`, then refresh the German baseline.

## Development: C++, shared architecture and Rust

Version 0.2.0 adds `ConvertMethodSource` and `ConvertClass` for C# and standard C++20, plus small bundled compatibility libraries. Initial shared class tests pass in both languages. C++ remains in development. A first shared checked IR handles pure `double`/`bool` methods for C# and C++20; complete JavaScript semantics and ownership analysis remain unimplemented. Rust and WebAssembly are planned. The existing DOCX/PDF manuals still describe the ConvertMethod baseline from 0.1.0; the bundled docs/compiler documentation covers the additions in 0.2.0.

The package name and existing API remain unchanged. µJS2Native is a long-term naming option only. The [roadmap](https://github.com/mamekudz/microJS2CS/blob/main/ROADMAP.md), [assessment](https://github.com/mamekudz/microJS2CS/blob/main/docs/compiler/assessment.de-DE.md), [compatibility matrix with development examples](https://github.com/mamekudz/microJS2CS/blob/main/docs/compiler/compatibility.de-DE.md) and [competitor analysis](https://github.com/mamekudz/microJS2CS/blob/main/docs/compiler/competition.de-DE.md) distinguish implementation from plans; these planning documents are currently in German. `npm run verify:vary` generates the new C#/C++ test projects; `npm run docs:planning` regenerates planning documents from their German source files.

The [first IR step documentation](https://github.com/mamekudz/microJS2CS/blob/main/docs/compiler/ir.de-DE.md) describes binding, type checking and the limited migration scope (currently in German). The API stays the same:

```javascript
import { ConvertMethodSource } from "gulp-mu-js2cs";
function Half(/*#double*/_value)/*#double*/ {
    const /*#double*/half = _value / 2;
    return half;
}
const cs = ConvertMethodSource("Half", Half.toString());
const cpp = ConvertMethodSource("Half", Half.toString(), { target: "cpp" });
// Both methods return 2.5 for an input of 5.0.
```

`npm run verify:ir` generates C# and C++20 test programs with 539 comparisons per target against the original JavaScript functions. Run `dotnet run --project build/ir-cs`; C++ build commands are in the IR documentation. More complex methods retain their existing conversion path for now. This limited IR is included in version 0.2.0.
