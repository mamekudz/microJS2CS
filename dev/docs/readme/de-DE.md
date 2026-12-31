## Deutsch

µJS2XXL übersetzt annotierte JavaScript-Methoden und -Klassen in Quellcode für andere Sprachen. Es eignet sich für gemeinsam genutzte Anwendungslogik mit ausdrücklichen Typangaben und dokumentierten Sprachgrenzen. Eine vollständige Browseranwendung wird nicht automatisch portiert; Ersatz für DOM-, Grafik-, Audio- oder Netzwerk-APIs ist nicht enthalten.

### Installation

Voraussetzung ist Node.js ab Version 20.

```sh
npm install --save-dev --save-exact gulp-mu-js2xxl@+++VERSION+++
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
