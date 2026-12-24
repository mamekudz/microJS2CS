# Release notes and tested version combinations

## Release history

The sole root key is `releases`. Entries use exactly `main`, `minor`, `revision`, `date`, `beta`, `info` in that order. Versions descend without duplicates. The first version matches package.json. Dates are mandatory GMT minutes (`YYYY-MM-DD HH:mm`). Every English note ends in `<context="release info"/>`. Check npm for publication status.

## Migration guidance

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

For maintainers: keep the common release-tools/check-package.mjs copies in sync with microJS2CS/dev/release-metadata/check-package.mjs. Update notes in the existing RELEASES source, keep beta in the history and migration guidance in this guide, test coupled versions together, retain the lockfile, and prepare a reviewed PR. No automatic merge. Deduplicate watcher reports by package/version; uncertainty should produce one consolidated question. OneDrive deliveries need their own provenance, START-HERE and checksums; inaccessible private repositories are not an update source.
