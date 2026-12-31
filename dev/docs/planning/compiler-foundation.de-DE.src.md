# Compilergrundlage und Entwicklungsstand

Stand: Entwicklung 1.0.0, **nicht veröffentlicht und nicht vollständig abgenommen**.
Die Paketversion bezeichnet den begonnenen Entwicklungszyklus. Sie ist keine
Freigabe der nachfolgend noch offenen Sprachverträge.

## Bestandsaufnahme

Die Historie von µJS2CS bleibt im Repository erhalten. `ConvertMethod` ist der
ältere kommentargesteuerte C#-Einstieg. `ConvertMethodSource` und `ConvertClass`
ergänzen C#, C++, Rust/WASM, Java und direkte Swift-Ausgabe. Deren unterschiedliche,
begrenzte Verträge stehen in `TARGETS.json` und den jeweiligen Fachleitfäden.

Die bisherigen Kotlin-/Python-/Go-Angebote unter `/bindings` sind Hostanbindungen,
keine direkten Generatoren. TypeScript-API-Deklarationen sind kein Eingabe-Frontend.
Diese Unterscheidung ist für den Ausbau verbindlich. Die früheren Releaseeinträge
beschreiben historische Stände, keine vollständige aktuelle Konvertierungsmatrix.

Belege: `src/index.mjs`, `src/source.mjs`, `src/class.mjs`,
`src/backends`, `src/ir/pure.mjs`, `src/bindings.mjs`, `src/index.d.mts`,
`TARGETS.json`, `RELEASES.json`, Git-Historie und die bisherigen Release-PRs.
Weitere früher verbindlich zugesagte Eingabesprachen neben JavaScript/TypeScript
sind in der bisherigen Bestandsaufnahme nicht belegt. Ausgabesprachen bleiben
C#, C++, Rust, Java, Swift, Kotlin, Python, Go sowie die noch zu konkretisierende
direkte TypeScript-Ausgabe. WASM ist ein Artefaktziel mit Rust als Zwischensprache.

## Neue, tatsächlich implementierte Grundlage

`gulp-mu-js2xxl/compiler` bietet `CompileSource` und `CompileBatch`. Der neue
Einstieg liefert deklarierte Methodenfragmente, keine heimlich ausgeführten
Eingabeprogramme. Batch-Einheiten sind unabhängig; dies ist noch kein Modullinker.
Die bisherigen Root-Exports, Klassen- und Binding-APIs bleiben erhalten.

Das TypeScript-Frontend verwendet die gepinnte TypeScript-Compiler-API. Es prüft
den vollständigen Eingabetext, liest Parameter-, lokale und inferierte Rückgabetypen
vor dem JavaScript-Emit aus und bewahrt Typangaben sowie Quellpositionen im Ergebnis.
Diese Typen steuern die anschließende Konvertierung. Syntaxentfernung allein wäre
kein Ersatz dafür. Primitive Zahlen und Booleans werden auf Number64/Boolean
abgebildet. Typaliase und Interfaces bleiben als Analyseinformationen erhalten;
das bedeutet noch keine allgemeine Unterstützung ihrer Verwendung in Zielcode.

Die neue direkte Python-/Kotlin-/Go-Ausgabe verwendet dieselbe gebundene skalare IR
wie der bestehende erste C#/C++-Migrationspfad. Sie benötigt weder Rust-FFI noch
einen JavaScript-Interpreter. Kleine, mitgelieferte Zielsprachenhelfer erhalten
IEEE-754-Teilung, NaN, Unendlichkeiten, negative Null, min/max und JS-Rundung.
Go-Konstanten und Zwischenergebnisse dürfen keine beliebig genaue Konstantenrechnung
oder abweichende zusammengezogene Gleitkommaoperationen einschleusen.

Implementiert sind reine Number64-/Boolean-Funktionen, initialisierte unveränderte
lokale Variablen, Blockbindungen, if/else, return, arithmetische und logische
Ausdrücke, bedingte Ausdrücke und die geprüften Math-Intrinsics. Andere Formen
werden ausdrücklich diagnostiziert. Insbesondere fehlen in diesen drei neuen
Generatoren noch Mutation, Schleifen, Strings, Arrays, Collections, Klassen und
Closures. Es gibt keinen Interpreter-Fallback.

## Konvertierungsmatrix dieser Entwicklungsphase

| Eingabe | Ausgabe | Implementierung | Ausführungsnachweis |
|---|---|---|---|
| Annotiertes JS | C#, C++, Rust/WASM, Java, Swift | Bestehende unterschiedliche Verträge | Bestehende native Gates; kein Gleichstand aller Funktionen behauptet |
| JS | Python, Kotlin/JVM, Go | Neuer direkter reiner Skalarvertrag | `verify:portable-scalar` gegen JS |
| TS | Python, Kotlin/JVM, Go | Geprüftes primitives Frontend + direkter Skalarvertrag | `verify:portable-scalar` gegen dieselbe JS-Referenz |
| TS | C#, C++, Rust/WASM, Java, Swift | Neuer Frontendpfad an vorhandene Methoden-Emitter angeschlossen | Eigener vollständiger TS-Ausführungsnachweis noch offen |
| JS/TS | TypeScript | Direkter Emitter offen | Offen |
| JS/TS mit allgemeinen Klassen/Modulen/Generics usw. | Neue Ziele | Offen | Offen |

Kotlin wird hier als Kotlin-Quellcode mit Kotlin/JVM ausgeführt, nicht als Wrapper
um erzeugten Java-Code. Kotlin/Native und zusätzliche Betriebssysteme sind damit
nicht abgenommen. Die bestehenden Swift-Prüfungen unter Linux ersetzen keine
Apple-Geräteabnahme. Erfolgreiche Konvertertests sind keine Spielabnahme.

## Verwendung

```js
import { CompileSource } from 'gulp-mu-js2xxl/compiler';

const result = CompileSource(`
export function Add(a: number, b: number) {
    const sum = a + b;
    return sum;
}`, { language: 'typescript', targets: ['python', 'kotlin', 'go'] });

for (const output of result.outputs) {
    console.log(output.target, output.methods[0].source);
}
```

Die Fragmente enthalten `mu_Add` (Python/Kotlin) beziehungsweise `Mu_Add` (Go).
Parameter-/lokale Namen werden aus Bindungs-IDs erzeugt, damit Shadowing und
zielsprachliche Schlüsselwörter nicht kollidieren. `PortableRuntimeSources` liefert
URLs der drei Helperdateien. Python und Kotlin: Runtime und Methoden in einer
Datei zusammenfügen. Go: Runtime als Datei im Package `generated`, Methoden in
weiteren Dateien mit derselben Package-Zeile. Der Verifier zeigt komplette Hosts.
Importe und Modulverknüpfungen werden derzeit nicht automatisch erzeugt.

```sh
mu-js2xxl --input arithmetic.ts --targets python,kotlin,go --output generated.json
```

Die CLI schreibt ein neues JSON-Artefakt und überschreibt keine vorhandene Datei.
Quelltext wird nicht evaluiert. Fehlerhafte oder nicht unterstützte Eingaben
liefern einen Fehlercode. Konverterdiagnosen stehen getrennt von Zielcompilerfehlern.

Bestehende `//@CS`, `//@UCS`, Inline-Typmarker und Variantenblöcke bleiben in den
alten APIs erhalten. Im neuen TS-Profil werden konfligierende Typdirektiven nicht
stillschweigend bevorzugt: deren explizite Zusammenführung ist noch offen und wird
diagnostiziert. Dateiweite Direktiven im neuen Batch-/Dateieinstieg sind ebenfalls
noch offen; methodeninterne Direktiven folgen dem bisherigen Zielvertrag.

## Allgemeine Sprach-IDs und Build-Filter

`gulp-mu-js2xxl/languages` enthält ein unveränderliches Sprachverzeichnis und
`ResolveLanguage`/`LanguageVariants`. IDs sind kleingeschrieben und unabhängig von
Dateiendung, Zielplattform und Buildprofil. Das Verzeichnis behauptet keine
Compilerfähigkeit. Ein Filter darf beliebige eigene Tags weiterhin exakt behandeln.

| Sprache | Kanonische ID | Bisheriges Tag |
|---|---|---|
| JavaScript | `javascript` | `JS` |
| TypeScript | `typescript` | `TS` |
| C# | `csharp` | `CS` |
| C++ | `cpp` | `CPP` |
| Rust | `rust` | `RUST` |
| Java | `java` | `JAVA` |
| Swift | `swift` | `SWIFT` |
| Kotlin | `kotlin` | `KOTLIN` |
| Python | `python` | `PYTHON` |
| Go | `go` | `GO` |

Bekannte Kurzformen (`js`, `ts`, `cs`, `c#`, `c++`, `kt`, `py`, `golang`) werden
explizit aufgelöst. Die bestehenden Konverter-Targetwerte wie `cs` bleiben gültig.
`UCS` und `WJS` sind historische Profiltags, keine weiteren Programmiersprachen.
`WASM` bezeichnet das Artefaktformat. Dessen Wahl allein bestätigt keine vorhandene
Kompilierbarkeit einer Sprache nach WebAssembly.

```js
import { LanguageVariants } from 'gulp-mu-js2xxl/languages';

const variants = LanguageVariants({
    language: 'rust', artifact: 'webassembly', tags: ['Production']
}); // ['RUST', 'WASM', 'Production']

// Für die vorhandene generische Build-Filter-Schnittstelle:
const filterOptions = { variants: variants.join(',') };
// Für SelectSource / ConvertMethodSource:
const converterOptions = { target: 'wasm', variants };
```

Das Profil `browser` zu `javascript` ergänzt `WJS`; `unity` zu `csharp` ergänzt
`UCS`. Dies erfolgt ausdrücklich, nicht durch stilles Erweitern alter Taglisten.
`verify:language-filter` prüft die vorhandene generische ANY/ALL-/ONLY/NEVER-Auswahl
von gulp-mu-build-filter mit allen zehn IDs. Der Filter wird dabei nur gelesen.
Eine eigene direkte `language`-Option im Filter und eine unabhängig installierbare
gemeinsame µFamily-Registry sind noch nicht implementiert. Die Sprach-ID-Konvention
soll vor deren Einführung mit den anderen Paketen übernommen werden; kein zweites
abweichendes Verzeichnis anlegen.

## Integration und Zuständigkeiten

µVary liefert komponierte Quellen und Metadaten; Build-Filter erhalten die
annotierten Quellen, Cleanup folgt erst danach. µGulp ruft die APIs als Tasks auf.
Die vorhandenen Dashboardänderungen sind unabhängig und gehören nicht in diesen
Compileränderungssatz. Produktive Spielprojekte wurden nicht geändert.

Konvertierung und Datei-/WASM-Paketverschlüsselung bleiben getrennte APIs.
Sprach-IDs und Compilerziele ändern weder das Paketformat noch Rechte oder Lizenzen
verpackter Inhalte. Die MIT-Lizenz dieses Projekts bleibt erhalten.

## Weiterer verbindlicher Ausbau

1. Frontends/gebundene Typ-IR für Module, Imports, Klassen und den vereinbarten
   TS-Typumfang erweitern; Kommentare, Diagnosen und Quellpositionen durchgängig halten.
2. Gemeinsame Semantik für Mutation, Kontrollfluss, Strings/UTF-16, Collections,
   Identität, Closures, Klassen und Fehler auf alle vorgesehenen direkten Ziele
   übertragen. Keine bloßen Bindings als Erfüllung zählen.
3. TypeScript-Ausgabe, eigenständige Modul-/Projektartefakte und mehrfache Ziele
   vollständig implementieren; CLI, API und µFamily-Integration zusammen prüfen.
4. Jede tatsächlich vereinbarte Eingabe-/Ausgabekombination kompilieren und ausführen;
   Negativfälle, Seiteneffekte, Lebensdauer und alte µJS2CS-Verträge beibehalten.
5. README/Handbücher/Beispiele in acht Sprachen an den dann tatsächlich geprüften
   Umfang anpassen. Deutsche Quellen und Differenzübersetzung bleiben maßgeblich.
6. Gesamtabnahme einschließlich frischem Paket und verfügbarer Toolchains, danach
   ausdrückliche Releasefreigabe. Kein npm-Publish und kein Release-Tag vorher.

Dies sind offene Abnahmearbeiten, keine Absenkung des vereinbarten 1.0.0-Ziels.
Das zusätzliche µGulp-ready-Logo kann später ergänzt werden.

## Reproduzierbare Prüfungen

`npm test`, `npm run verify:types`, `npm run verify:portable-scalar` und
`npm run verify:targets`. Fehlende Compiler gelten als Fehler, nicht als bestandene
oder übersprungene Abnahme. Für Kotlin `MU_JAVA_HOME` (JDK 17+) und `MU_KOTLIN_HOME`
setzen; für Go ggf. `MU_NATIVE_WSL`/`MU_GO`, für Python ggf. `MU_PYTHON`.
Für die lokale neue Kotlin-Abnahme wurde das offizielle Compilerarchiv 2.5.0
verwendet, SHA256 `eed3e0c994d7588d27f74e80c5623a97118006d78ed2c5bb756af97903815a27`.
Toolchains und generierte Prüfprogramme gehören weiterhin unter `build`, nicht ins
Repository oder die NAS-Spiegelung. Die Erweiterung des Init-Manifests um Kotlin
bleibt als Integrationsarbeit offen.
