## Deutsch

µJS2XXL übersetzt gemeinsame Anwendungslogik in Quellcode für zehn Ziele. Als Eingabe dienen annotiertes JavaScript oder unterstützte Teile von TypeScript. Die ersten Beispiele verwenden standardmäßig C#. Kapitel 34 zeigt die Erzeugung und Prüfung von neun Varianten.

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

Für Python, Kotlin und Go verknüpft `CompileTypeScriptProject` benannte Importe und führt `const`- und `let`-Initialisierer einmal in Abhängigkeitsreihenfolge aus. Reine Typimporte lösen keine Ausführung aus. Unäre Callbacks unterstützen Zahlen, Strings und boolesche Werte als Ein- und Ausgabe. Maps können auch Strings, boolesche Werte und Objektreferenzen speichern.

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
| PHP | Funktionen, Closures, dichte Arrays, Map, Set und Klassen (`MuScalar.php`) |
| TypeScript | Typgeprüfte Eingabe für unterstützte Funktionen und Typdeklarationen für die öffentlichen APIs |

Syntax und Semantik werden je Ziel unterschiedlich weit unterstützt. Maßgeblich sind die [Zielmatrix](https://github.com/mamekudz/microJS2XXL/blob/main/TARGETS.json) und die [Konverterleitfäden](https://github.com/mamekudz/microJS2XXL/tree/main/docs/compiler). Die direkte Swift-Ausgabe umfasst Klassen, Closures, Collections und eine begrenzte UTF-16-RegExp-Engine. Die Grenzen erweiterter RegExp-Funktionen und der Apple-Geräteabnahme beschreibt der [Swift-RegExp-Vertrag](https://github.com/mamekudz/microJS2XXL/blob/main/docs/compiler/swift-regexp-018.de-DE.md).

### PHP 8.4 CLI

Als `generate.mjs` speichern und mit `node generate.mjs` ausführen. `php example.php` gibt `12` aus.

```js
import { readFileSync, writeFileSync } from "node:fs";
import { CompileTypeScriptProject, PortableRuntimeSources } from "gulp-mu-js2xxl/compiler";

const files = {
    "prices.ts": `export function Minimum(): number { return 0; }
    export default class PriceList {
        constructor(public items: number[]) {}
        get total(): number {
            const prices = new Map<number, number>();
            prices.set(1, 5).set(2, 7);
            let sum = 0;
            for (const id of this.items) sum += prices.get(id) ?? 0;
            return sum;
        }
    }`,
    "source.ts": `import Base, * as catalog from "./prices";
    export async function ReadMinimum(path: string): Promise<number> {
        const prices = await import(path);
        return prices.Minimum();
    }
    export class Basket extends Base {
        #discount = 0;
        constructor(items: number[], rebate: number = 0) {
            super(items);
            this.rebate = rebate;
        }
        #clamp(min: number, value: number): number { return Math.max(min, value); }
        private set rebate(value: number) {
            const limits: [number] = [catalog.Minimum()];
            const clamp = this.#clamp.bind(this, ...limits);
            this.#discount = clamp(value);
        }
        private get rebate(): number { return this.#discount; }
        override get total(): number { return super.total - this.rebate; }
        async delayedTotal(): Promise<number> {
            await new Promise<void>(resolve => setTimeout(resolve, 1));
            return this.total;
        }
        async *[Symbol.asyncIterator]() { yield await this.delayedTotal(); }
    }
    export async function First(basket: Basket): Promise<number> {
        for await (const total of basket) return total;
        return 0;
    }`
};
const [php] = CompileTypeScriptProject("source.ts", files, { targets: ["php"] }).outputs;
const runtime = readFileSync(PortableRuntimeSources.php, "utf8");
const program = [runtime, ...php.methods.map(m => m.source),
    "$basket = new MuClass_Basket(new MuArray([1.0, 2.0]), MuPromise::await(mu_ReadMinimum('./prices')) - 2.0);",
    "echo MuPromise::await(mu_First($basket));"
];
writeFileSync("example.php", program.join("\n"), { flag: "wx" });
```

Der Warenkorb addiert 5 und 7 und liefert 12. Kapitel 35 erklärt die PHP-Laufzeit und zeigt, wie du eine Ansicht als PNG ausgibst.

#### Layout und laufende Bilder

Speichere dieses Beispiel als view.php neben node_modules. Lege in der Umgebung NODE_BIN und CHROME_BIN als vollständige Pfade zu Node.js und Chromium fest. php view.php erzeugt eine PNG-Datei mit zwei Spalten. Dafür muss PHP proc_open erlauben.

```php
<?php
$dir = __DIR__ . '/node_modules/gulp-mu-js2xxl/src/runtime/php';
require $dir . '/MuScalar.php';
MuEventTarget::useLiveChromium(
    getenv('NODE_BIN'), getenv('CHROME_BIN'), $dir . '/render.mjs'
);
try {
    MuEventTarget::viewport(320, 80);
    $doc = MuEventTarget::document();
    $row = $doc->createElement('section');
    $row->setAttribute('style',
        'display:grid;grid-template-columns:2fr 1fr;' .
        'background:#e8f4ff;padding:20px;font:24px sans-serif');
    foreach (['3 × 4 EUR', '12 EUR'] as $label) {
        $cell = $doc->createElement('span');
        $cell->put('textContent', $label);
        $row->appendChild($cell);
    }
    $doc->get('body')->appendChild($row);
    file_put_contents('total.png', $doc->renderPng());
} finally {
    MuEventTarget::useGd();
}
```

Der Renderer verwendet Chromium für Flexbox, Grid, mehrsprachigen Text und offene oder geschlossene Shadow-Bäume mit Slots. useLiveChromium hält den Browser für weitere Bilder offen. requestAnimationFrame plant den nächsten Aufruf. renderPng wartet auf die Bilddaten. Eine feste Bildrate ist nicht garantiert. Für einfache Rechtecke genügt GD.

#### Netzwerk und Dateien

Der Host gibt den Netzwerkzugriff frei. configure arbeitet lokal. connect sendet synchron, connectAsync benötigt cURL mit asynchronem DNS. Beide begrenzen GET und POST auf einen Ursprung und folgen keinen Weiterleitungen.

Lade CSS, Bilder und WOFF-Schriften einzeln mit loadResource. Für Uploads übergibt der Host einen Stream an MuUpload::fromStream und wählt die Datei mit selectFiles aus. Ein Dateiname allein öffnet keine lokale Datei.

### Von JavaScript zur WASM-Webseite

Speichere beide Beispiele nacheinander in demo.mjs. Du brauchst Node.js ab 20, Rust mit Edition 2024 und das Ziel wasm32-unknown-unknown. Verwende nur vertrauenswürdige Quellen. Der erste Teil verdoppelt 3,5 und gibt 7 aus.

```js
import { BuildWasm } from "gulp-mu-js2xxl/wasm";

const source = "function(/*#double*/x)/*#double*/{return 2*x;}";
const { bytes } = await BuildWasm({
  runtime: false, options: { rustCompatibility: false },
  methods: [{ name: "Twice", source }],
  requiredExports: ["mu_Twice"]
});
const { instance } = await WebAssembly.instantiate(bytes);
console.log(instance.exports.mu_Twice(3.5)); // 7
```

#### Vorhandenen Rust-Code verwenden

BuildWasm übersetzt Methoden und Klassen. Wenn dein Build bereits vollständigen Rust-Code erzeugt, übergib ihn an CompileWasm. InspectWasm prüft vorhandene Bytes. Standardmäßig sind keine Importe erlaubt. Begrenze Exporte mit allowedExports und teste die Funktionssignaturen durch echte Aufrufe.

#### Dateien verpacken und laden

```js
import { PackageSite } from "gulp-mu-js2xxl/site";

const html = `<!doctype html><body><script type="module">
const wasm = await fetch("./core.wasm");
const mod = await WebAssembly.instantiateStreaming(wasm);
document.body.append(String(mod.instance.exports.mu_Twice(3.5)));
</script>`;
await PackageSite({
  project: "demo", version: "1.0.0", outputDir: "demo-release",
  access: "public-anonymous", compression: "auto",
  chunkBytes: 1024 * 1024,
  files: [
    { name: "index.html", bytes: new TextEncoder().encode(html) },
    { name: "core.wasm", bytes }
  ]
});
```

Führe node demo.mjs aus. Der Ordner demo-release muss neu sein. Stelle ihn über localhost oder HTTPS bereit und öffne die Startseite. Der Service Worker liefert das Modul aus. Im Browser erscheint 7.

Für große Dateien nutze path anstelle von bytes. Bei auto komprimiert der Paketierer jeden Abschnitt vor der Verschlüsselung nur dann mit gzip, wenn er kleiner wird. Der Worker prüft für eine Range-Anfrage nur die benötigten Abschnitte.

Bei public-anonymous ist der Schlüssel öffentlich. Für Zugriffskontrolle nutze external und prüfe die Sitzung auf dem Server, bevor resolveKey den Schlüssel erhält. Erlaube Klartext nur für separat geprüfte Anwenderdateien.

### Dateipaketierung und Browserloader

Dateiverschlüsselung und Konvertierung sind getrennte APIs. Die Einstiege `/package`, `/node` und `/browser` ermöglichen authentifizierte Paketierung und das Laden beliebiger Bytes, etwa von WASM-Modulen und Assets. Unverschlüsselte Anwenderdateien können über eine ausdrückliche Loader-Regel zugelassen werden. Verschlüsselung bietet keinen vollständigen Kopierschutz für Code oder Assets, die im Browser verwendet werden.

Details stehen im [Vertrag zur Paketierungs-API und zum Dateiformat](https://github.com/mamekudz/microJS2XXL/blob/main/docs/compiler/encrypted-packages.de-DE.md).

### Von C# zu JavaScript, PHP und WASM

Das Schwesterprojekt [µXXL2JS](https://github.com/mamekudz/microXXL2JS) (gulp-mu-xxl2js) erzeugt aus unterstützten C#-Funktionen TypeScript zum Weiterbearbeiten und annotiertes JavaScript für µJS2XXL. So lässt sich dieselbe Berechnung im Browser und in anderen Zielsprachen nutzen. Die Annotationen unterscheiden etwa int und uint, die in TypeScript beide als number erscheinen.

Installiere beide Pakete im selben Projekt. Für C# benötigt µXXL2JS die .NET-8-Runtime. Speichere die Klasse als Demo.cs und das Skript als bridge.mjs.

```sh
npm install --save-dev gulp-mu-xxl2js@0.1.2
```

```csharp
public static class Demo {
    public static double Twice(double value) => value * 2.0;
}
```

ConvertProject akzeptiert bei language die Namen csharp, cs und c# sowie javascript, js, typescript und ts unabhängig von Groß- und Kleinschreibung. via wählt javascript oder typescript für die Übergabe im Speicher.

```js
import { readFileSync, writeFileSync } from "node:fs";
import { ConvertProject } from "gulp-mu-js2xxl";
import { PortableRuntimeSources } from "gulp-mu-js2xxl/compiler";

const { contract, outputs } = await ConvertProject({
  source: readFileSync("Demo.cs", "utf8"),
  sourceId: "Demo.cs", language: "C#",
  via: "typescript", targets: ["php", "wasm"]
});
writeFileSync("Demo.mjs", contract.javascript);
const runtime = readFileSync(PortableRuntimeSources.php, "utf8");
writeFileSync("Demo.php", [
  runtime, outputs[0].methods[0].source, "echo mu_Twice(3.5);"
].join("\n"));
const { Twice } = await import("./Demo.mjs");
console.log(Twice(3.5));
```

Führe node bridge.mjs und danach php Demo.php mit PHP 8.4 aus. Beide geben 7 aus. Erst der Beispielaufruf importiert das erzeugte JavaScript. Verwende dafür nur vertrauenswürdigen Code. Das Ziel wasm liefert Rust-Quelltext für den späteren Build.

Die folgenden Varianten gelten auch für via (JS/TS) und die jeweiligen Ausgabeziele. Gleiche Ziele wie cs und C# dürfen nur einmal vorkommen.

```text
JavaScript  js, mjs, cjs, ecmascript     TypeScript  ts, mts, cts
C#          cs, csharp, c-sharp          C++         cpp, cc, cxx, cplusplus
Rust        rs, rustlang                 WebAssembly wasm
Java        java, .java                  Kotlin      kt, kts
Swift       swiftlang, .swift            PHP         php8, .php
Python      py, py3, python3             Go          golang, .go
```

#### Klassen direkt übergeben

Wenn das Ergebnis von µXXL2JS bereits vorliegt, übernimmt CompileXXL2JS die ganze unterstützte Klasse mit Konstruktor, Eigenschaft und Methode. Speichere das Beispiel als counter.mjs.

```js
import { compileSource } from "gulp-mu-xxl2js";
import { CompileXXL2JS } from "gulp-mu-js2xxl/compiler";

const source = `public class Counter {
  public double Value { get; set; }
  public Counter(double value) { Value = value; }
  public double Add(double n) { Value += n; return Value; }
}`;
const input = compileSource(source, {
  language: "cs", targets: ["typescript"]
});
const { outputs } = await CompileXXL2JS(input, {
  source, sourceId: "Counter.cs", targets: ["php", "swift"]
});
console.log(outputs.map(o => o.classes[0].name).join(", "));
```

node counter.mjs gibt Counter, Counter aus. Die Quelltexte für PHP und Swift stehen jeweils in classes[0].source. Die unterstützten Klassenmerkmale hängen vom Ziel ab.

contract enthält die kanonische Eingabesprache, native Typen und Symbole. Die Übergabe prüft die Typkommentare gegen die Deklarationen. Erhalte sie beim Bearbeiten. Ein verlorener Integer-Typ lässt sich aus number allein nicht rekonstruieren.

ProjectDiagnostic nennt code, stage und sourceId. Bei locationBasis frontend stammt die Position vom Frontend. Bei declaration verweist sie auf den Deklarationsnamen im Original. Übergib dazu auch source. Ohne Zuordnung kann die Position fehlen.

#### Mehrere Dateien vor der Konvertierung prüfen

Speichere den Code als check.mjs. files ordnet relativen Pfaden den Quelltext zu. Der Import von ./math.js findet math.ts im selben Verzeichnis. Verwende benannte Importe ohne Alias und eindeutige Namen für Klassen und Funktionen.

```js
import { AnalyzeProject, ConvertProject } from "gulp-mu-js2xxl";

const files = {
  "main.ts": `import { twice } from "./math.js";
    export function score(n: number): number {
      return twice(n) + 1;
    }`,
  "math.ts": `export function twice(n: number): number {
      return n * 2;
    }`
};
const options = { files, language: "ts", targets: ["php", "swift"] };
const report = await AnalyzeProject(options);
if (report.compatible) {
  const { outputs } = await ConvertProject(options);
  for (const o of outputs) console.log(o.target, o.methods.length);
} else {
  console.log(JSON.stringify(report.targets, null, 2));
}
```

node check.mjs gibt php 2 und swift 2 aus. Beide Ziele erhalten die Funktionen score und twice. AnalyzeProject prüft die Generatoren im Speicher, ohne Zielprogramme zu kompilieren oder auszuführen. Bei einem Fehler zeigt report.targets die erste Diagnose je betroffenem Ziel. ConvertProject verlangt, dass alle Ziele geeignet sind.

Für C# verarbeitet µXXL2JS 0.1.2 jede Datei einzeln. Für Verweise zwischen C#-Dateien benötigt projectFrontend einen Adapter mit gemeinsamer Symbolauflösung. FrontendLanguages aus gulp-mu-js2xxl/languages liefert die Sprachkennungen. Bei locationBasis expression verweist die Diagnose auf einen exakt zugeordneten Ausdruck im Original.

DescribeNativeType beschreibt etwa Dictionary<string, int?[]> sowie Enums. Die Typangabe allein garantiert keine Zielunterstützung. PHP (64 Bit), Python, Kotlin und Go unterstützen einfache int- und uint-Rückgaben mit Addition, Subtraktion, Math.imul, Bitoperationen und Verschiebungen. Division liegt außerhalb dieses Profils.

### Downloads und Updates steuern

Mit diesen Optionen in PackageSite lassen sich die parallelen Abrufe auf zwei begrenzen und bis zu 8 MB verschlüsselt zwischenspeichern. Der Start lädt core.wasm vor, sofern der Browser keinen Datensparmodus meldet.

```js
concurrency: 2, retries: 2, persistentBytes: 8 * 1024 * 1024,
preload: ["core.wasm"],
```

PreloadSite meldet den Fortschritt über onProgress. WatchSiteUpdates signalisiert den Versionswechsel, damit die Anwendung vor dem Neustart speichern kann. Mit previous und der geprüften Manifest-Prüfsumme können unveränderte Abschnitte erneut verwendet werden.

### Fehler und Objektzustand in Swift

Die direkte Swift-Ausgabe unterstützt try/catch/finally. Das Beispiel liest die Punktzahl aus einer verschachtelten Struktur. Der Wert 0 bleibt erhalten. Nur wenn der Wert fehlt oder null ist, greift der Ersatzwert 5.

Speichern Sie den folgenden Code als score.mjs in einem leeren Verzeichnis mit installiertem Paket. Node.js erzeugt die Swift-Dateien. Der Swift-Compiler erstellt das ausführbare Programm.

```js
import { copyFileSync, writeFileSync } from "node:fs";
import {
  ConvertMethodSource, SwiftRuntimeSource
} from "gulp-mu-js2xxl";

const source = `function() /*#int*/ {
  const /*#value*/ state = { player: {} };
  let /*#value*/ score = state.player?.score;
  score ??= 5;
  try {
    if (score < 0) throw new RangeError("score");
    return score;
  } catch ({ name }) {
    return name === "RangeError" ? -1 : -2;
  }
}`;
const swift = ConvertMethodSource("Score", source, {
  target: "swift"
});
copyFileSync(SwiftRuntimeSource, "MuScalar.swift");
writeFileSync("Score.swift", swift);
writeFileSync("main.swift", "print(try mu_ScoreThrowing())");
```

Führen Sie diese Befehle im Terminal aus. Setzen Sie danach player auf { score: 0 } oder { score: -3 } und wiederholen Sie alle drei Schritte. Die Ergebnisse sind 0 und −1.

```sh
node score.mjs
swiftc MuScalar.swift Score.swift main.swift -o score
./score
```

Das Programm gibt 5 aus. mu_ScoreThrowing leitet nicht abgefangene Fehler als MuJSException an Swift weiter. Die Eigenschaft value enthält den geworfenen Wert. Der Einstieg mu_Score beendet den Prozess bei einem nicht abgefangenen Fehler.

Im Repository vergleicht npm run verify:swift-exceptions die JavaScript-Ergebnisse mit nativem Swift. npm run verify:swift-xxl2js prüft zusätzlich die C#-Integration über TypeScript und JavaScript. Apple-Geräte erfordern eigene Tests.

### Dokumentation und Entwicklung

- [Deutsches Handbuch (PDF)](https://github.com/mamekudz/microJS2XXL/blob/main/docs/microJS2XXL-de.pdf)
- [Versionshinweise und Migrationsdetails](https://github.com/mamekudz/microJS2XXL/blob/main/RELEASE-NOTES.md)
- [Vollständige Versionshistorie](https://github.com/mamekudz/microJS2XXL/blob/main/RELEASES.json) · [GitHub-Veröffentlichungen](https://github.com/mamekudz/microJS2XXL/releases)
- [Projektinitialisierung und Compiler-Voraussetzungen](https://github.com/mamekudz/microJS2XXL/blob/main/dev/PROJECT-INIT.md)

In einer Repository-Arbeitskopie installiert `npm run project:init` die npm-Abhängigkeiten und lädt die festgelegten nativen Swift-/Rust-/Go-Toolchains für Ubuntu 24.04 x86_64 nach, unter Windows auch über WSL. `npm run project:doctor` prüft diesen Stand. Weitere Sprachziele benötigen zusätzliche Compiler. Diese Aufgaben gehören zur Repository-Entwicklung und sind keine Installationsvoraussetzung für jeden npm-Anwender.

Das Repository enthält Gulp-Aufgaben für Initialisierung, Beispiele und Dokumentation. `npm test` führt die Tests aus; `npm run verify:targets` vergleicht die nativen Sprachziele, sobald die benötigten Compiler installiert sind. Bestandene Konvertertests ersetzen keine vollständige Anwendungs- oder Spieleabnahme.

### Lizenz

MIT. Copyright © 2026 Meinolf Amekudzi. Siehe [LICENSE](https://github.com/mamekudz/microJS2XXL/blob/main/LICENSE). Die Konvertierung oder Paketierung fremder Programme und Assets ändert deren Lizenzen nicht.
