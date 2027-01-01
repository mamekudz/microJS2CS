<p align="center"><img src="https://raw.githubusercontent.com/mamekudz/microJS2XXL/main/docs/logo-readme.png" alt="µJS2XXL" width="360"></p>

<p align="center"><a href="https://microgulp.dev/en/ready/"><img src="https://raw.githubusercontent.com/mamekudz/microJS2XXL/main/docs/microgulp-ready.png" alt="µGulp Ready" width="110"></a></p>

# µJS2XXL

[English](#english) · [Deutsch](#deutsch) · [Español](#espa%C3%B1ol) · [Français](#fran%C3%A7ais) · [Русский](#%D1%80%D1%83%D1%81%D1%81%D0%BA%D0%B8%D0%B9) · [日本語](#%E6%97%A5%E6%9C%AC%E8%AA%9E) · [한국어](#%ED%95%9C%EA%B5%AD%EC%96%B4) · [简体中文](#%E7%AE%80%E4%BD%93%E4%B8%AD%E6%96%87)

`gulp-mu-js2xxl` · 1.0.0 · MIT

---

## English

µJS2XXL converts shared application logic into source code for nine targets. Start with annotated JavaScript or a supported subset of TypeScript. The examples below use C# by default. Chapter 34 shows how to generate and test all nine variants. The shared scalar example does not cover every JavaScript feature. Check TARGETS.json before porting classes or collections. Browser APIs, graphics, audio and networking remain the responsibility of the host application.

### Install

Requires Node.js 20 or later.

```sh
npm install --save-dev --save-exact gulp-mu-js2xxl@1.0.0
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

For Python, Kotlin and Go, CompileTypeScriptProject links named imports in declaration-only modules. Functions may call each other across modules. Top-level initialization is excluded. Readonly arrays, maps and sets share references. Map values must be numeric.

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
| TypeScript | Type-checked input for supported functions and type declarations for public APIs |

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

µJS2XXL übersetzt gemeinsame Anwendungslogik in Quellcode für neun Ziele. Als Eingabe dienen annotiertes JavaScript oder unterstützte Teile von TypeScript. Die ersten Beispiele verwenden standardmäßig C#. Kapitel 34 zeigt die Erzeugung und Prüfung aller neun Varianten. Das gemeinsame Beispiel verwendet skalare Werte. Prüfe vor dem Portieren von Klassen oder Collections den Umfang in TARGETS.json. Browser-APIs, Grafik, Audio und Netzwerk stellt die jeweilige Anwendung bereit.

### Installation

Voraussetzung ist Node.js ab Version 20.

```sh
npm install --save-dev --save-exact gulp-mu-js2xxl@1.0.0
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

### Versandkosten für neun Zielplattformen

ShippingCents erhält das Gewicht in Gramm, den Warenwert in Cent und die Wahl des Expressversands. Bis 5 kg ist der Standardversand ab 7500 Cent kostenlos. Express kostet 600 Cent zusätzlich. Bei 5000 g und 7500 Cent Warenwert kostet der Expressversand 600 Cent, bei 5001 g sind es 1890 Cent. Der Rückgabewert −1 bedeutet, dass kein Versand möglich ist.

```js
import { ShippingCents } from
    "./node_modules/gulp-mu-js2xxl/examples/shipping/rates.mjs";
console.log(ShippingCents(5000, 7500, true)); // 600
console.log(ShippingCents(5001, 7500, true)); // 1890
```

Starte nach der Paketinstallation den Generator im Projektverzeichnis. Er schreibt die Quelldateien nach build/shipping. Führe die Python-Variante aus und vergleiche die elf Ausgabezeilen mit expected.json in diesem Verzeichnis.

```sh
node node_modules/gulp-mu-js2xxl/examples/shipping/generate.mjs
python build/shipping/python/main.py
```

Mit allen installierten Werkzeugen kannst du das Prüfskript starten. Es baut und startet alle neun Varianten einschließlich WebAssembly über Rust. Es vergleicht 99 Ergebnisse mit JavaScript und festen Sollpreisen.

```sh
node node_modules/gulp-mu-js2xxl/examples/shipping/verify.mjs
```

[Quelldateien und Voraussetzungen](https://github.com/mamekudz/microJS2XXL/tree/main/examples/shipping)

### TypeScript als Eingabe und direkte Ausgabe

CompileSource prüft die Eingabe und liefert Methodenfragmente. Speichere das Beispiel als .mjs-Datei und starte sie mit Node.js. Das Programm gibt die Funktion in drei Sprachen aus. Die Anwendung ergänzt die Laufzeit aus PortableRuntimeSources und übernimmt die Kompilierung.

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

Für Python, Kotlin und Go verknüpft CompileTypeScriptProject benannte Importe in Modulen, die nur Deklarationen enthalten. Funktionen dürfen sich über Modulgrenzen gegenseitig aufrufen. Initialisierungen auf Modulebene sind ausgeschlossen. Schreibgeschützte Arrays, Maps und Sets teilen dieselben Referenzen. Map-Werte müssen Zahlen sein.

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
| Kotlin | Direkte Quelltextausgabe oder JVM-Anbindung an erzeugtes Java |
| Python | Direkte Quelltextausgabe oder native Rust-Anbindung über ctypes |
| Go | Direkte Quelltextausgabe oder native Rust-Anbindung über cgo |
| TypeScript | Typgeprüfte Eingabe für unterstützte Funktionen und Typdeklarationen für die öffentlichen APIs |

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

---

## Español

µJS2XXL convierte la lógica compartida de una aplicación en código fuente para nueve destinos. Admite JavaScript anotado y un subconjunto de TypeScript. Los primeros ejemplos usan C# por defecto. El capítulo 34 explica cómo generar y probar las nueve variantes. El ejemplo utiliza valores escalares. Consulta TARGETS.json antes de migrar clases o colecciones. La aplicación aporta las API del navegador, los gráficos, el audio y la red.

### Instalación

El requisito previo es Node.js a partir de la versión 20.

```sh
npm install --save-dev --save-exact gulp-mu-js2xxl@1.0.0
```

El paquete anterior `gulp-mu-js2cs` pasó a llamarse `gulp-mu-js2xxl`. Durante la migración, se deben ajustar las dependencias de los paquetes y las rutas de importación.

### Inicio rápido

```js
import { ConvertMethodSource } from "gulp-mu-js2xxl";

const source = "function(/*#double*/value)/*#double*/ { return value * 2; }";
const csharp = ConvertMethodSource("Scale", source);
console.log(csharp);
```

El destino predeterminado es C#. Se puede elegir otro objetivo compatible mediante el argumento de opción, como `{ target: "cpp" }`. El convertidor proporciona código fuente; el proyecto de usuario proporciona la aplicación circundante, el tiempo de ejecución requerido y el compilador.

### Gastos de envío para nueve destinos

ShippingCents recibe el peso en gramos, el subtotal en céntimos y un indicador de envío urgente. Hasta 5 kg, el envío estándar es gratuito a partir de 7500 céntimos. La entrega urgente añade 600 céntimos. Para un pedido de 7500 céntimos, el envío urgente cuesta 600 céntimos con 5000 g y 1890 con 5001 g. El valor −1 indica que no se puede enviar el pedido.

```js
import { ShippingCents } from
    "./node_modules/gulp-mu-js2xxl/examples/shipping/rates.mjs";
console.log(ShippingCents(5000, 7500, true)); // 600
console.log(ShippingCents(5001, 7500, true)); // 1890
```

Tras instalar el paquete, ejecuta el generador desde el directorio del proyecto. Guarda los archivos en build/shipping. Ejecuta la versión de Python y compara las once líneas con expected.json en ese directorio.

```sh
node node_modules/gulp-mu-js2xxl/examples/shipping/generate.mjs
python build/shipping/python/main.py
```

Con todas las herramientas instaladas, ejecuta el verificador. Compila y ejecuta las nueve variantes, incluida WebAssembly mediante Rust. Compara 99 resultados con JavaScript y con los precios previstos.

```sh
node node_modules/gulp-mu-js2xxl/examples/shipping/verify.mjs
```

[Archivos fuente y requisitos](https://github.com/mamekudz/microJS2XXL/tree/main/examples/shipping)

### Entrada TypeScript y generación directa

CompileSource comprueba la entrada y devuelve fragmentos de métodos. Guarda el ejemplo en un archivo .mjs y ejecútalo con Node.js. El programa imprime la función en tres lenguajes. La aplicación incorpora el entorno de ejecución de PortableRuntimeSources y compila el código.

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

Para Python, Kotlin y Go, CompileTypeScriptProject enlaza importaciones con nombre entre módulos que solo contienen declaraciones. Se permiten llamadas mutuas entre funciones de módulos distintos. No se admite la inicialización a nivel de módulo. Las vistas de solo lectura de arrays, Map y Set conservan las referencias. Los valores de Map deben ser numéricos.

### Más ejemplos prácticos

#### Compile y ejecute WebAssembly

Guarde como generate-wasm.mjs y ejecútelo con Node.js. Este ejemplo escalar requiere un compilador Rust con el objetivo wasm32-unknown-unknown.

```js
import { ConvertMethodSource } from "gulp-mu-js2xxl";
import { writeFile } from "node:fs/promises";
const source = "function(/*#double*/value)/*#double*/" +
    "{ return value * 2; }";
await writeFile("module.rs",
    ConvertMethodSource("Scale", source, { target: "wasm" }));
```

Compile el archivo Rust generado:

```sh
rustc --edition=2024 --target wasm32-unknown-unknown --crate-type cdylib module.rs -O -o module.wasm
```

Luego ejecute este módulo Node.js en el mismo directorio. El resultado es 6.

```js
import { readFile } from "node:fs/promises";
const { instance } = await WebAssembly.instantiate(
    await readFile("module.wasm"), {});
console.log(instance.exports.mu_Scale(3)); // 6
```

#### Cifrar bytes y recuperarlos sin cambios

Este pase local muestra el embalaje desconectado API. La clave existe sólo para este proceso. El almacenamiento de claves y el intercambio autorizado en línea son tareas separadas; un secreto compartido no pertenece permanentemente a un cliente público.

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

#### Cargar niveles de usuario no cifrados

En una aplicación de navegador, reemplace el archivo de ejemplo con el archivo seleccionado por el usuario. Se permite expresamente el texto sin formato; También se debe comprobar el esquema de niveles del juego. Aquí no se ejecuta ningún código de juego.

```js
import { LoadBytes } from "gulp-mu-js2xxl/browser";
const file = new File(['{"name":"User room"}'], "room.json",
    { type: "application/json" });
const result = await LoadBytes(file, { policy: "allow-plaintext" });
console.log(result.authenticated); // false
console.log(JSON.parse(new TextDecoder().decode(result.bytes)).name);
// User room
```

### Lenguajes de destino e integraciones

| Destino | Integración disponible |
| --- | --- |
| C# y C++20 | Salida directa de código fuente con contratos documentados para valores escalares y tiempos de ejecución de referencia |
| Rust y WebAssembly | Código fuente Rust; Luego, el objetivo WASM se compila en un módulo `.wasm` usando Rust |
| Java/JVM | Código fuente Java y tiempo de ejecución que lo acompaña |
| Swift | Salida de código fuente directa con tiempo de ejecución Swift; alternativamente, una conexión Rust nativa a través de C-ABI |
| Kotlin | Generación directa de código o adaptador JVM para el código Java generado |
| Python | Generación directa de código o enlace nativo con Rust mediante ctypes |
| Go | Generación directa de código o enlace nativo con Rust mediante cgo |
| TypeScript | Entrada con comprobación de tipos para las funciones admitidas y declaraciones de tipos para las API públicas |

La sintaxis y la semántica se admiten en distintos grados según el objetivo. La [Matriz de destino](https://github.com/mamekudz/microJS2XXL/blob/main/TARGETS.json) y las [Guías de convertidor](https://github.com/mamekudz/microJS2XXL/tree/main/docs/compiler) son relevantes. La salida directa Swift incluye clases, cierres, colecciones y un motor UTF-16-RegExp limitado. Los límites de las funciones ampliadas del RegExp y la aceptación de dispositivos Apple se describen en el [Acuerdo Swift-RegExp](https://github.com/mamekudz/microJS2XXL/blob/main/docs/compiler/swift-regexp-018.de-DE.md).

### Empaquetado de archivos y cargador de navegador

El cifrado y la conversión de archivos son API independientes. Las entradas `/package`, `/node` y `/browser` permiten el empaquetado autenticado y la carga de bytes arbitrarios, como módulos y activos WASM. Se pueden permitir archivos de usuario no cifrados mediante una regla de carga explícita. El cifrado no proporciona una protección de copia completa para el código o los activos utilizados en el navegador.

Los detalles se pueden encontrar en el [Acuerdo de empaquetado API y formato de archivo](https://github.com/mamekudz/microJS2XXL/blob/main/docs/compiler/encrypted-packages.de-DE.md).

### Documentación y desarrollo

- [Manual en español (PDF)](https://github.com/mamekudz/microJS2XXL/blob/main/docs/microJS2XXL-es.pdf)
- [Notas de la versión y detalles de la migración](https://github.com/mamekudz/microJS2XXL/blob/main/RELEASE-NOTES.md)
- [Historial de versiones completo](https://github.com/mamekudz/microJS2XXL/blob/main/RELEASES.json) · [Versiones GitHub](https://github.com/mamekudz/microJS2XXL/releases)
- [Inicialización del proyecto y requisitos del compilador](https://github.com/mamekudz/microJS2XXL/blob/main/dev/PROJECT-INIT.md)

En una copia de trabajo del repositorio, `npm run project:init` instala las dependencias de npm y recarga las cadenas de herramientas nativas especificadas Swift/Rust/Go para Ubuntu 24.04 x86_64, en Windows también a través de WSL. `npm run project:doctor` comprueba este estado. Los destinos de lenguaje adicionales requieren compiladores adicionales. Estas tareas son parte del desarrollo del repositorio y no son un requisito de instalación para todos los usuarios de npm.

El repositorio contiene tareas Gulp para inicialización, ejemplos y documentación. `npm test` ejecuta las pruebas; `npm run verify:targets` compara los destinos nativos una vez que se instalan los compiladores necesarios. Las pruebas de conversión aprobadas no reemplazan la aceptación completa de la aplicación o del juego.

### Licencia

MIT. Copyright © 2026 Meinolf Amekudzi. Consulte [LICENCIA](https://github.com/mamekudz/microJS2XXL/blob/main/LICENSE). La conversión o empaquetado de programas y activos de terceros no cambia sus licencias.

---

## Français

µJS2XXL traduit la logique partagée d’une application en code source pour neuf cibles. Il accepte du JavaScript annoté et un sous-ensemble de TypeScript. Les premiers exemples utilisent C# par défaut. Le chapitre 34 montre comment générer et tester les neuf variantes. Cet exemple utilise des valeurs scalaires. Consultez TARGETS.json avant de porter des classes ou des collections. L’application fournit les API du navigateur, les graphismes, le son et le réseau.

### Installation

Le prérequis est Node.js à partir de la version 20.

```sh
npm install --save-dev --save-exact gulp-mu-js2xxl@1.0.0
```

L'ancien package `gulp-mu-js2cs` a été renommé `gulp-mu-js2xxl`. Pendant la migration, les dépendances des packages et les chemins d’importation doivent être ajustés.

### Démarrage rapide

```js
import { ConvertMethodSource } from "gulp-mu-js2xxl";

const source = "function(/*#double*/value)/*#double*/ { return value * 2; }";
const csharp = ConvertMethodSource("Scale", source);
console.log(csharp);
```

La destination par défaut est C#. Une autre cible prise en charge peut être choisie via l'argument d'option, telle que `{ target: "cpp" }`. Le convertisseur fournit le code source ; le projet utilisateur fournit l'application environnante, le runtime d'accompagnement requis et le compilateur.

### Frais de port pour neuf cibles

ShippingCents reçoit le poids en grammes, le sous-total en centimes et un indicateur de livraison express. Jusqu’à 5 kg, le port standard est gratuit dès 7500 centimes. Le supplément express est de 600 centimes. Pour une commande de 7500 centimes, la livraison express coûte 600 centimes à 5000 g et 1890 à 5001 g. La valeur −1 indique que l’envoi est impossible.

```js
import { ShippingCents } from
    "./node_modules/gulp-mu-js2xxl/examples/shipping/rates.mjs";
console.log(ShippingCents(5000, 7500, true)); // 600
console.log(ShippingCents(5001, 7500, true)); // 1890
```

Après installation du paquet, lancez le générateur depuis le répertoire du projet. Il écrit les sources dans build/shipping. Exécutez la version Python et comparez les onze lignes avec expected.json dans ce répertoire.

```sh
node node_modules/gulp-mu-js2xxl/examples/shipping/generate.mjs
python build/shipping/python/main.py
```

Une fois tous les outils installés, lancez le script de vérification. Il compile et exécute les neuf variantes, dont WebAssembly via Rust. Il compare 99 résultats à ceux de JavaScript et aux tarifs attendus.

```sh
node node_modules/gulp-mu-js2xxl/examples/shipping/verify.mjs
```

[Sources et prérequis](https://github.com/mamekudz/microJS2XXL/tree/main/examples/shipping)

### Entrée TypeScript et génération directe

CompileSource vérifie l’entrée et renvoie des fragments de méthodes. Enregistrez l’exemple dans un fichier .mjs et lancez-le avec Node.js. Le programme affiche la fonction dans trois langages. L’application ajoute le support d’exécution fourni par PortableRuntimeSources et compile le code.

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

Pour Python, Kotlin et Go, CompileTypeScriptProject relie les imports nommés de modules ne contenant que des déclarations. Les fonctions de modules différents peuvent s’appeler mutuellement. L’initialisation au niveau du module est exclue. Les vues en lecture seule des tableaux, Map et Set conservent les références. Les valeurs de Map doivent être numériques.

### Autres exemples pratiques

#### Compilez et exécutez WebAssembly

Enregistrez sous generate-wasm.mjs et exécutez avec Node.js. Cet exemple scalaire nécessite un compilateur Rust avec la cible wasm32-unknown-unknown.

```js
import { ConvertMethodSource } from "gulp-mu-js2xxl";
import { writeFile } from "node:fs/promises";
const source = "function(/*#double*/value)/*#double*/" +
    "{ return value * 2; }";
await writeFile("module.rs",
    ConvertMethodSource("Scale", source, { target: "wasm" }));
```

Compilez le fichier Rust généré :

```sh
rustc --edition=2024 --target wasm32-unknown-unknown --crate-type cdylib module.rs -O -o module.wasm
```

Exécutez ensuite ce module Node.js dans le même répertoire. Le résultat est 6.

```js
import { readFile } from "node:fs/promises";
const { instance } = await WebAssembly.instantiate(
    await readFile("module.wasm"), {});
console.log(instance.exports.mu_Scale(3)); // 6
```

#### Chiffrer les octets et les récupérer inchangés

Ce pass local montre l'emballage déconnecté API. La clé n'existe que pour ce processus. Le stockage des clés et le partage en ligne autorisé sont des tâches distinctes ; un secret partagé n'appartient pas de manière permanente à un client public.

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

#### Charger les niveaux utilisateur non chiffrés

Dans une application de navigateur, remplacez le fichier d'exemple par le fichier sélectionné par l'utilisateur. Le texte brut est expressément autorisé ; Le schéma de niveaux du jeu doit également être vérifié. Aucun code de jeu n'est exécuté ici.

```js
import { LoadBytes } from "gulp-mu-js2xxl/browser";
const file = new File(['{"name":"User room"}'], "room.json",
    { type: "application/json" });
const result = await LoadBytes(file, { policy: "allow-plaintext" });
console.log(result.authenticated); // false
console.log(JSON.parse(new TextDecoder().decode(result.bytes)).name);
// User room
```

### Langages cibles et intégrations

| Cible | Manière disponible |
| --- | --- |
| C# et C++20 | Sortie directe du code source avec des contrats documentés pour les valeurs scalaires et les temps d'exécution de référence |
| Rust et WebAssembly | Code source Rust ; la cible WASM est ensuite compilée dans un module `.wasm` à l'aide de Rust |
| Java/JVM | Code source Java et runtime associé |
| Swift | Sortie directe du code source avec le runtime Swift ; alternativement une connexion native Rust via le C-ABI |
| Kotlin | Génération directe du code source ou adaptateur JVM pour le code Java généré |
| Python | Génération directe du code source ou liaison native avec Rust via ctypes |
| Go | Génération directe du code source ou liaison native avec Rust via cgo |
| TypeScript | Entrée avec contrôle des types pour les fonctions prises en charge et déclarations de types pour les API publiques |

La syntaxe et la sémantique sont prises en charge à des degrés divers en fonction de la cible. La [Matrice cible](https://github.com/mamekudz/microJS2XXL/blob/main/TARGETS.json) et les [Guides du convertisseur](https://github.com/mamekudz/microJS2XXL/tree/main/docs/compiler) sont pertinents. La sortie directe Swift comprend des classes, des fermetures, des collections et un moteur UTF-16-RegExp limité. Les limites des fonctions étendues du RegExp et de l'acceptation des appareils Apple sont décrites dans l'[Accord Swift-RegExp] (https://github.com/mamekudz/microJS2XXL/blob/main/docs/compiler/swift-regexp-018.de-DE.md).

### Packaging de fichiers et chargeur de navigateur

Le cryptage et la conversion des fichiers sont des API distincts. Les entrées `/package`, `/node` et `/browser` permettent le packaging authentifié et le chargement d'octets arbitraires, tels que les modules et actifs WASM. Les fichiers utilisateur non chiffrés peuvent être autorisés via une règle de chargement explicite. Le cryptage ne fournit pas une protection complète contre la copie du code ou des actifs utilisés dans le navigateur.

Les détails peuvent être trouvés dans le [Emballage API et accord de format de fichier] (https://github.com/mamekudz/microJS2XXL/blob/main/docs/compiler/encrypted-packages.de-DE.md).

### Documentation et développement

- [Manuel en français (PDF)](https://github.com/mamekudz/microJS2XXL/blob/main/docs/microJS2XXL-fr.pdf)
- [Notes de version et détails de la migration](https://github.com/mamekudz/microJS2XXL/blob/main/RELEASE-NOTES.md)
- [Historique complet des versions](https://github.com/mamekudz/microJS2XXL/blob/main/RELEASES.json) · [Versions GitHub](https://github.com/mamekudz/microJS2XXL/releases)
- [Exigences d'initialisation du projet et du compilateur](https://github.com/mamekudz/microJS2XXL/blob/main/dev/PROJECT-INIT.md)

Dans une copie de travail du référentiel, `npm run project:init` installe les dépendances npm et recharge les chaînes d'outils natives Swift/Rust/Go spécifiées pour Ubuntu 24.04 x86_64, sous Windows également via WSL. `npm run project:doctor` vérifie cet état. Des cibles de langage supplémentaires nécessitent des compilateurs supplémentaires. Ces tâches font partie du développement du référentiel et ne constituent pas une condition d'installation pour chaque utilisateur npm.

Le référentiel contient des tâches Gulp pour l'initialisation, des exemples et de la documentation. `npm test` exécute les tests ; `npm run verify:targets` compare les cibles du langage natif une fois les compilateurs requis installés. Les tests de conversion réussis ne remplacent pas l’acceptation complète de l’application ou du jeu.

### Licence

MIT. Copyright © 2026 Meinolf Amekudzi. Voir [LICENCE](https://github.com/mamekudz/microJS2XXL/blob/main/LICENSE). La conversion ou le regroupement de programmes et d’actifs tiers ne modifie pas leurs licences.

---

## Русский

µJS2XXL переводит общую логику приложения в исходный код для девяти целей. На вход подают JavaScript с аннотациями или поддерживаемое подмножество TypeScript. Первые примеры используют C# по умолчанию. В главе 34 показано, как создать и проверить все девять вариантов. В примере используются скалярные значения. Перед переносом классов или коллекций проверьте TARGETS.json. За API браузера, графику, звук и сеть отвечает приложение.

### Установка

Необходимым условием является Node.js версии 20.

```sh
npm install --save-dev --save-exact gulp-mu-js2xxl@1.0.0
```

Бывший пакет `gulp-mu-js2cs` был переименован в `gulp-mu-js2xxl`. Во время миграции необходимо настроить зависимости пакетов и пути импорта.

### Быстрый старт

```js
import { ConvertMethodSource } from "gulp-mu-js2xxl";

const source = "function(/*#double*/value)/*#double*/ { return value * 2; }";
const csharp = ConvertMethodSource("Scale", source);
console.log(csharp);
```

Назначением по умолчанию является C#. Другой поддерживаемый целевой объект можно выбрать с помощью аргумента опции, например `{ target: "cpp" }`. Конвертер предоставляет исходный код; пользовательский проект предоставляет окружающее приложение, необходимую сопутствующую среду выполнения и компилятор.

### Расчёт стоимости доставки для девяти платформ

ShippingCents принимает вес в граммах, сумму заказа в центах и признак экспресс-доставки. При весе до 5 кг включительно стандартная доставка бесплатна от 7500 центов. За срочность добавляется 600 центов. Для заказа на 7500 центов экспресс-доставка стоит 600 центов при весе 5000 г и 1890 при 5001 г. Результат −1 означает, что доставка невозможна.

```js
import { ShippingCents } from
    "./node_modules/gulp-mu-js2xxl/examples/shipping/rates.mjs";
console.log(ShippingCents(5000, 7500, true)); // 600
console.log(ShippingCents(5001, 7500, true)); // 1890
```

Установите пакет и запустите генератор из каталога проекта. Он запишет исходный код в build/shipping. Запустите пример на Python и сравните одиннадцать строк с файлом expected.json в этом каталоге.

```sh
node node_modules/gulp-mu-js2xxl/examples/shipping/generate.mjs
python build/shipping/python/main.py
```

Установив все инструменты, запустите проверку. Скрипт собирает и запускает девять вариантов, включая WebAssembly через Rust. Он сравнивает 99 результатов с JavaScript и контрольными тарифами.

```sh
node node_modules/gulp-mu-js2xxl/examples/shipping/verify.mjs
```

[Исходные файлы и требования](https://github.com/mamekudz/microJS2XXL/tree/main/examples/shipping)

### Входной код TypeScript и прямая генерация

CompileSource проверяет входной код и возвращает фрагменты методов. Сохраните пример в файле .mjs и запустите его через Node.js. Программа выведет функцию на трёх языках. Для сборки приложения добавьте код среды выполнения из PortableRuntimeSources.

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

Для Python, Kotlin и Go функция CompileTypeScriptProject связывает именованные импорты в модулях, содержащих только объявления. Функции разных модулей могут вызывать друг друга. Инициализация на уровне модуля не поддерживается. Доступные только для чтения массивы, Map и Set сохраняют ссылки. Значениями Map могут быть только числа.

### Больше практических примеров

#### Скомпилируйте и запустите WebAssembly

Сохраните как generate-wasm.mjs и запустите с Node.js. Для этого скалярного примера требуется компилятор Rust с целевым адресом wasm32-unknown-unknown.

```js
import { ConvertMethodSource } from "gulp-mu-js2xxl";
import { writeFile } from "node:fs/promises";
const source = "function(/*#double*/value)/*#double*/" +
    "{ return value * 2; }";
await writeFile("module.rs",
    ConvertMethodSource("Scale", source, { target: "wasm" }));
```

Скомпилируйте сгенерированный файл Rust:

```sh
rustc --edition=2024 --target wasm32-unknown-unknown --crate-type cdylib module.rs -O -o module.wasm
```

Затем запустите этот модуль Node.js в том же каталоге. Результат — 6.

```js
import { readFile } from "node:fs/promises";
const { instance } = await WebAssembly.instantiate(
    await readFile("module.wasm"), {});
console.log(instance.exports.mu_Scale(3)); // 6
```

#### Шифрование байтов и восстановление их без изменений

На этом локальном пропуске показана отключенная упаковка API. Ключ существует только для этого процесса. Хранение ключей и авторизованный обмен ими в Интернете — это отдельные задачи; общий секрет не принадлежит постоянно общедоступному клиенту.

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

#### Загрузка незашифрованных уровней пользователя

В приложении браузера замените файл примера файлом, выбранным пользователем. Простой текст явно разрешен; Также необходимо проверить схему уровней игры. Никакой игровой код здесь не выполняется.

```js
import { LoadBytes } from "gulp-mu-js2xxl/browser";
const file = new File(['{"name":"User room"}'], "room.json",
    { type: "application/json" });
const result = await LoadBytes(file, { policy: "allow-plaintext" });
console.log(result.authenticated); // false
console.log(JSON.parse(new TextDecoder().decode(result.bytes)).name);
// User room
```

### Целевые языки и интеграции

| Цель | Доступный способ |
| --- | --- |
| C# и C++20 | Прямой вывод исходного кода с документированными контрактами для скалярных значений и эталонных сред выполнения |
| Rust и WebAssembly | Исходный код Rust; цель WASM затем компилируется в модуль `.wasm` с использованием Rust |
| Java/JVM | Исходный код Java и сопутствующая среда выполнения |
| Swift | Прямой вывод исходного кода с помощью среды выполнения Swift; альтернативно родное соединение Rust через C-ABI |
| Kotlin | Прямая генерация кода или адаптер JVM для сгенерированного кода Java |
| Python | Прямая генерация кода или подключение ядра Rust через ctypes |
| Go | Прямая генерация кода или подключение ядра Rust через cgo |
| TypeScript | Проверка типов входных функций и объявления типов для открытых API |

Синтаксис и семантика поддерживаются в различной степени в зависимости от цели. [Целевая матрица] (https://github.com/mamekudz/microJS2XXL/blob/main/TARGETS.json) и [Руководства по конвертированию] (https://github.com/mamekudz/microJS2XXL/tree/main/docs/compiler) имеют отношение к делу. Прямой вывод Swift включает классы, замыкания, коллекции и ограниченный движок UTF-16-RegExp. Ограничения расширенных функций RegExp и приемка устройств Apple описаны в [Соглашении Swift-RegExp](https://github.com/mamekudz/microJS2XXL/blob/main/docs/compiler/swift-regexp-018.de-DE.md).

### Упаковка файлов и загрузчик браузера

Шифрование и преобразование файлов — это отдельные API. Записи `/package`, `/node` и `/browser` позволяют аутентифицированную упаковку и загрузку произвольных байтов, таких как модули и ресурсы WASM. Незашифрованные пользовательские файлы можно разрешить с помощью явного правила загрузчика. Шифрование не обеспечивает полную защиту от копирования кода или ресурсов, используемых в браузере.

Подробности можно найти в [Соглашении об упаковке API и формате файла] (https://github.com/mamekudz/microJS2XXL/blob/main/docs/compiler/encrypted-packages.de-DE.md).

### Документация и разработка

- [Руководство на русском (PDF)](https://github.com/mamekudz/microJS2XXL/blob/main/docs/microJS2XXL-ru.pdf)
- [Примечания к выпуску и сведения о миграции] (https://github.com/mamekudz/microJS2XXL/blob/main/RELEASE-NOTES.md)
- [Полная история версий](https://github.com/mamekudz/microJS2XXL/blob/main/RELEASES.json) · [Выпуски GitHub](https://github.com/mamekudz/microJS2XXL/releases)
- [Требования к инициализации проекта и компилятору](https://github.com/mamekudz/microJS2XXL/blob/main/dev/PROJECT-INIT.md)

В рабочей копии репозитория `npm run project:init` устанавливает зависимости npm и перезагружает указанные собственные наборы инструментов Swift/Rust/Go для Ubuntu 24.04 x86_64, в Windows также через WSL. `npm run project:doctor` проверяет этот статус. Дополнительные языковые цели требуют дополнительных компиляторов. Эти задачи являются частью разработки репозитория и не являются обязательными для установки для каждого пользователя npm.

Репозиторий содержит задачи Gulp для инициализации, примеры и документацию. `npm test` запускает тесты; `npm run verify:targets` сравнивает целевые объекты на родном языке после установки необходимых компиляторов. Пройденные тесты конвертера не заменяют полную приемку приложения или игры.

### Лицензия

MIT. Copyright © 2026 Мейнольф Амекудзи. См. [ЛИЦЕНЗИЯ](https://github.com/mamekudz/microJS2XXL/blob/main/LICENSE). Преобразование или упаковка сторонних программ и ресурсов не приводит к изменению их лицензий.

---

## 日本語

µJS2XXL は共通のアプリケーションロジックを 9 種類のターゲット向けに変換します。入力には注釈付き JavaScript または対応範囲内の TypeScript を使います。最初の例では既定の C# を使い、第 34 章では全ターゲットの生成と検証を説明します。 この例はスカラー値を使います。クラスやコレクションを移植する前に TARGETS.json を確認してください。ブラウザー API、描画、音声、通信はアプリケーション側で用意します。

### インストール

前提条件はバージョン 20 の Node.js です。

```sh
npm install --save-dev --save-exact gulp-mu-js2xxl@1.0.0
```

以前のパッケージ `gulp-mu-js2cs` は、`gulp-mu-js2xxl` に名前が変更されました。移行中に、パッケージの依存関係とインポート パスを調整する必要があります。

### クイックスタート

```js
import { ConvertMethodSource } from "gulp-mu-js2xxl";

const source = "function(/*#double*/value)/*#double*/ { return value * 2; }";
const csharp = ConvertMethodSource("Scale", source);
console.log(csharp);
```

デフォルトの宛先は C# です。サポートされている別のターゲットは、`{ target: "cpp" }` などのオプション引数を介して選択できます。コンバーターはソース コードを提供します。ユーザー プロジェクトは、周囲のアプリケーション、必要な付随ランタイム、およびコンパイラーを提供します。

### 9 種類のターゲットで送料を計算する

ShippingCents は重量（グラム）、注文小計（セント）、速達の指定を受け取ります。5 kg 以下で小計が 7500 セント以上なら通常送料は無料です。速達は 600 セント加算されます。小計が 7500 セントの場合、速達送料は 5000 g で 600 セント、5001 g で 1890 セントです。−1 は配送不可を表します。

```js
import { ShippingCents } from
    "./node_modules/gulp-mu-js2xxl/examples/shipping/rates.mjs";
console.log(ShippingCents(5000, 7500, true)); // 600
console.log(ShippingCents(5001, 7500, true)); // 1890
```

パッケージのインストール後、プロジェクトのディレクトリで生成コマンドを実行します。ソースは build/shipping に出力されます。Python 版を実行し、出力の 11 行を同じディレクトリの expected.json と比較します。

```sh
node node_modules/gulp-mu-js2xxl/examples/shipping/generate.mjs
python build/shipping/python/main.py
```

必要なツールをすべてインストールしたら、検証スクリプトを実行します。Rust 経由の WebAssembly を含む全 9 種類をビルドして実行し、99 件の結果を JavaScript の実行結果と規定の料金に照らして確認します。

```sh
node node_modules/gulp-mu-js2xxl/examples/shipping/verify.mjs
```

[ソースと実行条件](https://github.com/mamekudz/microJS2XXL/tree/main/examples/shipping)

### TypeScript 入力とソースコードの直接生成

CompileSource は入力を検査してメソッドのコード片を返します。例を .mjs ファイルに保存して Node.js で実行すると、同じ関数が 3 言語で出力されます。アプリケーション側で PortableRuntimeSources のランタイムを追加してビルドします。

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

Python、Kotlin、Go では CompileTypeScriptProject が宣言だけのモジュール間で名前付きインポートを解決します。異なるモジュールの関数は相互に呼び出せます。モジュール直下の初期化には対応していません。読み取り専用の配列、Map、Set は参照を共有します。Map の値は数値に限られます。

### より実践的な例

#### WebAssembly をコンパイルして実行します

generate-wasm.mjs として保存し、Node.js で実行します。このスカラー例には、ターゲット wasm32-unknown-unknown を備えた Rust コンパイラーが必要です。

```js
import { ConvertMethodSource } from "gulp-mu-js2xxl";
import { writeFile } from "node:fs/promises";
const source = "function(/*#double*/value)/*#double*/" +
    "{ return value * 2; }";
await writeFile("module.rs",
    ConvertMethodSource("Scale", source, { target: "wasm" }));
```

生成された Rust ファイルをコンパイルします。

```sh
rustc --edition=2024 --target wasm32-unknown-unknown --crate-type cdylib module.rs -O -o module.wasm
```

次に、同じディレクトリでこの Node.js モジュールを実行します。結果は6です。

```js
import { readFile } from "node:fs/promises";
const { instance } = await WebAssembly.instantiate(
    await readFile("module.wasm"), {});
console.log(instance.exports.mu_Scale(3)); // 6
```

#### バイトを暗号化して変更せずに復元する

このローカル パスは、切断されたパッケージ API を示しています。キーはこのプロセスに対してのみ存在します。キーの保管と承認されたオンライン共有は別のタスクです。共有秘密は、パブリック クライアントに永続的に属するわけではありません。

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

#### 暗号化されていないユーザー レベルをロードする

ブラウザ アプリケーションでは、サンプル ファイルをユーザーが選択したファイルに置き換えます。プレーンテキストは明示的に許可されています。ゲームのレベルスキームも確認する必要があります。ここではゲームコードは実行されません。

```js
import { LoadBytes } from "gulp-mu-js2xxl/browser";
const file = new File(['{"name":"User room"}'], "room.json",
    { type: "application/json" });
const result = await LoadBytes(file, { policy: "allow-plaintext" });
console.log(result.authenticated); // false
console.log(JSON.parse(new TextDecoder().decode(result.bytes)).name);
// User room
```

### 出力先言語と連携

|ターゲット |利用可能な方法 |
| --- | --- |
| C# および C++20 |スカラー値と参照ランタイムの文書化された契約を含むソース コードの直接出力 |
| Rust および WebAssembly | Rust ソースコード; WASM ターゲットは、Rust | を使用して `.wasm` モジュールにコンパイルされます。
| Java/JVM | Java ソース コードと付随するランタイム |
| Swift | ソースコードの直接生成 / または Rust とのネイティブ連携 (C ABI) |
| Kotlin | ソースコードの直接生成 または生成した Java コード用の JVM アダプター |
| Python | ソースコードの直接生成 / または Rust とのネイティブ連携 (ctypes) |
| Go | ソースコードの直接生成 / または Rust とのネイティブ連携 (cgo) |
| TypeScript | 対応する入力関数の型検査と公開 API の型宣言 |

構文とセマンティクスは、ターゲットに応じてさまざまな程度でサポートされます。 [ターゲット マトリクス](https://github.com/mamekudz/microJS2XXL/blob/main/TARGETS.json)と[コンバータ ガイド](https://github.com/mamekudz/microJS2XXL/tree/main/docs/compiler)が該当します。直接の Swift 出力には、クラス、クロージャ、コレクション、および限定された UTF-16 ～ RegExp エンジンが含まれます。拡張された RegExp 機能の制限と Apple デバイスの受け入れについては、[Swift-RegExp 契約](https://github.com/mamekudz/microJS2XXL/blob/main/docs/compiler/swift-regexp-018.de-DE.md) に記載されています。

### ファイルのパッケージ化とブラウザー ローダー

ファイルの暗号化と変換は別の API です。 `/package`、`/node`、および `/browser` エントリにより、認証されたパッケージ化と、WASM モジュールやアセットなどの任意のバイトのロードが可能になります。暗号化されていないユーザー ファイルは、明示的なローダー ルールを介して許可できます。暗号化は、ブラウザで使用されるコードやアセットに対する完全なコピー保護を提供しません。

詳細については、[API のパッケージングおよびファイル形式の契約](https://github.com/mamekudz/microJS2XXL/blob/main/docs/compiler/encrypted-packages.de-DE.md) を参照してください。

### ドキュメントと開発

- [日本語マニュアル (PDF)](https://github.com/mamekudz/microJS2XXL/blob/main/docs/microJS2XXL-ja.pdf)
- [リリースノートと移行の詳細](https://github.com/mamekudz/microJS2XXL/blob/main/RELEASE-NOTES.md)
- [完全なバージョン履歴](https://github.com/mamekudz/microJS2XXL/blob/main/RELEASES.json) · [GitHub リリース](https://github.com/mamekudz/microJS2XXL/releases)
- [プロジェクトの初期化とコンパイラの要件](https://github.com/mamekudz/microJS2XXL/blob/main/dev/PROJECT-INIT.md)

リポジトリの作業コピーで、`npm run project:init` は npm 依存関係をインストールし、Ubuntu 24.04 x86_64 用の指定されたネイティブ Swift/Rust/Go ツールチェーンを Windows 上でも WSL 経由で再ロードします。 `npm run project:doctor` はこのステータスをチェックします。追加の言語ターゲットには追加のコンパイラが必要です。これらのタスクはリポジトリ開発の一部であり、すべての npm ユーザーにとってインストール要件ではありません。

リポジトリには、初期化用の Gulp タスク、サンプル、ドキュメントが含まれています。 `npm test` はテストを実行します。 `npm run verify:targets` は、必要なコンパイラーがインストールされると、ネイティブ言語ターゲットを比較します。コンバータ テストに合格したことは、アプリケーションやゲームの完全な承認に代わるものではありません。

### ライセンス

MIT。著作権 © 2026 Meinolf Amekudzi. [ライセンス](https://github.com/mamekudz/microJS2XXL/blob/main/LICENSE)を参照してください。サードパーティのプログラムやアセットを変換またはパッケージ化しても、ライセンスは変更されません。

---

## 한국어

µJS2XXL은 공통 애플리케이션 로직을 아홉 가지 대상의 소스 코드로 변환합니다. 주석이 있는 JavaScript 또는 지원 범위 내의 TypeScript를 입력합니다. 첫 예제에서는 기본 대상인 C#을 사용합니다. 34장에서는 아홉 가지 결과물을 생성하고 검증하는 방법을 설명합니다. 이 예제는 스칼라 값을 사용합니다. 클래스나 컬렉션을 이식하기 전에 TARGETS.json을 확인하세요. 브라우저 API, 그래픽, 오디오 및 네트워크는 애플리케이션에서 제공합니다.

### 설치

전제 조건은 버전 20부터 Node.js입니다.

```sh
npm install --save-dev --save-exact gulp-mu-js2xxl@1.0.0
```

이전 패키지 `gulp-mu-js2cs`는 `gulp-mu-js2xxl`로 이름이 변경되었습니다. 마이그레이션 중에 패키지 종속성과 가져오기 경로를 조정해야 합니다.

### 빠른 시작

```js
import { ConvertMethodSource } from "gulp-mu-js2xxl";

const source = "function(/*#double*/value)/*#double*/ { return value * 2; }";
const csharp = ConvertMethodSource("Scale", source);
console.log(csharp);
```

기본 대상은 C#입니다. `{ target: "cpp" }`와 같은 옵션 인수를 통해 지원되는 다른 대상을 선택할 수 있습니다. 변환기는 소스 코드를 제공합니다. 사용자 프로젝트는 주변 애플리케이션, 필수 동반 런타임 및 컴파일러를 제공합니다.

### 아홉 가지 대상에서 배송비 계산하기

ShippingCents는 무게(g), 주문 소계(센트), 특급 배송 여부를 받습니다. 무게가 5 kg 이하이고 주문액이 7500센트 이상이면 일반 배송은 무료입니다. 특급 배송은 600센트를 추가합니다. 주문액이 7500센트라면 특급 배송비는 5000 g에서 600센트이고 5001 g에서 1890센트입니다. −1은 배송할 수 없다는 뜻입니다.

```js
import { ShippingCents } from
    "./node_modules/gulp-mu-js2xxl/examples/shipping/rates.mjs";
console.log(ShippingCents(5000, 7500, true)); // 600
console.log(ShippingCents(5001, 7500, true)); // 1890
```

패키지를 설치한 뒤 프로젝트 디렉터리에서 생성기를 실행합니다. 소스 파일은 build/shipping에 저장됩니다. Python 예제를 실행하고 출력된 11줄을 같은 디렉터리의 expected.json과 비교합니다.

```sh
node node_modules/gulp-mu-js2xxl/examples/shipping/generate.mjs
python build/shipping/python/main.py
```

도구를 모두 설치한 뒤 검증 스크립트를 실행합니다. Rust를 거쳐 생성한 WebAssembly를 포함해 아홉 가지 결과물을 빌드하고 실행합니다. 99개 결과를 JavaScript의 계산 결과 및 예상 요금과 비교합니다.

```sh
node node_modules/gulp-mu-js2xxl/examples/shipping/verify.mjs
```

[소스 파일 및 요구 사항](https://github.com/mamekudz/microJS2XXL/tree/main/examples/shipping)

### TypeScript 입력과 소스 코드 직접 생성

CompileSource는 입력을 검사하고 메서드 코드 조각을 반환합니다. 예제를 .mjs 파일로 저장하고 Node.js로 실행하면 같은 함수가 세 가지 언어로 출력됩니다. 애플리케이션에서 PortableRuntimeSources의 런타임을 추가하고 빌드합니다.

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

Python, Kotlin, Go에서는 CompileTypeScriptProject가 선언만 포함하는 모듈의 이름 있는 가져오기를 연결합니다. 서로 다른 모듈의 함수가 서로를 호출할 수 있습니다. 모듈 최상위 초기화는 지원하지 않습니다. 읽기 전용 배열, Map, Set은 참조를 공유합니다. Map의 값은 숫자여야 합니다.

### 더 실제적인 예

#### WebAssembly 컴파일 및 실행

generate-wasm.mjs로 저장하고 Node.js로 실행합니다. 이 스칼라 예제에는 대상 wasm32-unknown-unknown가 있는 Rust 컴파일러가 필요합니다.

```js
import { ConvertMethodSource } from "gulp-mu-js2xxl";
import { writeFile } from "node:fs/promises";
const source = "function(/*#double*/value)/*#double*/" +
    "{ return value * 2; }";
await writeFile("module.rs",
    ConvertMethodSource("Scale", source, { target: "wasm" }));
```

생성된 Rust 파일을 컴파일합니다.

```sh
rustc --edition=2024 --target wasm32-unknown-unknown --crate-type cdylib module.rs -O -o module.wasm
```

그런 다음 동일한 디렉토리에서 이 Node.js 모듈을 실행하십시오. 결과는 6입니다.

```js
import { readFile } from "node:fs/promises";
const { instance } = await WebAssembly.instantiate(
    await readFile("module.wasm"), {});
console.log(instance.exports.mu_Scale(3)); // 6
```

#### 바이트를 암호화하고 변경되지 않은 상태로 복구

이 로컬 패스는 연결이 끊어진 패키징 API를 보여줍니다. 키는 이 프로세스에만 존재합니다. 키 저장과 승인된 온라인 공유는 별도의 작업입니다. 공유 비밀은 공개 클라이언트에 영구적으로 속하지 않습니다.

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

#### 암호화되지 않은 사용자 레벨 로드

브라우저 애플리케이션에서 예제 파일을 사용자가 선택한 파일로 바꿉니다. 일반 텍스트는 명시적으로 허용됩니다. 게임의 레벨 체계도 확인해야 합니다. 여기서는 게임 코드가 실행되지 않습니다.

```js
import { LoadBytes } from "gulp-mu-js2xxl/browser";
const file = new File(['{"name":"User room"}'], "room.json",
    { type: "application/json" });
const result = await LoadBytes(file, { policy: "allow-plaintext" });
console.log(result.authenticated); // false
console.log(JSON.parse(new TextDecoder().decode(result.bytes)).name);
// User room
```

### 대상 언어 및 연동

| 대상 | 사용 가능한 방법 |
| --- | --- |
| C# 및 C++20 | 스칼라 값 및 참조 런타임에 대한 문서화된 계약이 포함된 직접 소스 코드 출력 |
| Rust 및 WebAssembly | Rust 소스 코드; 그런 다음 WASM 대상은 Rust |를 사용하여 `.wasm` 모듈로 컴파일됩니다.
| Java/JVM | Java 소스 코드 및 관련 런타임 |
| Swift | 소스 코드 직접 생성 / 또는 Rust 네이티브 연동 (C ABI) |
| Kotlin | 소스 코드 직접 생성 또는 생성된 Java 코드용 JVM 어댑터 |
| Python | 소스 코드 직접 생성 / 또는 Rust 네이티브 연동 (ctypes) |
| Go | 소스 코드 직접 생성 / 또는 Rust 네이티브 연동 (cgo) |
| TypeScript | 지원되는 입력 함수의 타입 검사 및 공개 API 타입 선언 |

구문과 의미는 대상에 따라 다양한 수준으로 지원됩니다. [대상 매트릭스](https://github.com/mamekudz/microJS2XXL/blob/main/TARGETS.json) 및 [변환기 가이드](https://github.com/mamekudz/microJS2XXL/tree/main/docs/compiler)가 관련됩니다. 직접 Swift 출력에는 클래스, 클로저, 컬렉션 및 제한된 UTF-16-RegExp 엔진이 포함됩니다. 확장된 RegExp 기능 및 Apple 장치 승인의 제한은 [Swift-RegExp 계약](https://github.com/mamekudz/microJS2XXL/blob/main/docs/compiler/swift-regexp-018.de-DE.md)에 설명되어 있습니다.

### 파일 패키징 및 브라우저 로더

파일 암호화 및 변환은 별도의 API입니다. `/package`, `/node` 및 `/browser` 항목을 사용하면 인증된 패키징과 WASM 모듈 및 자산과 같은 임의 바이트의 로드가 가능합니다. 암호화되지 않은 사용자 파일은 명시적 로더 규칙을 통해 허용될 수 있습니다. 암호화는 브라우저에서 사용되는 코드나 자산에 대한 완전한 복사 방지 기능을 제공하지 않습니다.

자세한 내용은 [패키징 API 및 파일 형식 계약](https://github.com/mamekudz/microJS2XXL/blob/main/docs/compiler/encrypted-packages.de-DE.md)에서 확인할 수 있습니다.

### 문서화 및 개발

- [한국어 설명서 (PDF)](https://github.com/mamekudz/microJS2XXL/blob/main/docs/microJS2XXL-ko.pdf)
- [릴리스 노트 및 마이그레이션 세부 정보](https://github.com/mamekudz/microJS2XXL/blob/main/RELEASE-NOTES.md)
- [전체 버전 내역](https://github.com/mamekudz/microJS2XXL/blob/main/RELEASES.json) · [GitHub 출시](https://github.com/mamekudz/microJS2XXL/releases)
- [프로젝트 초기화 및 컴파일러 요구사항](https://github.com/mamekudz/microJS2XXL/blob/main/dev/PROJECT-INIT.md)

저장소 작업 복사본에서 `npm run project:init`는 npm 종속성을 설치하고 WSL을 통해 Windows에서 Ubuntu 24.04 x86_64용 지정된 기본 Swift/Rust/Go 도구 체인을 다시 로드합니다. `npm run project:doctor`는 이 상태를 확인합니다. 추가 언어 대상에는 추가 컴파일러가 필요합니다. 이러한 작업은 저장소 개발의 일부이며 모든 npm 사용자의 설치 요구 사항은 아닙니다.

저장소에는 초기화, 예제 및 문서화를 위한 Gulp 작업이 포함되어 있습니다. `npm test`가 테스트를 실행합니다. `npm run verify:targets`는 필수 컴파일러가 설치되면 모국어 대상을 비교합니다. 통과한 변환기 테스트는 전체 응용 프로그램 또는 게임 승인을 대체하지 않습니다.

### 라이센스

MIT. 저작권 © 2026 Meinolf Amekudzi. [라이센스](https://github.com/mamekudz/microJS2XXL/blob/main/LICENSE)를 참조하세요. 타사 프로그램 및 자산을 변환하거나 패키징해도 해당 라이선스는 변경되지 않습니다.

---

## 简体中文

µJS2XXL 将共用的应用逻辑转换为九种目标代码。输入可以是带注释的 JavaScript 或支持范围内的 TypeScript。前面的示例默认使用 C#。第 34 章介绍如何生成并验证全部九种结果。 本例使用标量值。移植类或集合前请查阅 TARGETS.json。浏览器 API、图形、音频和网络功能由应用程序提供。

### 安装

先决条件是版本 20 中的 Node.js。

```sh
npm install --save-dev --save-exact gulp-mu-js2xxl@1.0.0
```

之前的封装 `gulp-mu-js2cs` 已更名为 `gulp-mu-js2xxl`。在迁移过程中，必须调整包依赖关系和导入路径。

### 快速开始

```js
import { ConvertMethodSource } from "gulp-mu-js2xxl";

const source = "function(/*#double*/value)/*#double*/ { return value * 2; }";
const csharp = ConvertMethodSource("Scale", source);
console.log(csharp);
```

默认目的地是 C#。可以通过选项参数选择另一个支持的目标，例如 `{ target: "cpp" }`。转换器提供源代码；用户项目提供周围的应用程序、所需的附带运行时和编译器。

### 在九种目标环境中计算运费

ShippingCents 接收重量（克）、订单小计（美分）和加急标志。重量不超过 5 千克且小计达到 7500 美分时，普通配送免费。加急配送另加 600 美分。订单小计为 7500 美分时，5000 克的加急运费为 600 美分，5001 克则为 1890 美分。返回 −1 表示无法配送。

```js
import { ShippingCents } from
    "./node_modules/gulp-mu-js2xxl/examples/shipping/rates.mjs";
console.log(ShippingCents(5000, 7500, true)); // 600
console.log(ShippingCents(5001, 7500, true)); // 1890
```

安装包后，在项目目录运行生成器。源文件将写入 build/shipping。运行 Python 示例，将输出的 11 行与该目录中的 expected.json 比较。

```sh
node node_modules/gulp-mu-js2xxl/examples/shipping/generate.mjs
python build/shipping/python/main.py
```

安装所有工具后，运行验证脚本。它会构建并运行全部九种版本，包括由 Rust 编译的 WebAssembly，并将 99 个结果与 JavaScript 计算结果和预定运费逐一核对。

```sh
node node_modules/gulp-mu-js2xxl/examples/shipping/verify.mjs
```

[源文件和运行条件](https://github.com/mamekudz/microJS2XXL/tree/main/examples/shipping)

### TypeScript 输入与直接生成代码

CompileSource 检查输入并返回方法代码片段。将示例保存为 .mjs 文件并用 Node.js 运行，即可看到同一函数的三种语言版本。应用程序需要加入 PortableRuntimeSources 提供的运行时并完成构建。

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

对于 Python、Kotlin 和 Go，CompileTypeScriptProject 可以链接仅含声明的模块中的具名导入。不同模块中的函数可以互相调用，但不支持模块顶层初始化。只读数组、Map 和 Set 保留原有引用。Map 的值必须为数字。

### 更多实际例子

#### 编译并运行WebAssembly

保存为 generate-wasm.mjs 并使用 Node.js 运行。此标量示例需要带有目标 wasm32-unknown-unknown 的 Rust 编译器。

```js
import { ConvertMethodSource } from "gulp-mu-js2xxl";
import { writeFile } from "node:fs/promises";
const source = "function(/*#double*/value)/*#double*/" +
    "{ return value * 2; }";
await writeFile("module.rs",
    ConvertMethodSource("Scale", source, { target: "wasm" }));
```

编译生成的Rust文件：

```sh
rustc --edition=2024 --target wasm32-unknown-unknown --crate-type cdylib module.rs -O -o module.wasm
```

然后在同一目录中运行这个Node.js模块。结果是 6。

```js
import { readFile } from "node:fs/promises";
const { instance } = await WebAssembly.instantiate(
    await readFile("module.wasm"), {});
console.log(instance.exports.mu_Scale(3)); // 6
```

#### 加密字节并按原样恢复它们

此本地通行证显示断开连接的包装 API。密钥仅针对此过程而存在。密钥存储和授权在线共享是独立的任务；共享秘密并不永久属于公共客户端。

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

#### 加载未加密的用户级别

在浏览器应用程序中，将示例文件替换为用户选择的文件。明确允许使用纯文本；还必须检查游戏的关卡方案。这里没有执行任何游戏代码。

```js
import { LoadBytes } from "gulp-mu-js2xxl/browser";
const file = new File(['{"name":"User room"}'], "room.json",
    { type: "application/json" });
const result = await LoadBytes(file, { policy: "allow-plaintext" });
console.log(result.authenticated); // false
console.log(JSON.parse(new TextDecoder().decode(result.bytes)).name);
// User room
```

### 目标语言与集成

|目标|可用方式|
| --- | --- |
| C# 和 C++20 |直接源代码输出，带有标量值和参考运行时的记录合同 |
| Rust 和 WebAssembly | Rust源代码；然后使用 Rust 将 WASM 目标编译为 `.wasm` 模块 |
| Java/JVM | Java 源代码和随附的运行时 |
| Swift | 直接生成源代码 / 或通过原生接口调用 Rust (C ABI) |
| Kotlin | 直接生成源代码 或为生成的 Java 代码提供 JVM 适配器 |
| Python | 直接生成源代码 / 或通过原生接口调用 Rust (ctypes) |
| Go | 直接生成源代码 / 或通过原生接口调用 Rust (cgo) |
| TypeScript | 对支持的输入函数进行类型检查，并为公共 API 提供类型声明 |

根据目标不同程度地支持语法和语义。 [目标矩阵](https://github.com/mamekudz/microJS2XXL/blob/main/TARGETS.json) 和[转换器指南](https://github.com/mamekudz/microJS2XXL/tree/main/docs/compiler) 相关。直接 Swift 输出包括类、闭包、集合和有限的 UTF-16-RegExp 引擎。扩展的 RegExp 功能和 Apple 设备接受的限制在 [Swift-RegExp 协议](https://github.com/mamekudz/microJS2XXL/blob/main/docs/compiler/swift-regexp-018.de-DE.md) 中描述。

### 文件打包和浏览器加载器

文件加密和转换是单独的 API。 `/package`、`/node` 和 `/browser` 条目支持经过身份验证的打包和任意字节的加载，例如 WASM 模块和资产。可以通过显式加载器规则允许未加密的用户文件。加密不能为浏览器中使用的代码或资产提供完整的复制保护。

详情请参见【打包API及文件格式协议】(https://github.com/mamekudz/microJS2XXL/blob/main/docs/compiler/encrypted-packages.de-DE.md)。

### 文档和开发

- [简体中文手册 (PDF)](https://github.com/mamekudz/microJS2XXL/blob/main/docs/microJS2XXL-zh.pdf)
- [发行说明和迁移详细信息](https://github.com/mamekudz/microJS2XXL/blob/main/RELEASE-NOTES.md)
- [完整版本历史记录](https://github.com/mamekudz/microJS2XXL/blob/main/RELEASES.json) · [GitHub 发布](https://github.com/mamekudz/microJS2XXL/releases)
- [项目初始化和编译要求](https://github.com/mamekudz/microJS2XXL/blob/main/dev/PROJECT-INIT.md)

在存储库工作副本中，`npm run project:init` 安装 npm 依赖项并重新加载适用于 Ubuntu 24.04 x86_64 的指定本机 Swift/Rust/Go 工具链（在 Windows 上也通过 WSL）。 `npm run project:doctor` 检查此状态。额外的语言目标需要额外的编译器。这些任务是存储库开发的一部分，并不是每个 npm 用户的安装要求。

该存储库包含用于初始化、示例和文档的 Gulp 任务。 `npm test` 运行测试；一旦安装了所需的编译器，`npm run verify:targets` 就会比较本机语言目标。通过的转换器测试并不取代完整的应用程序或游戏验收。

### 许可证

MIT。版权所有 © 2026 迈诺夫·阿梅库兹。请参阅[许可证](https://github.com/mamekudz/microJS2XXL/blob/main/LICENSE)。第三方程序和资产的转换或打包不会改变其许可证。
