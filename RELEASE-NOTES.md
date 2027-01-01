## 1.1.0 — Direct PHP output and module initialization

- Generate PHP 8.4 source from supported JavaScript and TypeScript with `gulp-mu-js2xxl/compiler`. Include `MuScalar.php` once. Chapter 35 of each manual shows how to generate a calculation and render a two-column receipt.
- Use the PHP event loop for promises, timers and asynchronous iterators. Network access requires explicit host configuration. Asynchronous HTTP requires cURL with asynchronous DNS. The optional live layout helper uses Node.js and Chromium. Capturing a PNG waits for the browser.
- Python, Kotlin and Go now support ordered initialization across modules, more callback signatures and nonnumeric Map values. Type-only imports do not initialize modules.
- The shipping example still checks nine targets. The PHP examples are tested separately.

## 1.0.0 — Direct output for nine targets and TypeScript input

µJS2XXL now generates Python, Kotlin and Go source directly alongside C#, C++20, Rust, WebAssembly via Rust, Java and Swift. The compiler accepts annotated JavaScript and a checked subset of TypeScript. Existing host bindings remain available.

- Use `gulp-mu-js2xxl/compiler` to generate method fragments. Python, Kotlin and Go support named imports between declaration-only modules, bounded closures, prepared JavaScript classes and collections.
- Try the shipping example with `node node_modules/gulp-mu-js2xxl/examples/shipping/generate.mjs`. Its eleven test cases run on all nine targets with the corresponding toolchains.
- The README and all eight DOCX and PDF manuals now cover direct output, TypeScript input and the shipping example in chapter 34.

Language support varies by target. See the [target matrix](https://github.com/mamekudz/microJS2XXL/blob/v1.0.0/TARGETS.json) and the [shipping example](https://github.com/mamekudz/microJS2XXL/tree/v1.0.0/examples/shipping).

## 0.18.2 — Eight-language documentation and current reference tables

Add complete README and handbook editions for all eight µGulp locales, keeping German authoritative and English first in README. Preserve executable examples and technical identifiers across translations. Use a light outline derived from the original logo alpha channel for readable README branding on dark backgrounds.

Replace historical version headings and unpublished-status text with feature-based guidance. Replace the old 0.1.0 reference column with current C# text-API mappings, explicit unsupported forms and external-library requirements. The older ConvertMethod function API is distinguished from ConvertMethodSource. Converter/runtime code is unchanged.

## 0.18.1 — Documentation, executable examples and translation workflow

Rebuild the package overview with a shared logo, language navigation and complete English/German sections. Replace duplicated historical fragments with links to the release history. Add executable C#, Swift, WebAssembly, encrypted-byte and plaintext-user-file examples, with five practical recipes in both manuals. German source files and reviewed baselines drive differential translation reports for README, handbook, initialization guide and existing German technical guides. README, handbook and initialization guide are available in German and English, with English displayed first in README; technical guides remain German. All eight µGulp locales are configured for later translation. Converter and runtime code are unchanged from 0.18.0.

## 0.18.0 — Bounded direct Swift RegExp and string fallbacks

Adds a UTF-16 pattern engine, RegExp literals/construction, captures, greedy/lazy repetition, classes, g/i/m/s/y, lastIndex and exec/test. Integrates match, lazy matchAll, search, replacement callbacks/substitution patterns, literal string replacement and RegExp split. ASCII-only ignore-case and explicit pattern/work limits; no Unicode flags, lookarounds, backreferences, named groups, replaceAll or general species/prototype overrides. [Contract](docs/compiler/swift-regexp-018.de-DE.md).

## 0.17.0 — Direct Swift instance classes and owned closures

Add prepared instance-class factories, dynamic method receivers, shared mutable captures, escaping anonymous/arrow closures and array callbacks. Per-iteration lexical bindings and explicit bind/call preserve bounded JavaScript behavior. Checked ARC graphs reject recursive/cyclic captures before storage. Single inheritance, lexical super, ordered static fields, inherited static members and receiver-aware getters are included through PrepareClassArtifact with target swift. Receiver-aware setters, ordered static blocks, instance fields, branded private members and once-evaluated computed keys with Symbol identity and object-to-key coercion are included. Synchronous iterator, hasInstance, toStringTag, isConcatSpreadable and split hooks preserve receiver and iteration-close behavior. Custom match/matchAll/replace/search hooks preserve receivers and raw results, including matchAll global-flag checks. Built-in RegExp and non-hook string fallbacks are not implemented. General prototypes and native host callback ownership remain outside this stage. Includes native differential and lifetime gates. [Contract and examples](docs/compiler/swift-objects-017.de-DE.md).

## 0.16.0 — Direct Swift output and Rust/Wasm corrections

Adds target swift and SwiftRuntimeSource for annotated scalar methods, checked numeric storage, JavaScript 32-bit operations and control flow. Uses a Swift-only companion runtime; existing Swift/Rust bindings and encryption APIs remain separate. Adds raw UTF-16 strings, reference arrays and List/Queue/Stack/Dictionary contracts, ordered Map/Set and live iteration. Cycles are rejected before storage; classes, callbacks and Apple-device acceptance remain open. Includes native differential and rejection gates. [Scope and examples](docs/compiler/swift-direct-016.de-DE.md).

Rust/Wasm: optional chains can resolve array predicate methods, including find and some, through the runtime. Dynamic `.length` reads respect ordinary own properties (including zero, null and missing values). Array reverse mutates the original array and returns its identity, preserving sparse slots; reversing a copied Map iterator leaves Map order unchanged. Run `npm run verify:rust-corrections` for JavaScript comparisons against native Rust and actual generated WebAssembly, including the 0.15.0 regressions. Requires the compatibility, closures and dynamic-values options used by the fixtures. This is converter acceptance, not full-game/browser acceptance. Generic array-like prototype borrowing and dynamically installed accessor descriptors remain outside this correction; prepared class getters retain support.

## 0.15.0 — Property correctness and host transport

Fix Rust/Wasm conditional own-property creation, direct SyntaxError throws, dynamic size reads and Array.unshift. Add a shared target gate runner and explicit feature evidence matrix. Python, Swift and Go gain bounded UTF-16 block transport with caller-owned buffers; legacy scalar ABI remains available. No encryption changes or new language emitters. [Contract and limits](docs/compiler/core-foundation-015.de-DE.md).

## 0.14.0 — Swift/Go native host bindings

Adds GenerateSwiftBindings and GenerateGoBindings through /bindings, sharing native Rust generation with Python. Swift uses a C module and explicit thread-affine handles; Go uses cgo and a serialized worker locked to one OS thread. Both preserve binary64 and raw UTF-16, support JSON copies and explicit native ownership. No new source emitters or Apple-device acceptance. [Build examples and limits](docs/compiler/swift-go-014.de-DE.md).

## 0.13.0 — Host bindings and API declarations

Adds GenerateJvmBindings and GeneratePythonBindings through /bindings: Kotlin/JVM consumes generated Java and MuJs.Value; Python uses a generated Rust cdylib through a pointer-free ctypes transport with explicit native references, thread affinity and recoverable operation errors. TypeScript ESM declarations cover all seven public entry points with NodeNext/Bundler resolution. No new source emitter, Python callbacks, automatic compilation or cross-language encryption implementation. [Build examples and limits](docs/compiler/host-bindings-013.de-DE.md).

## 0.12.0 — Shared core and Rust/Wasm data contracts

Adds opt-in dynamic Rust/Wasm values, sparse arrays, UTF-16 string operations, JSON save states with recoverable host errors, bounded literal RegExp, checked i128 BigInt arithmetic and ephemeron-aware WeakMap. The eleven Rust/Wasm gates include data and lifetime checks. Complete gameplay, browser adapters and replay acceptance remain consumer responsibilities. [Contracts and explicit limits](docs/compiler/rust-extended-012.de-DE.md).

Adds cooperative cycle collection for registered Rust/Wasm state and traced closures, callback parameter patterns, object spread, hypot/atan2, bounded Uint16Array storage, prepared class identity and pre-super preparation. Hosts explicitly collect at lifecycle boundaries; opaque native callback cycles and complete game integration remain outside this acceptance. [Runtime APIs and limits](docs/compiler/rust-extended-012.de-DE.md).

Adds switch/for-in and further C#/C++ reference contracts, plus Rust/Wasm ordered collections, descriptors, prepared inheritance/getters and opt-in owned closures. Complete consumer-game acceptance remains separate. [Extended contracts](docs/compiler/rust-extended-012.de-DE.md).

Extends Java/JVM with typed binding patterns, bounded local arrow calls, map, includes and spread push. Shares syntax validation and executable reference cases with Rust/WASM. TARGETS.json distinguishes implemented contracts from planned language integrations. C#/C++ add an opt-in checked reference-value path (`referenceCompatibility: true`) with companion runtimes from /reference and native parity gates. Default ABI and file encryption remain unchanged. [Contract](docs/compiler/multi-target-core.de-DE.md).

## 0.11.0 — Rust/Wasm core language and HTTP encoding

Adds typed destructuring, bounded synchronous local arrow calls, map, includes and spread push. Browser LoadBytes retains decoded-stream and package limits without comparing compressed Content-Length against decoded limits. Existing package framing and cryptography are unchanged. [Scope and acceptance](docs/compiler/rust-core-011.de-DE.md).

## 0.10.0 — Java/JVM

Adds target java for annotated methods, prepared/composed classes and shared collections, including the 0.9.0 language contract. JavaRuntimeSource supplies the companion Java 17 runtime; generated members belong inside a host Java class. Native JVM verification covers the existing JS reference cases and six million RNG outputs. Existing targets and file-encryption APIs remain unchanged. See [setup, host bindings and limits](docs/compiler/java-jvm.de-DE.md). Install `gulp-mu-js2xxl@0.10.0` with an exact version.

## 0.9.0 — Rust/Wasm language extension

Typed sequence iteration, optional chains/calls, nullish coalescing, data-property assignment, synchronous predicate captures and Number exponentiation. The separate `/class` entry prepares annotated ES base classes; constructor control flow and parameter defaults remain shared JS. Existing encryption APIs and MIT license are unchanged. See [the precise contract and native/Wasm acceptance](docs/compiler/rust-language-090.de-DE.md). Install gulp-mu-js2xxl@0.9.0 with an exact version; npm 0.8.0 does not contain these extensions.

### 0.6.0 — Rust and WebAssembly classes and collections

## 0.7.0: package migration

µJS2CS is now µJS2XXL (`microJS2XXL`); install `gulp-mu-js2xxl@0.7.0` and update package imports. All seven public exports, CS/UCS markers, conversion rules and Gulp task names are unchanged from 0.6.0. See the README migration and µLib support sections. Old releases and the exact historical compatibility evidence below retain their original package names and hashes. No old package version is removed.

This version adds the annotated method/class compatibility path, shared collections, UTF-16 strings, bound callbacks, µVary dispatch and checked Wasm handles. Existing C#/C++ interfaces remain unchanged. `RustRuntimeSource` is additive. See [scope, migration and native acceptance](docs/compiler/rust-compatibility.de-DE.md). npm 0.5.3 does not contain these changes. Regenerate Rust/Wasm consumers and use the matching runtime.

## Release notes and tested version combinations

## Release history

The sole root key is `releases`. Entries use exactly `main`, `minor`, `revision`, `date`, `beta`, `info` in that order. Versions descend without duplicates. The first version matches package.json. Dates are mandatory GMT minutes (`YYYY-MM-DD HH:mm`). Every English note ends in `<context="release info"/>`. Check npm for publication status.

## 0.6.0 release acceptance

The clean release checkout passes 371 tests. Native Rust and actual Node WebAssembly pass all six acceptance gates, including six million sfc32 outputs per target across scalar and shared-array state. C#/.NET, MSVC and GCC/UBSan each match 3,005,849 numerical observations. Native examples, 539 scalar IR cases per C#/C++ target, composition, 52 collection-reference cases and array-parameter checks also pass. Archive-consumer acceptance uses the same published-source entry points. Clang, Apple/Unity, browser and performance acceptance remain outside these results.

The release review also fixes arithmetic arguments passed to known own-class methods: annotated parameter types now reach the C#/C++ expression emitter, preserving the existing checked int boundary. Foreign methods are unaffected.

## Migration guidance

### 0.6.0: Rust/WebAssembly local state

- Extend the scalar Rust/Wasm path with for/while/do loops, unlabelled break/continue, identifier assignments/updates and JavaScript 32-bit bitwise operators. Preserve operand order, old values, masked shift counts and unsigned right-shift results.
- Keep the existing scalar ABI: double/bool parameters and initialized let/const locals. No var/hoisting, arrays, class state, captured closures or general host calls. The sfc32 comparison uses an annotated scalar kernel, not an automatically translated generator closure.
- Validation: 431 tests; 3,017,822 results each in native Rust and actual Node WebAssembly, including three million sfc32 outputs; four additional Boolean ABI checks. rustc 1.100.1, Edition 2024, opt-level=2, -Dwarnings with documented generated-code lint allowances. Browser/Apple/Unity and performance not measured. These scalar results preceded the complete 0.6.0 compatibility acceptance.

### 0.5.3: compound bitwise assignments and computed indices

- Correct `&=`, `|=` and `^=` for typed double/int identifiers, preserving the old left value, single RHS evaluation and expression result. Unsupported property/array destinations are diagnosed with `UNSUPPORTED_BITWISE_ASSIGNMENT_TARGET`.
- Checked int32 conversion at known array/list index boundaries fixes computed C# indices and avoids implicit C++ double-to-size_t conversion. Nested arrays and C# rectangular arrays are covered; dictionary keys stay unchanged. Fractional, non-finite and out-of-int32 indices are rejected, not truncated. This is a typed numeric-index contract, not arbitrary JavaScript property semantics.
- Validation: 428 tests; 3,005,849 observations per .NET/MSVC/GCC target, GCC with UBSan; additional local application corpus 187,231 per target. Apple/Unity/Clang and performance remain unverified. Release candidate 0.5.3; consult npm for availability. Earlier 0.5.2 archives are unchanged.

### 0.5.2: compound shift assignments

- Correct `<<=`, `>>=` and `>>>=` for explicitly typed `double` and `int` identifiers in `ConvertMethodSource`/`ConvertClass`. Read the previous left value before evaluating the right operand exactly once; preserve the assignment expression result and JavaScript 32-bit coercion/count masking. Checked `int` storage still rejects an unsigned result outside its range.
- Reject array/property/indexer destinations and other storage types with `UNSUPPORTED_SHIFT_ASSIGNMENT_TARGET`; their native reference and side-effect contract is not yet implemented. This does not extend the historical `ConvertMethod` parser or Rust/WebAssembly subset.
- Release candidate 0.5.2; consult npm for availability. Existing 0.5.1 archives are unchanged. C# uses an immediately invoked capturing delegate; C++ uses a lambda. No performance guarantee is implied.
- Validation: 185 direct tests; 425 tests in the existing workspace's full npm test run. Native numeric gate: 3,005,248 observations each in .NET, MSVC and GCC/UBSan. Additional local math corpus: 78,400 observations each, with original compound-shift syntax retained. No Apple/Unity/Clang or whole-game acceptance.

### 0.5.1: guarded numeric conversion fast path

- Speed up C++20 ToInt32 conversions within the guarded ±2^53 range; retain the existing fallback for non-finite and larger values. No API or ABI change.
- Add 4,166 conversion vectors, covering every binary64 exponent, signed values and conversion boundaries. The expanded native gate passes 3,004,905 observations per target in C#, MSVC and GCC/UBSan; the array gate passes another 150,007 per target. Apple Clang and Unity remain unverified. These changes require 0.5.1; the 0.5.0 archive remains unchanged.

### 0.5.0: shared C++ collection handles

- Arrays, lists and dictionaries now use shared-storage handles consistently in parameters, locals, fields, nested elements, returns and callbacks. Copies preserve identity; local rebinding does not replace the caller's variable. Equality compares identity rather than contents.
- **Generated C++ source/ABI change:** use `mu_js::array<T>`, `mu_js::list<T>` and `mu_js::dictionary<K,V>`. Regenerate and recompile native consumers and copy the matching runtime header. No implicit conversion from STL containers. The JavaScript text API and C# types are unchanged; explicit `cppTypes` overrides retain their caller-defined contract.
- Null handles and null defaults are supported; `.from({})` creates a fresh non-null empty collection. Non-null collection defaults and parameter redeclarations remain diagnosed. See [migration, limits and acceptance](docs/compiler/collection-references.de-DE.md).
- All 22 previously failing cases are fixed; the expanded strict native gate passes 52/52 cases in JavaScript, C#, MSVC and GCC/ASan/UBSan. The array, numeric and annotated handoff regressions also pass. Apple Clang and Unity remain unverified.
- This native source/ABI migration is versioned as 0.5.0. Previous archives remain unchanged. Collection/array regression tests, native verification scripts and their independent fixtures are included in the npm archive.

### 0.4.3: C++ array parameters

- Array parameters now borrow the caller's vector (`std::vector<T>&`), including generated class callbacks. Element mutations persist across calls, matching JavaScript and C# for this supported subset.
- Explicit `cppTypes` mappings retain precedence. Array fields, locals and return values remain value types.
- Parameter rebinding and array defaults without an explicit mapping now fail with `UNSUPPORTED_CPP_ARRAY_REBIND` / `UNSUPPORTED_CPP_ARRAY_DEFAULT`; silently substituting C++ reference assignment would change JavaScript behavior. C++ callers must pass live vector lvalues.
- `npm run verify:array-parameters`: 150,007 observations per target agree with JavaScript under .NET, MSVC and GCC/UBSan. Clang is not installed in the checked WSL environment. See [contract, limits and acceptance](docs/compiler/array-parameters.de-DE.md).
- Regenerate and recompile C++ consumers when upgrading from 0.4.2.

### 0.4.2

- Runtime API unchanged.
- Read migration guidance here instead of looking for extra fields in RELEASES.json.

### 0.4.1

- Packaging and documentation patch; public runtime APIs are unchanged.

### 0.4.0

- Existing C#/C++ entry points remain available.
- For upgrades from 0.3.0 or earlier, rerun numeric and assignment regressions: corrected output can differ.
- Rust/Wasm in 0.4.0 accepts the documented pure scalar subset, not arbitrary classes/native language blocks.

`COMPATIBILITY.json` records exact tested package versions, artifact SHA-256, environment, scope, evidence and limitations. Only `combinations` with status `passed` are positive evidence. `notEstablished` explicitly lists outstanding areas. Absence of a combination is not a failure or a compatibility guarantee. The evidence refers to the published archives identified by hash, not to the newly built documentation archives with the same version numbers.

| Tested combination | Scope |
| --- | --- |
| BuildFilter 2.1.1 + Vary 0.3.1 + JS2CS 0.4.0 | structured/annotated handoff; 21 binary64 values per JavaScript, C# and C++20 target, Windows x64, Node 22.19.0, .NET 10.0.405, MSVC 19.38.33145 |
| Gulp 5.0.1 + Vinyl 3.0.1 + Gulp-API 0.9.1 + Vary 0.3.1 + BuildFilter 2.1.1 + Cleanup 1.3.1 | Two variants in a real Gulp CLI task, selection, cleanup, execution and progress fallback, Windows/Node 22.19.0 |

## Reproduce the combination checks

Copy the `release-evidence` directory to a separate empty consumer folder. Install the exact versions below; the accompanying artifact hashes identify the originally tested archives. Native execution additionally requires Windows, .NET 10 and MSVC C++20. Missing compilers fail, never silently skip.

```sh
npm install --ignore-scripts --save-exact gulp@5.0.1 vinyl@3.0.1 gulp-mu-gulp-api@0.9.1 gulp-mu-vary@0.3.1 gulp-mu-build-filter@2.1.1 gulp-mu-js-cleanup@1.3.1 gulp-mu-js2cs@0.4.0
node verify-structured-handoff.mjs
node verify-filter-native.mjs
node node_modules/gulp/bin/gulp.js --gulpfile cli-fixture.mjs verify
```

These are synthetic integration fixtures, not full Bolo/Oxyd, Unity, Unreal, audio or device acceptance. µSync remains beta pending the shared Windows/Mac cloud pilot. i18xe-sync remains deferred. AIGCF uses its separately delivered main-branch release version plus exact commit. No private original sources are bundled.

## Packaging and updates

`npm run check:release` builds a temporary archive with scripts disabled, inspects its actual contents and validates package identity, version, notes and compatibility evidence. It does not publish. The same guard runs in prepack and prepublishOnly, preserving existing tests/build steps. To inspect an existing archive: `node release-tools/check-package.mjs --archive /path/package.tgz` from the package directory. Vary copies the canonical repository RELEASES.json into its npm directory during its build; the Gulp preparation path also validates its exact archive, including cached archives.

For maintainers: keep the common release-tools/check-package.mjs copies in sync with microJS2XXL/dev/release-metadata/check-package.mjs. Update notes in the existing RELEASES source, keep beta in the history and migration guidance in this guide, test coupled versions together, retain the lockfile, and prepare a reviewed PR. No automatic merge. Deduplicate watcher reports by package/version; uncertainty should produce one consolidated question. OneDrive deliveries need their own provenance, START-HERE and checksums; inaccessible private repositories are not an update source.
