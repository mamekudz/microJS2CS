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
