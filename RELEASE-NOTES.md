# Release notes and tested version combinations

## Release history

The sole root key is `releases`. Entries use exactly `main`, `minor`, `revision`, `date`, `beta`, `info` in that order. Versions descend without duplicates. The first version matches package.json. Dates are mandatory GMT minutes (`YYYY-MM-DD HH:mm`). Every English note ends in `<context="release info"/>`. Check npm for publication status.

## Migration guidance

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
