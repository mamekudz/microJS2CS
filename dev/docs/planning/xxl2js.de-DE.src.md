# C# mit µXXL2JS und µJS2XXL konvertieren

Für die gemeinsame API beide Pakete im selben Node-Projekt installieren.
µXXL2JS ist optional. Die bisherige JavaScript-API benötigt weder dieses
Paket noch .NET. Für C# benötigt µXXL2JS die .NET-8-Runtime.

```sh
npm install gulp-mu-js2xxl@1.8.0 gulp-mu-xxl2js@0.1.1
```

Der folgende Aufruf verarbeitet den Inhalt einer Quelldatei im Speicher.
Er führt den erzeugten JavaScript-Code nicht aus. Das C#-Frontend läuft als
separater .NET-Prozess. Die Ausgabe enthält Quelltextfragmente für die
jeweilige Zielruntime. Ein WASM-Ziel liefert zunächst Rust-Quelltext.

```js
import { ConvertProject } from "gulp-mu-js2xxl";

const source = `public class Counter {
    public double Value { get; set; }
    public Counter(double value) { Value = value; }
    public double Add(double n) { Value += n; return Value; }
}`;
const { contract, outputs } = await ConvertProject({
    source, sourceId: "Counter.cs", language: "csharp",
    via: "typescript", targets: ["php", "swift"]
});
console.log(contract.symbols[0].members);
for (const output of outputs) console.log(output.classes[0].source);
```

Wer bereits ein Ergebnis von µXXL2JS hat, kann es direkt übergeben.
Die Variable source stammt aus dem ersten Beispiel.

```js
import { compileSource } from "gulp-mu-xxl2js";
import { CompileXXL2JS } from "gulp-mu-js2xxl/compiler";

const input = compileSource(source, { language: "cs", targets: ["typescript"] });
const result = await CompileXXL2JS(input, {
    source, sourceId: "Counter.cs", via: "typescript", targets: ["swift"]
});
```

ConvertProject akzeptiert bei language csharp, cs und c# sowie javascript, js, typescript und ts unabhängig von Groß- und Kleinschreibung. Im Vertrag stehen die vollständigen kleingeschriebenen Namen. via akzeptiert auch js und ts. Für targets gibt es unter anderem C#, C++, rs, WebAssembly, kt, py und golang. ResolveTarget und ResolveTargets aus gulp-mu-js2xxl/languages liefern die kanonischen Zielkennungen. Doppelte Ziele sind auch bei verschiedenen Schreibweisen unzulässig.

## Übergabe und Fehler

- Standardmäßig wählt ConvertProject annotiertes JavaScript und das Ziel cs.
  CompileXXL2JS übernimmt ohne via den ersten gelieferten Ausgabeweg.
  Pro C#-Eingabe gilt das Klassenprofil der installierten µXXL2JS-Version.
- Der Vertrag mu.xxl2js mit schemaVersion 1 enthält sourceId, language, via,
  kanonisches javascript, geordnete native declarations und symbols für
  Funktionen, Klassen, Felder, Konstruktoren, Getter, Setter und Methoden.
  start und end bezeichnen halboffene UTF-16-Bereiche in javascript.
  Methoden einer statischen C#-Hilfsklasse erscheinen unter outputs[i].methods,
  Instanzklassen unter outputs[i].classes.
- Der TypeScript-Weg prüft die nativen Typkommentare mit µXXL2JS und gleicht
  Namen und Typen vor der Ausgabe ab. Ein Widerspruch beendet die Übergabe.
  Bei einer bereits bearbeiteten TS-Datei ohne ursprüngliche Metadaten lässt
  sich ein verlorener Integer-Typ aus number allein nicht rekonstruieren.
- ProjectDiagnostic enthält code, stage, sourceId und cause. Beim Ziel können
  target und symbol hinzukommen. line und column beginnen bei eins.
  locationBasis frontend übernimmt die vom Frontend gemeldete Position.
  declaration verweist auf den erkannten Deklarationsnamen im Original.
  Dafür bei CompileXXL2JS den ursprünglichen Text als source mitgeben.
  Ohne eindeutige Zuordnung kann die Position fehlen.
- Die Zielprofile bleiben maßgeblich. Eine einfache Klasse mit einer
  double-Methode wird für alle zehn Ziele getestet. Das Counter-Beispiel
  verwendet die erweiterten Klassenprofile von PHP und Swift. Ein ungeeignetes
  Ziel bricht den Aufruf mit Diagnose ab. Es gibt keinen JavaScript-Fallback.

## Lokale Projektanalyse ab 1.9.0

Für die Entwicklung die lokale Paketdatei installieren. Das obige npm-Beispiel
bezieht sich auf den bisherigen Einzeldateiweg.

```js
import { AnalyzeProject, ConvertProject } from "gulp-mu-js2xxl";

const options = {
    language: "cs", via: "ts", targets: ["php", "go", "kt", "py"],
    files: {
        "A.cs": "public static class A {public static int First(int value)=>value;}",
        "B.cs": "public static class B {public static uint Second(uint value)=>value;}"
    }
};
const report = await AnalyzeProject(options);
if (report.compatible) console.log((await ConvertProject(options)).outputs);
else console.log(JSON.stringify(report.targets, null, 2));
```

AnalyzeProject prüft die Generatoren im Speicher und meldet pro Ziel den ersten
Fehler. Ungültige Ziellisten werden vorab abgelehnt. Die Prüfung umfasst keine
native Kompilierung oder Ausführung. ConvertProject verlangt Erfolg für alle Ziele.

- files enthält bis zu 128 relative Dateinamen mit / und zusammen höchstens
  vier Millionen UTF-16-Codeeinheiten. Alle Quellen verwenden dieselbe Sprache.
  Für JS und TS sind benannte relative Importe ohne Alias möglich. Namen müssen
  projektweit eindeutig sein. Zyklische Klassenbezüge werden abgelehnt.
- µXXL2JS 0.1.2 verarbeitet C#-Dateien separat. Für gemeinsame Symbolauflösung
  einen Adapter als projectFrontend übergeben. Er erhält files, language,
  targets mit genau einem Zwischenziel und registry (FrontendLanguages aus
  gulp-mu-js2xxl/languages). Der Adapter liefert ein XXL2JSResult gemäß
  src/xxl2js.d.mts. Die bisherigen compileSource-Aufrufe bleiben verfügbar.
- project.schemaVersion 1 ordnet jedes ausgegebene Symbol über name einer
  stabilen id und location zu. sourceId ist der Schlüssel in files. start und
  end markieren halboffene UTF-16-Bereiche im Original ab null. Für mappings
  zählt offset ab function oder class im normalisierten annotierten JavaScript
  ohne export. Nur bei exakter Zuordnung meldet die Diagnose expression.
- declarations behält die geprüften Transporttypen type. native kann den
  ursprünglichen Typ enthalten. DescribeNativeType beschreibt verschachtelte
  Generics, Collections, Arrays, Nullable-Typen und über project.enums gemeldete
  Enums. Die Deskriptoren erweitern die Informationen im Vertrag. Die tatsächlich
  ausführbaren Formen hängen weiterhin vom Zielgenerator ab.
- Für PHP (64 Bit), Python, Kotlin und Go umfasst das Integer-Profil reine
  Rückgabeausdrücke mit int und uint, Bitoperationen, Verschiebungen, Addition,
  Subtraktion, Math.imul und Vergleichen. Division gehört nicht zum Profil.
  npm run verify:integers vergleicht Grenzwerte mit .NET 8.
  npm run verify:project-links prüft verknüpfte Klassen und Funktionen in PHP und Swift.

## Prüfung im Quellprojekt

npm run verify:xxl2js-project vergleicht PHP und WASM mit einem .NET-8-Build.
Dazu werden PHP-CLI, das .NET SDK und die Rust-WASM-Toolchain benötigt.
npm run verify:swift-xxl2js vergleicht außerdem SampleBuffer aus dem
benachbarten µXXL2JS-Quellprojekt mit .NET und nativem Swift.
