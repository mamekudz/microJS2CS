<p align="center"><img src="https://raw.githubusercontent.com/mamekudz/microJS2XXL/main/docs/logo.png" alt="µJS2XXL" width="360"></p>

# µJS2XXL

[English](#english) · [Deutsch](#deutsch)

`gulp-mu-js2xxl` · 0.18.1 · MIT

---

## English

µJS2XXL converts annotated JavaScript methods and classes into source code for other languages. It is designed for shared application logic with explicit types and documented language limits. It does not automatically port an entire browser application or provide replacements for DOM, graphics, audio or networking APIs.

### Install

Requires Node.js 20 or later.

```sh
npm install --save-dev --save-exact gulp-mu-js2xxl@0.18.1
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
| Kotlin | JVM facade over generated Java; no direct Kotlin emitter |
| Python | Native Rust binding through ctypes; no direct Python emitter |
| Go | Native Rust binding through cgo; no direct Go emitter |
| TypeScript | Declarations for the public APIs; not a TypeScript-input frontend |

Supported syntax and semantics vary by target. See the [target matrix](https://github.com/mamekudz/microJS2XXL/blob/main/TARGETS.json) and the [compiler guides](https://github.com/mamekudz/microJS2XXL/tree/main/docs/compiler). Direct Swift includes classes, closures, collections and a bounded UTF-16 RegExp engine. Its advanced RegExp features and Apple-device acceptance remain limited as described in the [Swift RegExp contract](https://github.com/mamekudz/microJS2XXL/blob/main/docs/compiler/swift-regexp-018.de-DE.md).

### File packaging and browser loading

File encryption is separate from conversion. The `/package`, `/node` and `/browser` entry points provide authenticated packaging and loading of arbitrary bytes, including WASM modules and assets. Plaintext user files can be accepted through an explicit loader policy. Encryption does not provide complete copy protection for code or assets used in a browser.

See the [packaging API and format](https://github.com/mamekudz/microJS2XXL/blob/main/docs/compiler/encrypted-packages.de-DE.md).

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

µJS2XXL übersetzt annotierte JavaScript-Methoden und -Klassen in Quellcode für andere Sprachen. Es eignet sich für gemeinsam genutzte Anwendungslogik mit ausdrücklichen Typangaben und dokumentierten Sprachgrenzen. Eine vollständige Browseranwendung wird nicht automatisch portiert; Ersatz für DOM-, Grafik-, Audio- oder Netzwerk-APIs ist nicht enthalten.

### Installation

Voraussetzung ist Node.js ab Version 20.

```sh
npm install --save-dev --save-exact gulp-mu-js2xxl@0.18.1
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
| Kotlin | JVM-Fassade über erzeugtem Java; keine direkte Kotlin-Ausgabe |
| Python | Native Rust-Anbindung über ctypes; keine direkte Python-Ausgabe |
| Go | Native Rust-Anbindung über cgo; keine direkte Go-Ausgabe |
| TypeScript | Typdeklarationen für die öffentlichen APIs; kein Eingabe-Frontend für TypeScript |

Syntax und Semantik werden je Ziel unterschiedlich weit unterstützt. Maßgeblich sind die [Zielmatrix](https://github.com/mamekudz/microJS2XXL/blob/main/TARGETS.json) und die [Konverterleitfäden](https://github.com/mamekudz/microJS2XXL/tree/main/docs/compiler). Die direkte Swift-Ausgabe umfasst Klassen, Closures, Collections und eine begrenzte UTF-16-RegExp-Engine. Die Grenzen erweiterter RegExp-Funktionen und der Apple-Geräteabnahme beschreibt der [Swift-RegExp-Vertrag](https://github.com/mamekudz/microJS2XXL/blob/main/docs/compiler/swift-regexp-018.de-DE.md).

### Dateipaketierung und Browserloader

Dateiverschlüsselung und Konvertierung sind getrennte APIs. Die Einstiege `/package`, `/node` und `/browser` ermöglichen authentifizierte Paketierung und das Laden beliebiger Bytes, etwa von WASM-Modulen und Assets. Unverschlüsselte Anwenderdateien können über eine ausdrückliche Loader-Regel zugelassen werden. Verschlüsselung bietet keinen vollständigen Kopierschutz für Code oder Assets, die im Browser verwendet werden.

Details stehen im [Vertrag zur Paketierungs-API und zum Dateiformat](https://github.com/mamekudz/microJS2XXL/blob/main/docs/compiler/encrypted-packages.de-DE.md).

### Dokumentation und Entwicklung

- [Deutsches Handbuch (PDF)](https://github.com/mamekudz/microJS2XXL/blob/main/docs/microJS2XXL-de.pdf)
- [Versionshinweise und Migrationsdetails](https://github.com/mamekudz/microJS2XXL/blob/main/RELEASE-NOTES.md)
- [Vollständige Versionshistorie](https://github.com/mamekudz/microJS2XXL/blob/main/RELEASES.json) · [GitHub-Veröffentlichungen](https://github.com/mamekudz/microJS2XXL/releases)
- [Projektinitialisierung und Compiler-Voraussetzungen](https://github.com/mamekudz/microJS2XXL/blob/main/dev/PROJECT-INIT.md)

In einer Repository-Arbeitskopie installiert `npm run project:init` die npm-Abhängigkeiten und lädt die festgelegten nativen Swift-/Rust-/Go-Toolchains für Ubuntu 24.04 x86_64 nach, unter Windows auch über WSL. `npm run project:doctor` prüft diesen Stand. Weitere Sprachziele benötigen zusätzliche Compiler. Diese Aufgaben gehören zur Repository-Entwicklung und sind keine Installationsvoraussetzung für jeden npm-Anwender.

Das Repository enthält Gulp-Aufgaben für Initialisierung, Beispiele und Dokumentation. `npm test` führt die Tests aus; `npm run verify:targets` vergleicht die nativen Sprachziele, sobald die benötigten Compiler installiert sind. Bestandene Konvertertests ersetzen keine vollständige Anwendungs- oder Spieleabnahme.

### Lizenz

MIT. Copyright © 2026 Meinolf Amekudzi. Siehe [LICENSE](https://github.com/mamekudz/microJS2XXL/blob/main/LICENSE). Die Konvertierung oder Paketierung fremder Programme und Assets ändert deren Lizenzen nicht.
