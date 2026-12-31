## Direct Swift RegExp and string fallbacks 0.18.0

Direct Swift gains a bounded UTF-16 RegExp engine with literals/construction, captures, character classes, alternatives, quantifiers and g/i/m/s/y. Includes exec/test, lastIndex, match/matchAll/search/replace, RegExp splitting and literal string replacement. Ignore-case is ASCII-only; Unicode flags, lookarounds, backreferences, named groups and replaceAll remain unsupported. [API, limits and acceptance](docs/compiler/swift-regexp-018.de-DE.md). Install: `npm install --save-dev --save-exact gulp-mu-js2xxl@0.18.0`.

## Direct Swift classes and closures 0.17.0

ConvertClass supports prepared instance classes; direct Swift methods can return closures with shared mutable captures and explicit receivers. Native comparisons cover array predicates, method binding and loop bindings. ARC remains limited to acyclic states; single inheritance, super, static members and getters are now supported; setters, static blocks, instance fields, private members, computed class keys, Symbol keys and object-to-key coercion are also supported. Synchronous iterator, hasInstance, toStringTag, isConcatSpreadable and split protocols and custom match/matchAll/replace/search hooks are evaluated. The 0.18 extension adds an engine and fallbacks within a bounded contract. [API, examples and limits](docs/compiler/swift-objects-017.de-DE.md). Package version: 0.17.0.

## Direct Swift output 0.16.0

`ConvertMethodSource(..., {target: 'swift'})` now emits Swift for annotated methods with scalar values, UTF-16 strings and collections. `SwiftRuntimeSource` provides the companion Swift runtime. Includes numbers, booleans, control flow, 32-bit operations, raw UTF-16 and acyclic reference collections; classes and closures remain unsupported. Existing Swift-over-Rust bindings remain separate. [Examples and limits](docs/compiler/swift-direct-016.de-DE.md). Install: `npm install --save-dev --save-exact gulp-mu-js2xxl@0.16.0`.

Rust/Wasm corrects optional array predicate calls, own `.length` properties and array `reverse` with identity and sparse slots preserved in the dynamic compatibility path. `npm run verify:rust-corrections` compares generated native Rust and WebAssembly execution with JavaScript; this does not replace full-game acceptance.

## Corrections and shared foundation 0.15.0

Rust/Wasm fixes conditional own-property presence, direct SyntaxError throws and dynamic `.size` access and Array.unshift. Python/Swift/Go bindings transfer UTF-16 blocks while preserving ABI-1 scalar functions. The target matrix and `verify:targets` distinguish verified, unverified and unsupported features. [Contract, examples and limits](docs/compiler/core-foundation-015.de-DE.md). Install: `npm install --save-dev --save-exact gulp-mu-js2xxl@0.16.0`.

## Swift/Go bindings 0.14.0

`GenerateSwiftBindings` and `GenerateGoBindings` add synchronous native host facades over the Rust core. Explicit references, JSON copies, lossless UTF-16 and binary64 transport; Swift is thread-affine, Go serializes calls on a locked OS-thread worker. No new source emitter. [Build examples, ownership and platform limits](docs/compiler/swift-go-014.de-DE.md). Install: `npm install --save-dev --save-exact gulp-mu-js2xxl@0.16.0`.

## Kotlin/Python bindings and TypeScript 0.13.0

The new `gulp-mu-js2xxl/bindings` entry generates a Kotlin/JVM facade over the Java target and a Python ctypes client for native Rust cores. All seven public entry points include TypeScript declarations. These are host integrations and API types, not additional source emitters. [Examples, builds, ownership and limits](docs/compiler/host-bindings-013.de-DE.md). Install: `npm install --save-dev --save-exact gulp-mu-js2xxl@0.16.0`.

## Shared core contract 0.12.0

The additional `rustDynamicValues: true` opt-in covers dynamic string/array forms, JSON save states, bounded RegExp literals, checked i128 BigInt arithmetic and WeakMap. Default contracts remain intact. JSON host errors can be handled without losing the instance. See the linked Rust/Wasm contract for scope and limits.

Rust/Wasm also gains ordered Map/Set, data descriptors, prepared inheritance/getters, opt-in owned closures, cooperative cycle collection, callback patterns, object spread and Uint16Array state storage. [APIs, tests and remaining full-game boundaries](docs/compiler/rust-extended-012.de-DE.md).

The C#/C++ reference path additionally supports switch, dictionary for-in, inline casts, native target blocks and assignment to known class fields.

Java/JVM now supports the bounded typed patterns, local arrow calls, map, includes and spread-push contract used by Rust/WASM. Shared syntax checks and executable fixtures reduce target drift. C#/C++ now offer the same bounded shared core through `referenceCompatibility: true` and companion runtimes from `gulp-mu-js2xxl/reference`, preserving their default ABI; the host-binding sections above describe the subsequent integration stages. [Scope and target matrix](docs/compiler/multi-target-core.de-DE.md). Install `gulp-mu-js2xxl@0.16.0` with an exact version.

## Rust/Wasm core language and HTTP loader 0.11.0

Adds bounded typed destructuring, synchronous local arrow calls, map, includes and spread push to the Rust/Wasm compatibility path. The browser loader now distinguishes encoded HTTP Content-Length from decoded byte limits. Existing Java, C# and C++ syntax contracts remain unchanged. [Contracts, examples and acceptance](docs/compiler/rust-core-011.de-DE.md). Install gulp-mu-js2xxl@0.16.0 with an exact version.

## Java/JVM 0.10.0

Adds `target: 'java'` to ConvertMethodSource/ConvertClass and the additive `JavaRuntimeSource` export. The bounded annotated methods/classes/collections contract now runs on Java 17+, including the 0.9.0 language additions. Generated members go inside a host Java class with MuJs.java. Install `gulp-mu-js2xxl@0.16.0` with an exact version, or test the matching local archive. [Setup, APIs, limitations and native acceptance](docs/compiler/java-jvm.de-DE.md).

## Rust/Wasm 0.9.0

Adds typed array/list for-of, optional chains/calls, nullish coalescing, data-property Object.assign, synchronous some/filter arrow predicates with captures, and Number exponentiation. The separate `/class` entry prepares annotated base ES classes for ConvertClass, including constructor control flow. Use `rustCompatibility: true` for method groups. These features are not in npm 0.8.0. [Contracts, limitations and local acceptance](docs/compiler/rust-language-090.de-DE.md).

## General file encryption in 0.8.0

Version 0.8.0 adds separate `/package`, `/node` and `/browser` entry points for arbitrary authenticated byte packages and explicitly permitted plaintext user files. Existing converter exports remain unchanged. [API, examples and wire format (German)](docs/compiler/encrypted-packages.de-DE.md).

# µJS2XXL

## Migration from µJS2CS

Version 0.7.0 continues `gulp-mu-js2cs` as `gulp-mu-js2xxl`. The project and repository are named `microJS2XXL`. Conversion rules and the seven public exports are unchanged from 0.6.0; C# remains supported alongside the existing C++20 and Rust/WebAssembly paths.

```sh
npm uninstall gulp-mu-js2cs
npm install --save-dev --save-exact gulp-mu-js2xxl@0.16.0
```

Change imports in application code and `gulpfile.mjs` to `import { ConvertMethodSource } from 'gulp-mu-js2xxl';`. Existing `ConvertMethod`, `ConvertMethodSource`, `ConvertClass`, `SelectSource` and runtime-source exports retain their names and signatures. `//@CS:`, compatible `//@UCS:` metadata and µBuildFilter's annotated/structured handoff stay unchanged. There was no package CLI to rename; existing Gulp task names remain available. Previously published `gulp-mu-js2cs` versions remain separate and available; installing the new name does not redirect an old import automatically. For isolated archive tests, the matching `gulp-mu-js2xxl-0.14.0.tgz` can also be installed.

## µLib support and common tasks

[µLib™ (microLib)](https://github.com/mamekudz/microLib) is the related modular JavaScript library. µJS2XXL can process individual annotated methods using its documented JavaScript subset, including code from a µLib-based application. It does not import, bundle or automatically port the whole µLib library. DOM, GUI, audio, browser services and custom prototype helpers need target implementations or supported adaptations; they are not supplied by the converter. Diagnostics use an installed `String.prototype.i18xTrans` hook and otherwise retain the English fallback. This does not claim support for every µLib/i18x API spelling or constitute a µLib release approval.

For tasks such as sharing JavaScript calculations with .NET, generating C++20 methods, translating composed model classes, or comparing native Rust/WebAssembly results with JavaScript, start with annotated method text. Select `target: 'cpp'`, `'rust'` or `'wasm'` as needed; the default is C#. Rust/Wasm return Rust source for compilation with rustc. µVary supplies composed class artifacts; µBuildFilter optionally selects variants while retaining metadata. The target application remains responsible for platform services and unsupported JavaScript behavior.

## Rust and WebAssembly

**Version 0.6.0 covers the annotated method/class contract, including collections.** Rust and Wasm support loops, assignments, 32-bit bit operations, UTF-16 strings, arrays/nested arrays, lists, dictionaries, queues/stacks and µVary classes with fields, static members, bound callbacks and default arguments. The former gulp-mu-js2cs package gained this scope in 0.6.0.

`ConvertMethodSource(name, source, {target: 'rust'})` and `{target: 'wasm'}` return **Rust source**. Compile it with rustc for native execution or WebAssembly. `ConvertClass` accepts both targets. Include the bundled `RustRuntimeSource` once for classes/collections; use `rustCompatibility: true` consistently for groups of mutually calling methods. Native references use shared `mu_js::Value` handles; Wasm uses checked u32 handles with explicit release. The existing text API and C#/C++ ABI stay intact.

Native Rust and real Wasm in Node each pass **six million sfc32 outputs against JavaScript** across scalar and shared-array state forms, the complete 5,847-case numeric corpus, 51 collection cases, class/composition/lifetime tests and additional control-flow/ABI tests. Run `npm run verify:rust-all`. [Complete scope, examples, ownership, errors and acceptance](docs/compiler/rust-compatibility.de-DE.md).

This remains a bounded converter: general closures, async, dynamic prototypes, arbitrary cyclic heaps and automatic browser/engine adapters are outside the contract. Math transcendental functions do not promise bitwise equality across every host. Browser, Apple/Unity and performance acceptance remain open.

**Version 0.5.3:** typed `double`/`int` bitwise assignments (`&=`, `|=`, `^=`) preserve JS coercion and evaluation order. Computed numeric array/list indices use checked int32 conversion in C# and C++; dictionary keys stay unchanged. Fractional/non-finite indices are rejected rather than truncated. See the [numeric contract and native tests](docs/compiler/numeric-semantics.de-DE.md). These changes are not in the published 0.5.2 package.

**Version 0.5.2:** compound shifts (`<<=`, `>>=`, `>>>=`) on typed `double`/`int` identifiers now preserve JavaScript coercion and evaluation order. Array/property targets are explicitly rejected. See the [numeric contract](docs/compiler/numeric-semantics.de-DE.md). The earlier 0.5.1 archive does not contain this correction.

Version 0.5.1 adds a guarded ToInt32 fast path without changing the 0.5.0 API/ABI. Native numeric and array regression gates pass in C#, MSVC and GCC; see [numeric evidence](docs/compiler/numeric-semantics.de-DE.md).


Reuse a supported part of your browser JavaScript logic in .NET or a native C++20 application. µJS2XXL takes **annotated JavaScript method text** (or a composed class artifact) and returns **C# or C++20 source**. Keep the shared calculation in JavaScript; supply the containing application, target types and external services yourself. This is a bounded converter, not a complete JavaScript runtime.

## One JavaScript source. Explicit control. C# and C++20.

Released 0.4.3 fixed C++ array-parameter copies using vector references. The **0.5.0 follow-up** now uses shared collection handles consistently, including lists, dictionaries, nested arrays, aliases, fields and return values. Parameter rebinding and null defaults are supported. See [array contract](docs/compiler/array-parameters.de-DE.md).

All 22 failures from the collection-identity audit are fixed in 0.5.0; 52 native identity/lifetime cases pass against JavaScript in C#, MSVC and GCC. **Generated C++ types and ABI change** to `mu_js::array<T>`, `mu_js::list<T>` and `mu_js::dictionary<K,V>`; regenerate native callers and use the matching runtime header. Text APIs and C# types remain unchanged. [Migration, executable example, limits and evidence](docs/compiler/collection-references.de-DE.md). Apple/Unity acceptance remains open.

**Comment-Driven Multi-Target Transpilation** is the idea behind µJS2XXL: keep shared logic executable as JavaScript and use comments to guide its translation into C# and C++20. An annotation such as `/*#double*/` is an instruction to the generator. JavaScript ignores the comment and continues to run the same function.

- **Keep an executable reference.** Run and debug shared calculations in JavaScript, then compare the generated native implementations against that source.
- **Make target choices visible.** Declare native types and supported method mappings where the logic lives; add selected native C# or C++ blocks when a platform needs its own implementation.
- **Build variable objects across targets.** Combine µVary's model composition with µBuildFilter's build variants and µJS2XXL's method/class generation in an automated Node.js or Gulp pipeline.
- **Give coding agents a common source to work on.** An AI assistant can edit shared logic, explicit annotations and target exceptions together. Native tests make those changes reviewable across languages. This can reduce duplicated maintenance; it is not a measured productivity guarantee.

C# and C++20 generation are implemented today for the documented subset. Rust and WebAssembly now also support the local class/collection extension described above; see [scope, ABI and executable example](docs/compiler/rust-wasm.de-DE.md). Native blocks are supported by the converter itself; the optional BuildFilter adds build selection and preserves annotations during preprocessing.

## Task, platforms and evidence

| Layer | Available scope | Evidence / limit |
| --- | --- | --- |
| Build host | Node.js 20+; no IDE required | Fresh package examples checked on Windows x64; no new macOS/Linux host run |
| Input / output | Annotated JavaScript → C# or C++20 methods/classes | Public npm 0.3.0; annotations must survive preprocessing |
| Execution | JavaScript compared with .NET 10 and MSVC C++20 `/fp:strict` | Native regression fixtures; local 0.3.1 additionally checks 3 × 1,000,000 sfc32 outputs with .NET, MSVC and GCC/UBSan; see [acceptance](docs/compiler/numeric-semantics.de-DE.md) |
| Engines / other targets | Unity, Unreal, Android, iOS, consoles, Rust, Wasm | No complete engine/mobile port proven here; Rust/Wasm methods, classes and collections tested separately |

## Automatic translation quickstart

```sh
npm install --save-dev --save-exact gulp-mu-js2xxl@0.16.0
```

```javascript
// quickstart.mjs - run with node quickstart.mjs
import { ConvertMethodSource } from 'gulp-mu-js2xxl';

function Root(/*#double*/value)/*#double*/ {
    return Math.sqrt(value);
}
console.log(Root(9)); // JavaScript: 3
console.log(ConvertMethodSource('Root', Root.toString()));
console.log(ConvertMethodSource('Root', Root.toString(), { target: 'cpp' }));
```

```csharp
public double Root(double value) {
return System.Math.Sqrt(value);
}
```

```cpp
double Root(double value) {
return std::sqrt(value);
}
```

The output above is generated automatically, without hand-written native blocks. Compile the C# method inside a class; include `<cmath>` for this C++ example. Both native calls should produce 3 for input 9; code generation alone is not a compilation test. Native `ONLY`/`NEVER` blocks described later are a separate escape hatch whose behavior the caller must compare.

Use this package alone for a method. For shared build variants, `gulp-mu-build-filter@2.1.1` supplies preserved text (`annotated-v1`) or a `structured-v1` source artifact to `ConvertMethodSource`. For inherited models, `gulp-mu-vary@0.3.1` supplies a `ClassArtifact` to `ConvertClass`. Structured provenance is method-level, not a target-language token source map. Run comment cleanup only after annotation consumers.


## Related approaches and the µJS2XXL focus

Comment-based typing and JavaScript translation each have established precedents. The useful distinction is what the comments control and which artifacts the tool produces:

| Approach | Documented focus |
| --- | --- |
| [Buildless TypeScript](https://github.com/theScottyJam/BuildlessTypeScript) | TypeScript syntax inside comments while JavaScript remains directly executable |
| [JSDoc](https://jsdoc.app/tags-type) | Type descriptions in JavaScript documentation comments |
| [Closure Compiler](https://developers.google.com/closure/compiler) | JavaScript analysis, type checking and optimized JavaScript output |
| [js2cpp](https://github.com/fabiosantoscode/js2cpp) | Experimental JavaScript-to-C++ conversion with Tern-based type inference |
| [ts2c](https://github.com/andrei-markeev/ts2c) | JavaScript/TypeScript-to-C conversion |
| [NectarJS / estree-cpp](https://github.com/NectarJS/estree-cpp/blob/master/README.md) | ECMAScript AST-to-C++ generation using a dynamic value wrapper |
| [asm.js](https://developer.mozilla.org/en-US/docs/Games/Tools/asm.js) | A restricted, optimizable JavaScript subset with typed numeric operations |
| **µJS2XXL** | **Executable JavaScript, explicit conversion annotations, selected native blocks and C#/C++20 generation in one workflow** |

µJS2XXL brings these capabilities together for shared application and game logic, with an executable JavaScript reference and native comparison tests. This is the project's positioning, not a claim of proven worldwide uniqueness or complete compatibility with these other tools.

<p align="center"><a href="https://microgulp.dev/en/ready/"><img src="https://microgulp.dev/assets/media/microgulp-ready.png" alt="µGulp Ready" width="110"></a></p>

µJS2XXL generates C# from annotated JavaScript functions. Install with Node.js 20 or later:

```sh
npm install --save-dev --save-exact gulp-mu-js2xxl@0.16.0
```

µJS2XXL converts a supported annotated JavaScript subset; Unity integration requires its own application and tests. Version 0.1.0 exports individual methods with a limited shared language subset.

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
import { ConvertMethod } from "gulp-mu-js2xxl";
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

Use separate `ConvertMethod` calls for prototype methods from multiple modules and supply the containing C# class. The basic examples require only `gulp-mu-js2xxl`. The handbook also shows the optional combination with `gulp-mu-build-filter`.

The handbook uses runnable functions to illustrate array lengths, square roots, lists, queues, stacks, dictionaries and strings in JavaScript and C#.

## Manual and demo

[Manual (PDF)](docs/microJS2XXL-en.pdf) · [Manual (Word)](docs/microJS2XXL-en.docx)

In the cloned repository, run `npm ci` and `npm run demo` for the demo conversion. `npm test` checks the API. `npm run verify:examples` generates the C# validation examples; `dotnet run --project build/verification` compiles and executes them using the .NET SDK. For the optional filter check, set `MU_BUILD_FILTER` to the absolute path of the locally installed filter entry module.

Run `npm run docs:manual` to rebuild both editions with LibreOffice.

Edit the manual in `dev/docs/handbook/de-DE.src.docx`. The build refreshes contents on working copies. For translation, compare the German source with `de-DE.docx`, update `en-US.docx`, then refresh the German baseline.

## Development: C++, shared architecture and Rust

Version 0.2.0 adds `ConvertMethodSource` and `ConvertClass` for C# and standard C++20, plus small bundled compatibility libraries. Initial shared class tests pass in both languages. C++ remains in development. A first shared checked IR handles pure `double`/`bool` methods for C# and C++20; complete JavaScript semantics and ownership analysis remain unimplemented. Rust and WebAssembly have scalar and class/collection implementations; see the dedicated section above. The existing DOCX/PDF manuals still describe the ConvertMethod baseline from 0.1.0; the bundled docs/compiler documentation covers the additions in 0.2.0.

The package name and existing API remain unchanged. µJS2Native is a long-term naming option only. The [roadmap](https://github.com/mamekudz/microJS2XXL/blob/main/ROADMAP.md), [assessment](https://github.com/mamekudz/microJS2XXL/blob/main/docs/compiler/assessment.de-DE.md), [compatibility matrix with development examples](https://github.com/mamekudz/microJS2XXL/blob/main/docs/compiler/compatibility.de-DE.md) and [competitor analysis](https://github.com/mamekudz/microJS2XXL/blob/main/docs/compiler/competition.de-DE.md) distinguish implementation from plans; these planning documents are currently in German. `npm run verify:vary` generates the new C#/C++ test projects; `npm run docs:planning` regenerates planning documents from their German source files.

The [first IR step documentation](https://github.com/mamekudz/microJS2XXL/blob/main/docs/compiler/ir.de-DE.md) describes binding, type checking and the limited migration scope (currently in German). The API stays the same:

```javascript
import { ConvertMethodSource } from "gulp-mu-js2xxl";
function Half(/*#double*/_value)/*#double*/ {
    const /*#double*/half = _value / 2;
    return half;
}
const cs = ConvertMethodSource("Half", Half.toString());
const cpp = ConvertMethodSource("Half", Half.toString(), { target: "cpp" });
// Both methods return 2.5 for an input of 5.0.
```

`npm run verify:ir` generates C# and C++20 test programs with 539 comparisons per target against the original JavaScript functions. Run `dotnet run --project build/ir-cs`; C++ build commands are in the IR documentation. More complex methods retain their existing conversion path for now. This limited IR is included in version 0.2.0.

## 0.3.1 - release notes

- Add task-oriented package documentation with an executable JavaScript-to-C#/C++20 example and explicit platform evidence.
- Fix nested assignment grouping, Number arithmetic, unsigned right shift, remainder and Math edge cases. Extend the pure IR with floor/ceil/trunc/abs/sign/min/max.
- Verify three million sfc32 outputs against JavaScript with compiled C#, MSVC C++20 and GCC C++20 (UBSan). See [numeric acceptance](docs/compiler/numeric-semantics.de-DE.md).
- MIT license; the six public exports and text API remain unchanged.


## License

MIT, copyright (c) 2026 Meinolf Amekudzi. See [LICENSE](LICENSE).

## 0.4.0 - Rust / WebAssembly (historical release scope)

`ConvertMethodSource(name, source, { target: "rust" })` returns a native Rust function. `{ target: "wasm" }` returns Rust source with a scalar WebAssembly export ABI; compile it with rustc to obtain a real `.wasm` module. Both accept the pure Number64/Boolean IR subset; classes, mutation and native blocks are not supported. See [commands, ABI and acceptance](docs/compiler/rust-wasm.de-DE.md). 1,619 JavaScript comparisons passed per target, plus four Wasm Boolean ABI cases. WebAssembly ran in Node; no browser acceptance is claimed.

## Release metadata and tested combinations

See [release notes](RELEASES.json) and [migration guidance](RELEASE-NOTES.md), [exact tested combinations](COMPATIBILITY.json) and the [watcher/packaging guide](RELEASE-NOTES.md). The runtime APIs are unchanged.

## Initialize the repository

`npm run project:init` installs npm dependencies and downloads missing, pinned Swift/Rust/Go toolchains for Ubuntu 24.04 x86_64 (WSL on Windows). The same task appears under Maintenance in µGulp. `npm run project:doctor` checks the existing installation. See [repository initialization](https://github.com/mamekudz/microJS2XXL/blob/main/dev/PROJECT-INIT.md) for details and other compiler prerequisites. Generated data under `build` is excluded from NAS mirroring.

---

## Direkte Swift-RegExp und String-Fallbacks 0.18.0

Die direkte Swift-Ausgabe erhält eine begrenzte UTF-16-RegExp-Engine mit Literalen/Konstruktor, Captures, Zeichenklassen, Alternativen, Quantifizierern und g/i/m/s/y. exec/test, lastIndex, match/matchAll/search/replace sowie RegExp-split und wörtliche String-Ersetzung sind integriert. i ist auf ASCII begrenzt; Unicode-Flags, Lookarounds, Rückreferenzen, benannte Gruppen und replaceAll bleiben offen. [API, Grenzen und Abnahme](docs/compiler/swift-regexp-018.de-DE.md). Installation: `npm install --save-dev --save-exact gulp-mu-js2xxl@0.18.0`.

## Direkte Swift-Klassen und Closures 0.17.0

ConvertClass unterstützt vorbereitete Instanzklassen; direkte Swift-Methoden können Closures mit gemeinsamen veränderlichen Captures und explizitem this erzeugen. Array-Prädikate, Methodenbindung und Schleifenbindungen sind durch native Vergleiche geprüft. ARC bleibt auf azyklische Zustände begrenzt; Einfache Vererbung, super, statische Mitglieder und Getter sind jetzt enthalten; Setter, statische Blöcke, Instanzfelder, private und berechnete Mitglieder sowie Symbol-/Objektschlüssel sind ebenfalls enthalten. Synchrone Iterator-, hasInstance-, toStringTag-, isConcatSpreadable- und split-Protokolle sowie eigene match/matchAll/replace/search-Hooks werden ausgewertet. Der 0.18-Ausbau ergänzt Engine und Fallbacks innerhalb eines begrenzten Vertrags. [API, Beispiele und Grenzen](docs/compiler/swift-objects-017.de-DE.md). Paketversion: 0.17.0.

## Direkte Swift-Ausgabe 0.16.0

`ConvertMethodSource(..., {target: 'swift'})` erzeugt erstmals direkt Swift für annotierte Methoden mit skalaren Werten, UTF-16-Strings und Collections. `SwiftRuntimeSource` liefert die passende Swift-Laufzeit. Numerik, Bool, Kontrollfluss, 32-Bit-Operationen, rohe UTF-16-Codeeinheiten und azyklische Referenz-Collections sind enthalten; Klassen und Closures noch nicht. Die vorhandene Swift-Anbindung über Rust bleibt separat erhalten. [Beispiele und Grenzen](docs/compiler/swift-direct-016.de-DE.md). Installation: `npm install --save-dev --save-exact gulp-mu-js2xxl@0.16.0`.

Rust/WASM korrigiert im dynamischen Kompatibilitätspfad optionale Array-Prädikataufrufe, eigene `.length`-Eigenschaften und Array-`reverse` mit Referenz- und Lückenerhalt. `npm run verify:rust-corrections` vergleicht generierte Rust- und WASM-Ausführung mit JavaScript; das ersetzt keine vollständige Spielabnahme.

## Korrekturen und gemeinsame Grundlage 0.15.0

Rust/WASM erhält korrekte Präsenz bedingter Instanzeigenschaften, direkten SyntaxError-Throw und dynamischen `.size`-Zugriff sowie Array.unshift. Python-/Swift-/Go-Anbindungen übertragen UTF-16 blockweise; ABI-1-Skalarfunktionen bleiben erhalten. Zielmatrix und `verify:targets` unterscheiden geprüfte, offene und nicht unterstützte Funktionen. [Vertrag, Beispiele und Grenzen](docs/compiler/core-foundation-015.de-DE.md). Installation: `npm install --save-dev --save-exact gulp-mu-js2xxl@0.16.0`.

## Swift-/Go-Anbindungen 0.14.0

`GenerateSwiftBindings` und `GenerateGoBindings` ergänzen synchrone native Hostfassaden über dem Rust-Kern. Explizite Referenzen, JSON-Kopien, verlustfreies UTF-16 und binär64; Swift ist threadgebunden, Go serialisiert Aufrufe auf einem festen OS-Workerthread. Keine neuen Sprach-Emitter. [Buildbeispiele, Lebensdauer und Plattformgrenzen](docs/compiler/swift-go-014.de-DE.md). Installation: `npm install --save-dev --save-exact gulp-mu-js2xxl@0.16.0`.

## Kotlin-/Python-Anbindungen und TypeScript 0.13.0

Der neue Einstieg `gulp-mu-js2xxl/bindings` erzeugt eine Kotlin/JVM-Fassade über dem Java-Ziel sowie eine Python-ctypes-Anbindung an native Rust-Kerne. Alle sieben öffentlichen Einstiege enthalten TypeScript-Deklarationen. Es sind Hostanbindungen und API-Typen, keine zusätzlichen Quelltextemitter. [Beispiele, Builds, Lebensdauer und Grenzen](docs/compiler/host-bindings-013.de-DE.md). Installation: `npm install --save-dev --save-exact gulp-mu-js2xxl@0.16.0`.

## Gemeinsamer Kernvertrag 0.12.0

Der zusätzliche Opt-in `rustDynamicValues: true` deckt dynamische String-/Arrayformen, JSON-Speicherstände, begrenzte RegExp-Literale, geprüfte i128-BigInt-Arithmetik und WeakMap ab. Die Standardverträge bleiben erhalten. JSON-Hostfehler können ohne Instanzverlust behandelt werden. Umfang und Grenzen sind im verlinkten Rust/WASM-Vertrag beschrieben.

Rust/WASM ergänzt außerdem geordnete Map/Set, Daten-Deskriptoren, vorbereitete Vererbung/Getter und optional besitzende Closures. [APIs, Tests und offene Vollkerngrenzen](docs/compiler/rust-extended-012.de-DE.md). Hinzu kommen explizite Zyklusbereinigung, Callbackmuster, Object-Spread, Uint16Array und Klassenidentität.

Der C#/C++-Referenzwertpfad unterstützt zusätzlich switch, Dictionary-for-in, Inline-Casts, native Zielblöcke und Zuweisungen an bekannte Klassenfelder.

Java/JVM unterstützt jetzt den begrenzten Vertrag für typisierte Muster, lokale Arrow-Aufrufe, map, includes und Spread-push aus Rust/WASM. Gemeinsame Syntaxprüfungen und ausführbare Fälle sichern den Abgleich. C#/C++ behalten ihre bisherigen Verträge; die Abschnitte oben beschreiben die inzwischen ergänzten Hostanbindungen. [Umfang und Zielmatrix](docs/compiler/multi-target-core.de-DE.md). Installiere `gulp-mu-js2xxl@0.16.0` mit exakter Version.

## Rust/WASM-Kernsprache und HTTP-Loader 0.11.0

Ergänzt begrenzte typisierte Destrukturierung, synchrone lokale Arrow-Aufrufe, map, includes und Spread bei push im Rust/WASM-Kompatibilitätspfad. Der Browserloader unterscheidet kodierte HTTP-Content-Length von dekodierten Bytegrenzen. Die bisherigen Java-, C#- und C++-Syntaxverträge bleiben unverändert. [Verträge, Beispiele und Abnahme](docs/compiler/rust-core-011.de-DE.md). gulp-mu-js2xxl@0.16.0 mit exakter Version installieren.

## Java/JVM 0.10.0

Ergänzt `target: 'java'` für ConvertMethodSource/ConvertClass und den zusätzlichen Export `JavaRuntimeSource`. Der begrenzte annotierte Methoden-/Klassen-/Collection-Vertrag läuft damit auch auf Java 17+, einschließlich der Erweiterungen aus 0.9.0. Generierte Mitglieder gehören in eine umgebende Java-Klasse mit MuJs.java. `gulp-mu-js2xxl@0.16.0` mit exakter Version installieren oder das passende lokale Archiv testen. [Einstieg, APIs, Grenzen und JVM-Abnahme](docs/compiler/java-jvm.de-DE.md).

## Rust/Wasm 0.9.0

Ergänzt typisiertes for-of, optionale Zugriffe/Aufrufe, Nullish-Coalescing, Object.assign für Datenfelder, synchrone some/filter-Arrow-Prädikate mit Captures und Number-Potenzen. Der getrennte Einstieg `/class` bereitet annotierte ES-Basisklassen für ConvertClass einschließlich Konstruktorlogik vor. Methodengruppen verwenden `rustCompatibility: true`. Noch nicht in npm 0.8.0 enthalten. [Verträge, Grenzen und lokale Abnahme](docs/compiler/rust-language-090.de-DE.md).

## Allgemeine Dateiverschlüsselung ab 0.8.0

Version 0.8.0 ergänzt getrennte Einstiege `/package`, `/node` und `/browser`. Sie verschlüsseln beliebige Bytes und erlauben Klartext-Anwenderdateien nur ausdrücklich. Konverter-Exporte bleiben unverändert. [API, Beispiele und Formatvertrag](docs/compiler/encrypted-packages.de-DE.md).

## Deutsch

## Migration von µJS2CS

Version 0.7.0 führt `gulp-mu-js2cs` als `gulp-mu-js2xxl` weiter. Projekt und Repository heißen `microJS2XXL`. Konvertierungsregeln und die sieben öffentlichen Exporte bleiben gegenüber 0.6.0 unverändert; C# bleibt neben den bestehenden C++20- und Rust/WebAssembly-Pfaden unterstützt.

```sh
npm uninstall gulp-mu-js2cs
npm install --save-dev --save-exact gulp-mu-js2xxl@0.16.0
```

Imports im Anwendungscode und in `gulpfile.mjs` auf `import { ConvertMethodSource } from 'gulp-mu-js2xxl';` umstellen. `ConvertMethod`, `ConvertMethodSource`, `ConvertClass`, `SelectSource` und die Runtime-Quellpfade behalten Namen und Signaturen. `//@CS:`, kompatible `//@UCS:`-Metadaten und die annotierte/strukturierte Übergabe von µBuildFilter bleiben erhalten. Es gab keine eigene Paket-CLI; vorhandene Gulp-Tasknamen bleiben verfügbar. Frühere Versionen von `gulp-mu-js2cs` bleiben als separates Paket verfügbar; die Installation des neuen Namens leitet alte Imports nicht automatisch um. Für isolierte Archivtests kann auch das passende Archiv `gulp-mu-js2xxl-0.14.0.tgz` installiert werden.

## µLib-Unterstützung und typische Aufgaben

[µLib™ (microLib)](https://github.com/mamekudz/microLib) ist die zugehörige modulare JavaScript-Bibliothek. µJS2XXL verarbeitet einzelne annotierte Methoden innerhalb seines dokumentierten JavaScript-Teilumfangs, auch aus einer auf µLib basierenden Anwendung. Die gesamte µLib wird weder importiert noch mitgeliefert oder automatisch portiert. DOM, GUI, Audio, Browserdienste und eigene Prototyphelfer benötigen Zielimplementierungen oder unterstützte Anpassungen. Diagnosen verwenden einen installierten `String.prototype.i18xTrans`-Hook, sonst den englischen Fallback. Das bedeutet weder Unterstützung jeder µLib/i18x-API-Schreibweise noch eine Freigabe zur Verwendung von µLib.

Für Aufgaben wie gemeinsame JavaScript-Berechnungen in .NET, C++20-Methodengenerierung, Übersetzung zusammengesetzter Modellklassen oder den Vergleich nativer Rust-/WebAssembly-Ergebnisse mit JavaScript dient annotierter Methodentext als Eingabe. C# ist das Standardziel; `target: 'cpp'`, `'rust'` oder `'wasm'` wählen die anderen bestehenden Pfade. Rust/Wasm liefern Rust-Quelltext zur Kompilierung mit rustc. µVary liefert Klassenartefakte; µBuildFilter kann Varianten auswählen und dabei Metadaten erhalten. Plattformdienste und nicht unterstütztes JavaScript bleiben Aufgabe der Zielanwendung.

## Rust und WebAssembly

**Version 0.6.0 übernimmt den annotierten Methoden-/Klassenvertrag einschließlich Collections.** Rust und Wasm unterstützen Schleifen, Zuweisungen, 32-Bit-Operationen, UTF-16-Strings, Arrays/verschachtelte Arrays, Listen, Dictionaries, Queue/Stack sowie µVary-Klassen mit Feldern, statischen Mitgliedern, gebundenen Callbacks und Standardargumenten. Das bisherige Paket gulp-mu-js2cs erhielt diesen Umfang mit 0.6.0.

`ConvertMethodSource(name, source, {target: 'rust'})` und `{target: 'wasm'}` liefern **Rust-Quelltext**. rustc erzeugt daraus die native Ausgabe bzw. WebAssembly. Auch `ConvertClass` akzeptiert beide Ziele. Für Klassen/Collections die mitgelieferte `RustRuntimeSource` einmal einbinden; zusammengehörige aufrufende Methoden einheitlich mit `rustCompatibility: true` erzeugen. Native Referenzen verwenden geteilte `mu_js::Value`-Handles, Wasm geprüfte u32-Handles mit expliziter Freigabe. Text-API und C#/C++-ABI bleiben erhalten.

Natives Rust und echtes Wasm in Node bestehen jeweils **sechs Millionen sfc32-Ausgaben gegen JavaScript**, verteilt auf skalaren und gemeinsamen Arrayzustand, den vollständigen Numerikkorpus mit 5.847 Fällen, 51 Collectionfälle, Klassen-/Kompositions-/Lebensdauertests und weitere Kontrollfluss-/ABI-Tests. Ausführen mit `npm run verify:rust-all`. [Vollständiger Umfang, Beispiele, Ownership, Fehler und Abnahme](docs/compiler/rust-compatibility.de-DE.md).

Der Konverter bleibt begrenzt: allgemeine Closures, Async, dynamische Prototypen, beliebige zyklische Heaps und automatische Browser-/Engineadapter gehören nicht zum Vertrag. Transzendente Math-Funktionen versprechen keine Bitgleichheit auf jedem Host. Browser-, Apple-/Unity- und Performanceabnahme bleiben offen.

**Version 0.5.3:** Bitzuweisungen (`&=`, `|=`, `^=`) auf typisierten `double`-/`int`-Bezeichnern erhalten JS-Konvertierung und Auswertungsreihenfolge. Berechnete numerische Array-/Listenindizes werden in C# und C++ auf int32 geprüft; Dictionary-Schlüssel bleiben unverändert. Brüche und nichtendliche Indizes werden abgelehnt statt abgeschnitten. Siehe [Numerikvertrag und native Tests](docs/compiler/numeric-semantics.de-DE.md). Das veröffentlichte Paket 0.5.2 enthält diese Änderungen noch nicht.

**Version 0.5.2:** Shift-Zuweisungen (`<<=`, `>>=`, `>>>=`) auf typisierten `double`-/`int`-Bezeichnern erhalten jetzt JS-Zahlenkonvertierung und Auswertungsreihenfolge. Array-/Property-Ziele werden ausdrücklich abgelehnt. Siehe [Numerikvertrag](docs/compiler/numeric-semantics.de-DE.md). Das frühere Archiv 0.5.1 enthält diese Korrektur nicht.

Version 0.5.1 ergänzt einen begrenzten ToInt32-Schnellpfad ohne API-/ABI-Wechsel gegenüber 0.5.0. Native Numerik- und Arrayregressionen bestehen in C#, MSVC und GCC; siehe [Numeriknachweis](docs/compiler/numeric-semantics.de-DE.md).


Verwende einen unterstützten Teil vorhandener JavaScript-Logik aus dem Browser auch in .NET oder einer nativen C++20-Anwendung. µJS2XXL erwartet **annotierten JavaScript-Methodentext** oder ein zusammengesetztes Klassenartefakt und liefert **C#- oder C++20-Quelltext**. Die gemeinsame Berechnung bleibt einmal gepflegt; Anwendung, Zieltypen und externe Dienste stellt das Zielprojekt. Eine vollständige JavaScript-Laufzeit wird nicht nachgebildet.

## Eine JavaScript-Quelle. Explizite Steuerung. C# und C++20.

Release 0.4.3 korrigierte C++-Arrayparameterkopien durch Vektorreferenzen. Die **Weiterentwicklung in 0.5.0** verwendet nun durchgängig gemeinsame Collection-Handles, einschließlich Listen, Dictionaries, Unterarrays, Aliasen, Feldern und Rückgaben. Parameterneubindung und null-Defaults sind unterstützt. Siehe [Arrayvertrag](docs/compiler/array-parameters.de-DE.md).

Alle 22 Befunde der Collectionprüfung sind in 0.5.0 behoben; 52 native Identitäts-/Lebensdauerfälle bestehen gegen JavaScript in C#, MSVC und GCC. **Erzeugte C++-Typen und ABI ändern sich** auf `mu_js::array<T>`, `mu_js::list<T>` und `mu_js::dictionary<K,V>`; native Aufrufer neu erzeugen/kompilieren und die passende Runtime verwenden. Text-APIs und C#-Typen bleiben erhalten. [Migration, Beispiel, Grenzen und Nachweise](docs/compiler/collection-references.de-DE.md). Die Apple-/Unity-Abnahme steht weiterhin aus.

**Comment-Driven Multi-Target Transpilation** beschreibt die Idee hinter µJS2XXL: Gemeinsame Logik bleibt als JavaScript ausführbar; Kommentare steuern ihre Übersetzung nach C# und C++20. Eine Annotation wie `/*#double*/` ist eine Anweisung an den Generator. JavaScript ignoriert den Kommentar und führt dieselbe Funktion weiterhin aus.

- **Eine ausführbare Referenz behalten.** Gemeinsame Berechnungen in JavaScript entwickeln und debuggen, dann die erzeugten nativen Implementierungen mit dieser Quelle vergleichen.
- **Zielentscheidungen sichtbar machen.** Native Typen und unterstützte Methodenabbildungen direkt bei der Logik festlegen; ausgewählte native C#- oder C++-Blöcke ergänzen, wenn eine Plattform eine eigene Implementierung benötigt.
- **Variable Objekte für mehrere Ziele erzeugen.** Modellkomposition mit µVary, Buildvarianten mit µBuildFilter und Methoden-/Klassenerzeugung mit µJS2XXL in einer automatisierten Node.js- oder Gulp-Pipeline verbinden.
- **Coding-Agenten eine gemeinsame Arbeitsgrundlage geben.** Eine KI kann gemeinsame Logik, explizite Annotationen und Zielausnahmen zusammen bearbeiten. Native Tests machen Änderungen sprachübergreifend prüfbar. Das kann doppelte Pflege reduzieren; ein gemessener Produktivitätsvorteil wird daraus nicht abgeleitet.

C#- und C++20-Erzeugung sind für den dokumentierten Teilumfang bereits implementiert. Rust und WebAssembly unterstützen lokal zusätzlich die oben beschriebene Klassen-/Collection-Erweiterung; siehe [Umfang, ABI und ausführbares Beispiel](docs/compiler/rust-wasm.de-DE.md). Native Blöcke unterstützt der Konverter selbst; der optionale BuildFilter ergänzt Buildauswahl und erhält die Annotationen bei der Vorverarbeitung.

## Aufgabe, Plattformen und Nachweis

| Ebene | Umfang | Nachweis / Grenze |
| --- | --- | --- |
| Build-Host | Node.js 20+, ohne IDE nutzbar | Frische Paketbeispiele unter Windows x64; kein neuer macOS-/Linux-Hostlauf |
| Ein-/Ausgabe | Annotiertes JavaScript → C#-/C++20-Methoden und Klassen | npm 0.3.0; Typmarker vor der Konvertierung erhalten |
| Ausführung | JS-Vergleich mit .NET 10 und MSVC C++20 `/fp:strict` | Native Regressionen; lokal in 0.3.1 zusätzlich 3 × 1.000.000 sfc32-Ausgaben mit .NET, MSVC und GCC/UBSan; siehe [Abnahme](docs/compiler/numeric-semantics.de-DE.md) |
| Engines / weitere Ziele | Unity, Unreal, Android, iOS, Konsolen, Rust, Wasm | Kein vollständiger Engine-/Mobile-Port belegt; Rust/Wasm-Methoden, Klassen und Collections separat geprüft |

## Automatische Übersetzung: Schnellstart

```sh
npm install --save-dev --save-exact gulp-mu-js2xxl@0.16.0
```

```javascript
// quickstart.mjs - run with node quickstart.mjs
import { ConvertMethodSource } from 'gulp-mu-js2xxl';

function Root(/*#double*/value)/*#double*/ {
    return Math.sqrt(value);
}
console.log(Root(9)); // JavaScript: 3
console.log(ConvertMethodSource('Root', Root.toString()));
console.log(ConvertMethodSource('Root', Root.toString(), { target: 'cpp' }));
```

```csharp
public double Root(double value) {
return System.Math.Sqrt(value);
}
```

```cpp
double Root(double value) {
return std::sqrt(value);
}
```

Die Zielmethoden entstehen automatisch, ohne selbst geschriebene native Blöcke. C# benötigt eine umgebende Klasse, C++ hier `<cmath>`. Beide nativen Aufrufe sollen für 9 den Wert 3 liefern; Erzeugung allein ist kein Kompilierungsnachweis. Die später beschriebenen nativen `ONLY`-/`NEVER`-Blöcke sind ein gesonderter Ausweg mit selbst zu prüfendem Verhalten.

Für eine Methode genügt dieses Paket. `gulp-mu-build-filter@2.1.1` liefert bei Buildvarianten erhaltenen Text (`annotated-v1`) oder ein `structured-v1`-Quellartefakt an `ConvertMethodSource`. `gulp-mu-vary@0.3.1` liefert für vererbte Modelle ein `ClassArtifact` an `ConvertClass`. Die strukturierte Herkunft ist methodengenau, keine tokenexakte Ziel-Source-Map. Kommentare erst nach den Annotationen auswertenden Stufen bereinigen.

## Verwandte Ansätze und der Schwerpunkt von µJS2XXL

Typisierung durch Kommentare und die Übersetzung von JavaScript haben etablierte Vorläufer. Entscheidend ist, was die Kommentare steuern und welche Ergebnisse das Werkzeug erzeugt:

| Ansatz | Dokumentierter Schwerpunkt |
| --- | --- |
| [Buildless TypeScript](https://github.com/theScottyJam/BuildlessTypeScript) | TypeScript-Syntax in Kommentaren bei unmittelbar ausführbarem JavaScript |
| [JSDoc](https://jsdoc.app/tags-type) | Typbeschreibungen in JavaScript-Dokumentationskommentaren |
| [Closure Compiler](https://developers.google.com/closure/compiler) | JavaScript-Analyse, Typprüfung und optimierte JavaScript-Ausgabe |
| [js2cpp](https://github.com/fabiosantoscode/js2cpp) | Experimentelle JavaScript-nach-C++-Konvertierung mit Typinferenz durch Tern |
| [ts2c](https://github.com/andrei-markeev/ts2c) | JavaScript-/TypeScript-nach-C-Konvertierung |
| [NectarJS / estree-cpp](https://github.com/NectarJS/estree-cpp/blob/master/README.md) | C++-Erzeugung aus einem ECMAScript-AST mit dynamischem Werte-Wrapper |
| [asm.js](https://developer.mozilla.org/en-US/docs/Games/Tools/asm.js) | Eingeschränkter, optimierbarer JavaScript-Teilumfang mit typisierten Zahlenoperationen |
| **µJS2XXL** | **Ausführbares JavaScript, explizite Konvertierungsannotation, ausgewählte native Blöcke und C#-/C++20-Erzeugung in einem Arbeitsablauf** |

µJS2XXL verbindet diese Fähigkeiten für gemeinsame Anwendungs- und Spiellogik mit einer ausführbaren JavaScript-Referenz und nativen Vergleichstests. Das ist die Positionierung des Projekts, keine Behauptung belegter weltweiter Einzigartigkeit oder vollständiger Kompatibilität mit den anderen Werkzeugen.


µJS2XXL erzeugt C# aus annotierten JavaScript-Funktionen. Installiere das Paket mit Node.js ab Version 20:

```sh
npm install --save-dev --save-exact gulp-mu-js2xxl@0.16.0
```

µJS2XXL konvertiert einen unterstützten annotierten JavaScript-Teilumfang; eine Unity-Anbindung benötigt ein eigenes Zielprojekt und eigene Prüfungen. Version 0.1.0 exportiert einzelne Methoden mit einem begrenzten gemeinsamen Sprachumfang.

`ConvertMethod(name, funktion)` liefert den C#-Quelltext einer öffentlichen Instanzmethode. Übergib eine gewöhnliche Funktion vor der Minifizierung. Parameter benötigen einen Typmarker wie `/*#int*/_value`. Der Rückgabetyp steht hinter der Parameterliste und ist standardmäßig `void`. Verwende für C# gültige Namen und Typen. Einfache Typnamen, qualifizierte Typen und Arrays werden unterstützt.

Beispiel für `game/Meter.mjs`

```javascript
export function Meter() {}

Meter.prototype.Scale = function (/*#int*/_value)/*#int*/ {
    const /*#int*/factor = 2;
    return _value * factor;
};
```

Im `gulpfile.mjs` kann µGulp diesen exportierten Task aufrufen.

```javascript
import { writeFile } from "node:fs/promises";
import { ConvertMethod } from "gulp-mu-js2xxl";
import { Meter } from "./game/Meter.mjs";

export async function ExportMeter() {
    const method = ConvertMethod("Scale", Meter.prototype.Scale);
    await writeFile("Meter.cs", "public class Meter {\n" + method + "\n}\n");
}
```

Bei einer lokalen Deklaration wie `const /*#int*/factor = 2;` gibt der Kommentar den C#-Typ an. Daraus wird `int factor = 2;`. Einfache Rückgaben mit bekannten Namen, nichtnegativen Dezimalzahlen und `+`, `-` und `*` teilen denselben Methodenrumpf. Verwende eine Anweisung pro Zeile. Der Konverter führt keine C#-Typprüfung durch; kompiliere die Ausgabe im Zielprojekt.

Metadaten stehen alternativ auf eigenen Zeilen am Anfang des Funktionsrumpfs:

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

Verwende `//@CS:` für Methodenmetadaten. Die Schlüssel heißen `types` und `returnType`. Metadaten überschreiben Inline-Typmarker. Bei mehrfachen Angaben gilt der letzte Wert. Schlüssel dürfen JSON-Strings oder unquotierte Bezeichner sein. Werte folgen der JSON-Syntax.

Für Prototypmethoden aus mehreren Modulen rufst du `ConvertMethod` einzeln auf und ergänzt die umgebende C#-Klasse. Die Grundbeispiele verwenden ausschließlich `gulp-mu-js2xxl`. Das Handbuch zeigt zusätzlich die optionale Kombination mit `gulp-mu-build-filter`.

Das Handbuch zeigt an ausführbaren Funktionen, wie du Arraylängen, Quadratwurzeln, Listen, Warteschlangen, Stapel, Dictionaries und Zeichenketten in JavaScript und C# verwendest.

## Handbuch und Demo

[Handbuch (PDF)](docs/microJS2XXL-de.pdf) · [Handbuch (Word)](docs/microJS2XXL-de.docx)

Im geklonten Repository starten `npm ci` und `npm run demo` die Beispielkonvertierung. `npm test` prüft die API. `npm run verify:examples` erzeugt die C#-Prüfbeispiele; `dotnet run --project build/verification` kompiliert und führt sie mit dem .NET SDK aus. Für die optionale Filterprüfung setze `MU_BUILD_FILTER` auf den absoluten Pfad des lokal installierten Filter-Einstiegsmoduls.

`npm run docs:manual` baut beide Handbuchsprachen mit LibreOffice.

Die bearbeitbare Handbuchquelle liegt in `dev/docs/handbook/de-DE.src.docx`. Inhalt und Formatvorlagen dort in Word oder LibreOffice pflegen. Der Handbuch-Build aktualisiert die Verzeichnisse auf Arbeitskopien. Beim Übersetzen den letzten deutschen Vergleichsstand (`de-DE.docx`) mit der Quelle vergleichen, die Änderungen in `en-US.docx` übernehmen und danach den Vergleichsstand erneuern.

## Weiterentwicklung: C++, gemeinsame Architektur und Rust

Version 0.2.0 ergänzt `ConvertMethodSource` und `ConvertClass` für C# und Standard-C++20 sowie kleine mitgelieferte Kompatibilitätsbibliotheken. Erste gemeinsame Klassentests bestehen in beiden Zielsprachen. C++ ist noch in Entwicklung. Eine erste gemeinsame geprüfte IR verarbeitet reine `double`-/`bool`-Methoden für C# und C++20; vollständige JS-Semantik und Ownership-Analyse fehlen weiterhin. Rust und WebAssembly haben eine skalare und eine Klassen-/Collection-Implementierung; siehe den eigenen Abschnitt oben. Die bestehenden DOCX-/PDF-Handbücher beschreiben weiterhin die ConvertMethod-Basis aus 0.1.0; die mitgelieferte Dokumentation unter docs/compiler beschreibt die Erweiterungen in 0.2.0.

Paketname und bestehende API bleiben erhalten. µJS2Native ist nur eine langfristige Namensoption. Die [Roadmap](https://github.com/mamekudz/microJS2XXL/blob/main/ROADMAP.md), [Bestandsaufnahme](https://github.com/mamekudz/microJS2XXL/blob/main/docs/compiler/assessment.de-DE.md), [Kompatibilitätsmatrix mit Entwicklungsbeispielen](https://github.com/mamekudz/microJS2XXL/blob/main/docs/compiler/compatibility.de-DE.md) und [Wettbewerbsanalyse](https://github.com/mamekudz/microJS2XXL/blob/main/docs/compiler/competition.de-DE.md) unterscheiden Implementierung und Planung. `npm run verify:vary` erzeugt die neuen C#-/C++-Prüfprojekte; `npm run docs:planning` aktualisiert die Planungsdokumentation aus ihren deutschen Pflegequellen.

Die [Dokumentation zum ersten IR-Schritt](https://github.com/mamekudz/microJS2XXL/blob/main/docs/compiler/ir.de-DE.md) beschreibt Bindung, Typprüfung und die bewusst begrenzte Migration. Die API bleibt gleich:

```javascript
import { ConvertMethodSource } from "gulp-mu-js2xxl";
function Half(/*#double*/_value)/*#double*/ {
    const /*#double*/half = _value / 2;
    return half;
}
const cs = ConvertMethodSource("Half", Half.toString());
const cpp = ConvertMethodSource("Half", Half.toString(), { target: "cpp" });
// Beide Methoden liefern für 5.0 den Wert 2.5.
```

`npm run verify:ir` erzeugt C#- und C++20-Prüfprogramme mit 539 Vergleichen je Ziel gegen die ursprünglichen JavaScript-Funktionen. Ausführung: `dotnet run --project build/ir-cs`; die C++-Buildbefehle stehen in der IR-Dokumentation. Komplexere Methoden behalten zunächst ihren bestehenden Konvertierungspfad. Diese begrenzte IR ist Bestandteil von Version 0.2.0.

## 0.3.1 - release notes

- Add task-oriented package documentation with an executable JavaScript-to-C#/C++20 example and explicit platform evidence.
- Fix nested assignment grouping, Number arithmetic, unsigned right shift, remainder and Math edge cases. Extend the pure IR with floor/ceil/trunc/abs/sign/min/max.
- Verify three million sfc32 outputs against JavaScript with compiled C#, MSVC C++20 and GCC C++20 (UBSan). See [numeric acceptance](docs/compiler/numeric-semantics.de-DE.md).
- MIT license; the six public exports and text API remain unchanged.


## License

MIT, copyright (c) 2026 Meinolf Amekudzi. See [LICENSE](LICENSE).

## 0.4.0 - Rust / WebAssembly (historischer Releaseumfang)

`ConvertMethodSource(name, source, { target: "rust" })` liefert eine native Rust-Funktion. `{ target: "wasm" }` liefert Rust-Quelltext mit einer skalaren WebAssembly-Exporthülle; rustc erzeugt daraus ein echtes `.wasm`-Modul. Beide Ziele akzeptieren den reinen Number64/Boolean-IR-Teilumfang. Klassen, Mutationen und native Blöcke sind noch nicht unterstützt. [Befehle, ABI und Abnahme](docs/compiler/rust-wasm.de-DE.md): je 1.619 Vergleiche mit JavaScript sowie vier zusätzliche boolesche Wasm-ABI-Prüfungen bestanden. WebAssembly wurde in Node ausgeführt; eine Browserabnahme wird nicht behauptet.

## Release-Metadaten und geprüfte Kombinationen

[Release-Notizen](RELEASES.json) und [Migrationshinweise](RELEASE-NOTES.md), [exakt geprüfte Versionskombinationen](COMPATIBILITY.json) und [Wächter-/Paketierungsvertrag](RELEASE-NOTES.md). Die Laufzeit-APIs bleiben unverändert.

## Repository initialisieren

`npm run project:init` installiert die npm-Abhängigkeiten und lädt fehlende, fest versionierte Swift-/Rust-/Go-Toolchains für Ubuntu 24.04 x86_64 (unter Windows: WSL) nach. In µGulp steht derselbe Task unter Wartung bereit. `npm run project:doctor` prüft den vorhandenen Stand. Einzelheiten und weitere Compiler-Voraussetzungen: [Projekt-Init im Repository](https://github.com/mamekudz/microJS2XXL/blob/main/dev/PROJECT-INIT.md). Generierte Daten unter `build` werden nicht auf das NAS gespiegelt.

---

## Release history

English release notes generated from [RELEASES.json](RELEASES.json).

### 0.18.0

2026-12-30 19:21 UTC

- Begin bounded direct Swift RegExp execution and String protocol fallbacks with native differential tests.
- Implement bounded UTF-16 RegExp patterns, captures, g/i/m/s/y, exec/test, lastIndex, lazy matchAll, search, replacement callbacks/substitutions and RegExp split; preserve custom hooks and reject unsupported syntax/flags and excessive work explicitly.
- Remove the duplicate legacy NAS maintenance task and its npm script; retain the shared global NASBU entry point and its existing policy.
- Add repository initialization with npm install and pinned, checksum-verified native Swift/Rust/Go downloads; exclude generated build data and volatile dashboard controls from NAS mirroring.

### 0.17.0

2026-12-30 16:38 UTC

- Extend direct Swift output with prepared classes and owned closures with explicit acyclic captures and executable parity tests.
- Add shared mutable lexical cells, escaping arrow and anonymous closures, dynamic receivers, call/bind, per-iteration let captures and array callback methods to direct Swift.
- Preserve class identity, conditional own fields, typed field storage and non-enumerable shared methods; reject unsupported class shapes and cyclic ownership explicitly.
- Extend direct Swift prepared classes with single inheritance, lexical super, inherited static members, ordered static fields and receiver-aware getters; preserve own-property enumeration and inherited field checks.
- Add receiver-aware instance and static setters, lexical super writes and ordered static initialization blocks with isolated scopes to direct Swift; verify assignment results, descriptor masking and native JavaScript parity.
- Extend direct Swift with ordered instance fields, lexical private instance/static fields, methods and accessors with brand checks, and once-evaluated primitive computed class keys; preserve initialization order, own-property behavior and checked acyclic ownership.
- Add identity-preserving Symbol property keys, Symbol.for/keyFor/description and Symbol.toPrimitive to direct Swift; support object-to-key conversion with string-hint fallback, ordered own-symbol enumeration and JavaScript coercion timing.
- Extend direct Swift with synchronous Symbol.iterator, hasInstance, toStringTag, isConcatSpreadable and split protocols; preserve iterator method caching, close on break/return, Array.from fallback, sparse concat semantics and hook receivers.
- Direct Swift adds custom Symbol.match, Symbol.matchAll, Symbol.replace and Symbol.search dispatch with receiver identity, unchanged results and matchAll global-flag validation; built-in RegExp and non-hook fallbacks remain explicitly unsupported.

### 0.16.0

2026-12-30 15:29 UTC

- Add a bounded direct Swift scalar-method emitter and Swift runtime, independent of Rust and the existing native host bindings.
- Support checked double/int/uint/bool method contracts, scalar control flow and JavaScript 32-bit operations in direct Swift output; reject unsupported class, collection and closure inputs.
- Add native Swift differential tests, runtime rejection probes, TypeScript declarations and the swift-scalar target gate; document platform math tolerance and deferred Apple-device acceptance.
- Extend direct Swift output with raw UTF-16 strings, reference arrays and List/Queue/Stack/Dictionary contracts, ordered Map/Set, live iteration and checked acyclic ownership.
- Add native Swift collection differential tests for code units, sparse arrays, aliases, insertion order, numeric coercion and lifetime; reject cycles before mutation and preserve the existing scalar ABI.
- Fix Rust/Wasm optional array predicate calls, dynamic own length properties and in-place array reverse with identity and sparse entries preserved; add executable JavaScript parity regressions.

### 0.15.0

2026-12-30 14:48 UTC

- Correct Rust/Wasm conditional own-property creation, direct SyntaxError throws and dynamic size reads, with native and WebAssembly regression gates.
- Add explicit feature evidence states and a shared target gate runner that reports failed and unselected groups.
- Add bounded UTF-16 block transfer to Python, Swift and Go native bindings, retaining scalar ABI functions and Python legacy fallback.
- Support Rust/WASM Array.unshift with ordered variadic insertion, length results, sparse arrays and shared references; add native/WASM regression coverage.

### 0.14.0

2026-12-30 14:19 UTC

- Add GenerateSwiftBindings and GenerateGoBindings with shared Rust generation, a C header, Swift module map and TypeScript declarations.
- Preserve binary64 and raw UTF-16 values, JSON copies and explicit native references with cycle collection; Swift is thread-affine and Go serializes calls on a locked OS-thread worker.
- Add real Swift/Go native acceptance with shared semantic and RNG cases, ownership and error checks, cycles and Go race detection; document platform and transport limits.

### 0.13.0

2026-12-30 13:48 UTC

- Add Kotlin/JVM and native Python integration generators plus TypeScript declarations for public package entry points.

### 0.12.0

2026-12-30 11:21 UTC

- Add shared core-language contracts and extend Java/JVM with typed patterns, bounded local calls and sequence operations.
- Add opt-in C#/C++ checked reference-value lowering for the shared core contract while preserving the existing static ABI.
- Extend the C#/C++ reference path with switch and ordered dictionary for-in, including nested control flow and lexical initialization checks.
- Extend Rust/Wasm with ordered Map/Set iteration, reduce, comparator sort, for-of patterns and data property descriptors.
- Add explicit base-class preparation, getters and opt-in owned Rust closures with shared lexical captures; document remaining full-game conversion boundaries.
- Add cooperative Rust/Wasm cycle collection for registered state graphs and traced closure environments, preserving live host handles.
- Extend Rust/Wasm with callback parameter patterns, object spread, hypot/atan2, Uint16Array state storage, prepared class identity and safe pre-super preparation.
- Add opt-in Rust/Wasm dynamic values, UTF-16 string operations, sparse value arrays, unsigned typed sequences and explicit host function/random bindings.
- Add bounded JSON save-state parsing/stringification with recoverable Wasm host errors, literal RegExp matching, checked i128 BigInt arithmetic and ephemeron-aware WeakMap collection.

### 0.11.0

2026-12-30 10:57 UTC

- Extend the Rust/Wasm compatibility path with typed destructuring, synchronous local calls, map, spread push and includes.
- Respect HTTP content encoding in browser loader preflight limits while retaining decoded-stream and package limits.

### 0.10.0

2026-12-30 00:55 UTC

- Add an annotated Java/JVM target with checked reference values, methods, classes, collections and native compiler acceptance.
- Add Java host bindings, native JAVA variants and JVM acceptance against shared JavaScript reference fixtures and six million RNG outputs.

### 0.9.0

2026-12-29 22:48 UTC

- Extend annotated Rust/Wasm conversion with sequence iteration, optional chains, nullish coalescing, synchronous predicates, checked object assignment and Number exponentiation.
- Support executable annotated class preparation and constructor control flow; validate generated native Rust and WebAssembly against JavaScript.

### 0.8.0

2026-12-29 22:07 UTC

- Add content-independent authenticated file packaging, Node file adapters and a separate browser loader with explicit plaintext policy.
- Document the package format, explicit plaintext policy, key handling and browser integration in the API guide and German and English manuals.

### 0.7.0

2026-12-29 21:17 UTC

- Rename the product to ÂµJS2XXL and migrate the npm package from gulp-mu-js2cs to gulp-mu-js2xxl without changing conversion rules or public exports.
- Update installation, project paths, manuals and multi-target documentation, including ÂµLib support and existing CS/UCS metadata compatibility.
- Limit the npm test command to the current test suite so archived build worktrees are not executed as active tests.

### 0.6.0

2026-12-26 18:37 UTC

- Extend Rust and WebAssembly conversion with annotated classes, shared collections, UTF-16 strings, bound callbacks and checked host handles.
- Preserve the scalar Rust path and existing C# and C++ interfaces; add the RustRuntimeSource export and native archive acceptance tests.
- Correct README character encoding and include the English release history; document migration, ownership and platform limits.
- Apply declared parameter types to arithmetic arguments of known class methods in C# and C++; preserve checked integer conversion.
- Compile the isolated archive-consumer C# smoke test with an explicit source list, excluding installed package fixtures.

### 0.5.3

2026-12-25 14:00 UTC

- Preserve JavaScript coercion and single evaluation for compound bitwise assignments on typed numeric identifiers.
- Check computed numeric array and list indices at native access boundaries while preserving dictionary keys.
- Verify native bitwise and index regressions against JavaScript, including nested arrays and invalid numeric indices.

### 0.5.2

2026-12-25 13:02 UTC

- Preserve JavaScript coercion, evaluation order and expression values for compound shifts on typed numeric identifiers.
- Reject unsupported compound-shift destinations and verify native numeric regressions against JavaScript.

### 0.5.1

2026-12-24 12:05 UTC

- Speed up guarded C++20 ToInt32 conversions while retaining the fallback for large and non-finite values.
- Add binary64 conversion boundary coverage and verify native numeric and array results against JavaScript.

### 0.5.0

2026-12-24 11:25 UTC

- Use shared C++ array, list and dictionary handles to preserve aliases, nested collection lifetime, returns, field references and object identity.
- Change generated C++ collection types and ABI; regenerate native callers and use the matching runtime header. JavaScript text APIs and C# types remain unchanged.
- Add native identity and lifetime regressions, null and bounds guards, migration documentation and reproducible test fixtures.

### 0.4.3

2026-12-24 10:52 UTC

- Pass C++ array parameters by reference, including generated class callbacks, while preserving explicit type mappings.
- Diagnose unsupported array parameter rebinding and defaults; add JavaScript, C# and C++ native regression coverage.

### 0.4.2

2026-12-23 08:49 UTC

- Restore the six-field release history format, record dates to the minute and validate every entry in the npm archive.
- Move migration guidance to RELEASE-NOTES.md.

### 0.4.1

2026-12-22 19:38 UTC

- Include the release history and tested package combinations in the npm archive.
- Check archive contents before packaging and publication.

### 0.4.0

2026-12-22 08:59 UTC

- Add Rust and WebAssembly targets for verified pure Number64/Boolean methods through ConvertMethodSource.
- Generate self-contained Rust source and a scalar WebAssembly export ABI, with native and compiled Wasm comparisons against JavaScript.
- Reject unsupported class artifacts, effects and native blocks explicitly; retain existing C#/C++ APIs.

### 0.3.1

2026-12-21 17:59 UTC

- Add task-oriented package documentation with an executable JavaScript-to-C#/C++20 example and explicit platform evidence.
- Preserve nested assignment grouping and Number arithmetic before explicit 32-bit coercion; support unsigned right shift.
- Correct remainder, min, max and sign semantics; extend the pure IR with floor, ceil, trunc, abs, sign, min and max.
- Add native JavaScript comparison tests including three million sfc32 outputs and checked int storage.
- License the package and bundled compatibility runtimes under MIT; retain the six public exports.

### 0.3.0

2026-12-21 17:01 UTC

- Accept structured source artifacts and expose method-level source provenance
- Remove proven redundant native fallbacks and annotate unused C++ parameters

### 0.2.0

2026-12-21 16:40 UTC

- Add annotated source and composed class conversion for C# and standard C++20
- Add bundled runtime helpers and a checked shared IR for pure scalar methods
- Align target selection and verify generated code against JavaScript reference results
- Document supported compiler subsets, migration boundaries and examples

### 0.1.0

2026-11-26 17:53 UTC

- First public release of the annotated JavaScript to C# method converter
- CS metadata for method return and variable types
- Bilingual npm user manual with worked JavaScript and C# examples
