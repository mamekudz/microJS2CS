# Repository initialization

Run `npm run project:init` after cloning or restoring the repository. This entry point needs only Node.js (20+) and npm, not an installed Gulp. Once dependencies exist, the same operation is available as `project:init` in gulpfile.mjs / µGulp (Maintenance).

The task runs `npm install --no-audit --no-fund` with the repository lockfile. It then installs missing project-local Swift 6.4.4, native Rust 1.100.0 and Go 1.27.5 toolchains. Existing working versions are reused. It never silently replaces an incompatible or damaged installation. A project lock prevents concurrent initialization; after an interrupted process, check that no init is running before removing `build/project-init.lock`.

## Platform and prerequisites

The pinned native toolchains require Ubuntu 24.04 x86_64, either directly or in WSL on Windows. The default WSL distribution is `Ubuntu`; override with `MU_NATIVE_WSL`. WSL / Ubuntu, Node/npm and OS libraries must already be installed. The task does not install or elevate system software. Required utilities include bash, tar, xz and GCC; Swift also needs its Ubuntu runtime libraries, including libncurses6. Missing prerequisites fail the task rather than pretending initialization succeeded. On other platforms use `npm run project:init -- --npm-only` and provide native compilers separately.

`dev/toolchains.json` pins upstream HTTPS URLs and SHA-256 digests. Rust's digest matches its upstream checksum; Go's matches the official download JSON. Swift's digest is pinned to the previously downloaded and locally tested archive (the upstream `.sha256` URL is unavailable); it is an integrity pin, not an independently verified publisher signature. Hashes are checked before any extraction. Failed downloads are removed; existing archives with wrong hashes fail without being overwritten. Archives and installations live in `build/toolchains014` for compatibility with existing local workflows. Initial downloads total about 1.31 GB, with several GB needed for extraction and installation. The first extraction can take longer on WSL/NTFS because the archives contain many small files. There is no automatic version upgrade.

Load the generated compiler environment into the current terminal before native tests:

```powershell
. ./build/toolchain-env.ps1
npm run verify:targets -- --only=swift-scalar,swift-go
```

On native Ubuntu use `source build/toolchain-env.sh`. A child process cannot change its parent's environment; loading this file is intentional. `npm run project:doctor` checks dependency resolution and native compiler versions without downloads or npm install. `--toolchains-only` skips npm; `--npm-only` skips native compilers. Doctor is a readiness check, not a compilation or full release acceptance test.

Other target prerequisites remain separate: Windows Rust/rustup with wasm32-unknown-unknown for the existing Rust/WASM gates, .NET/C++ build tools, Java/Kotlin and Python. This task restores the three previously cached native toolchains; it does not claim to provision every release-test platform.

## NAS boundary

`tools/nasbu/policy.json` excludes the entire root `build` directory and generated `.tgz` packages in the project root. Generated consumers, compiled tests, installers and toolchains are rebuildable and are not backed up. The mirror also excludes volatile `.microgulp` execution logs, control/session files and task parameters; persistent `microgulp.config.json` remains included. Source files, manifests, the npm lockfile, private project memory and Git history remain in the mirror. Keep unique acceptance reports outside `build` (private reports in `docs/ai/evidence`, reviewed public reports in `release-evidence`). Existing 0.17/0.18 summary evidence has been copied to private memory before enabling this exclusion.

NASBU is a mirror: a later real run will remove already mirrored `build` data after its normal copy/verification phase. Changing the policy does not itself run NASBU or delete anything. Use its preview option before an actual mirror if you want to inspect the pending removals.

## Maintain documentation

The German source is authoritative: `dev/docs/readme/de-DE.src.md`, `dev/docs/handbook/de-DE.src.docx` and `dev/docs/project-init/de-DE.src.md`. Technical guides use `<topic>.de-DE.src.md` under `dev/docs/planning`. Do not edit generated files directly.

As in µGulp, eight locales are planned: de-DE, en-US, es-ES, fr-FR, ru-RU, ja-JP, ko-KR and zh-CN. README and handbook are available in all eight languages. The initialization guide remains German/English; technical guides are initially German. Their other locales require an initial translation before activation.

`npm run docs:diff` reports changes against the last reviewed German baseline and missing translations in `build/documentation-diff.json`. Update existing translations using these differences; the report does not translate automatically. Word comparisons include paragraph text and styles; changed file hashes also flag changes such as images and formatting that require visual review.

Then run `npm run docs`, `npm run docs:planning` and `npm run docs:manual` and inspect the generated versions. `npm run verify:docs-examples` executes the documented C#, Swift, WASM and packaging examples; the corresponding compilers must be available. Only after completing translation and layout review, run `npm run docs:accept -- --review "Description of the completed review"`. This updates German comparison files and review records; a normal build does not. Active locales are configured in `dev/docs/languages.json`.

The README always starts with en-US; de-DE remains the canonical source regardless of display order.
