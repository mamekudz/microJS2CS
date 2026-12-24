> This README describes 0.5.0. For a supplied local archive, use `npm install --save-dev ./gulp-mu-js2cs-0.5.0.tgz`. Registry installation requires that version to be published.

# µJS2CS

Reuse a supported part of your browser JavaScript logic in .NET or a native C++20 application. µJS2CS takes **annotated JavaScript method text** (or a composed class artifact) and returns **C# or C++20 source**. Keep the shared calculation in JavaScript; supply the containing application, target types and external services yourself. This is a bounded converter, not a complete JavaScript runtime.

## One JavaScript source. Explicit control. C# and C++20.

Released 0.4.3 fixed C++ array-parameter copies using vector references. The **0.5.0 follow-up** now uses shared collection handles consistently, including lists, dictionaries, nested arrays, aliases, fields and return values. Parameter rebinding and null defaults are supported. See [array contract](docs/compiler/array-parameters.de-DE.md).

All 22 failures from the collection-identity audit are fixed in 0.5.0; 52 native identity/lifetime cases pass against JavaScript in C#, MSVC and GCC. **Generated C++ types and ABI change** to `mu_js::array<T>`, `mu_js::list<T>` and `mu_js::dictionary<K,V>`; regenerate native callers and use the matching runtime header. Text APIs and C# types remain unchanged. [Migration, executable example, limits and evidence](docs/compiler/collection-references.de-DE.md). Apple/Unity acceptance remains open.

**Comment-Driven Multi-Target Transpilation** is the idea behind µJS2CS: keep shared logic executable as JavaScript and use comments to guide its translation into C# and C++20. An annotation such as `/*#double*/` is an instruction to the generator. JavaScript ignores the comment and continues to run the same function.

- **Keep an executable reference.** Run and debug shared calculations in JavaScript, then compare the generated native implementations against that source.
- **Make target choices visible.** Declare native types and supported method mappings where the logic lives; add selected native C# or C++ blocks when a platform needs its own implementation.
- **Build variable objects across targets.** Combine µVary's model composition with µBuildFilter's build variants and µJS2CS's method/class generation in an automated Node.js or Gulp pipeline.
- **Give coding agents a common source to work on.** An AI assistant can edit shared logic, explicit annotations and target exceptions together. Native tests make those changes reviewable across languages. This can reduce duplicated maintenance; it is not a measured productivity guarantee.

C# and C++20 generation are implemented today for the documented subset. Rust and WebAssembly are implemented for the pure Number64/Boolean subset in 0.4.0; see [scope, ABI and executable example](docs/compiler/rust-wasm.de-DE.md). Native blocks are supported by the converter itself; the optional BuildFilter adds build selection and preserves annotations during preprocessing.

## Task, platforms and evidence

| Layer | Available scope | Evidence / limit |
| --- | --- | --- |
| Build host | Node.js 20+; no IDE required | Fresh package examples checked on Windows x64; no new macOS/Linux host run |
| Input / output | Annotated JavaScript → C# or C++20 methods/classes | Public npm 0.3.0; annotations must survive preprocessing |
| Execution | JavaScript compared with .NET 10 and MSVC C++20 `/fp:strict` | Native regression fixtures; local 0.3.1 additionally checks 3 × 1,000,000 sfc32 outputs with .NET, MSVC and GCC/UBSan; see [acceptance](docs/compiler/numeric-semantics.de-DE.md) |
| Engines / other targets | Unity, Unreal, Android, iOS, consoles, Rust, Wasm | No complete engine/mobile port proven here; Rust/Wasm scalar methods tested separately |

## Automatic translation quickstart

```sh
npm install --save-dev gulp-mu-js2cs@0.4.2
```

```javascript
// quickstart.mjs - run with node quickstart.mjs
import { ConvertMethodSource } from 'gulp-mu-js2cs';

function Root(/*#double*/value)/*#double*/ {
    return Math.sqrt(value);
}
console.log(Root(9)); // JavaScript: 3
console.log(ConvertMethodSource('Root', Root.toString()));
console.log(ConvertMethodSource('Root', Root.toString(), { target: 'cpp' }));
```

```csharp
public double Root(double value) {
return System.Math.Sqrt(value);
}
```

```cpp
double Root(double value) {
return std::sqrt(value);
}
```

The output above is generated automatically, without hand-written native blocks. Compile the C# method inside a class; include `<cmath>` for this C++ example. Both native calls should produce 3 for input 9; code generation alone is not a compilation test. Native `ONLY`/`NEVER` blocks described later are a separate escape hatch whose behavior the caller must compare.

Use this package alone for a method. For shared build variants, `gulp-mu-build-filter@2.1.1` supplies preserved text (`annotated-v1`) or a `structured-v1` source artifact to `ConvertMethodSource`. For inherited models, `gulp-mu-vary@0.3.1` supplies a `ClassArtifact` to `ConvertClass`. Structured provenance is method-level, not a target-language token source map. Run comment cleanup only after annotation consumers.


## Related approaches and the µJS2CS focus

Comment-based typing and JavaScript translation each have established precedents. The useful distinction is what the comments control and which artifacts the tool produces:

| Approach | Documented focus |
| --- | --- |
| [Buildless TypeScript](https://github.com/theScottyJam/BuildlessTypeScript) | TypeScript syntax inside comments while JavaScript remains directly executable |
| [JSDoc](https://jsdoc.app/tags-type) | Type descriptions in JavaScript documentation comments |
| [Closure Compiler](https://developers.google.com/closure/compiler) | JavaScript analysis, type checking and optimized JavaScript output |
| [js2cpp](https://github.com/fabiosantoscode/js2cpp) | Experimental JavaScript-to-C++ conversion with Tern-based type inference |
| [ts2c](https://github.com/andrei-markeev/ts2c) | JavaScript/TypeScript-to-C conversion |
| [NectarJS / estree-cpp](https://github.com/NectarJS/estree-cpp/blob/master/README.md) | ECMAScript AST-to-C++ generation using a dynamic value wrapper |
| [asm.js](https://developer.mozilla.org/en-US/docs/Games/Tools/asm.js) | A restricted, optimizable JavaScript subset with typed numeric operations |
| **µJS2CS** | **Executable JavaScript, explicit conversion annotations, selected native blocks and C#/C++20 generation in one workflow** |

µJS2CS brings these capabilities together for shared application and game logic, with an executable JavaScript reference and native comparison tests. This is the project's positioning, not a claim of proven worldwide uniqueness or complete compatibility with these other tools.

<p align="center"><a href="https://microgulp.dev/en/ready/"><img src="https://microgulp.dev/assets/media/microgulp-ready.png" alt="µGulp Ready" width="110"></a></p>

µJS2CS generates C# from annotated JavaScript functions. Install with Node.js 20 or later:

```sh
npm install --save-dev gulp-mu-js2cs@0.4.2
```

µJS2CS converts a supported annotated JavaScript subset; Unity integration requires its own application and tests. Version 0.1.0 exports individual methods with a limited shared language subset.

`ConvertMethod(name, fn)` returns a public C# instance method. Pass an ordinary function before minification. Annotate each parameter as in `/*#int*/_value`. Place the return type after the parameter list (default `void`). Supply valid C# identifiers and types. Simple names, qualified types and arrays are supported.

Example `game/Meter.mjs`

```javascript
export function Meter() {}

Meter.prototype.Scale = function (/*#int*/_value)/*#int*/ {
    const /*#int*/factor = 2;
    return _value * factor;
};
```

Use this exported task in a `gulpfile.mjs` with µGulp.

```javascript
import { writeFile } from "node:fs/promises";
import { ConvertMethod } from "gulp-mu-js2cs";
import { Meter } from "./game/Meter.mjs";

export async function ExportMeter() {
    const method = ConvertMethod("Scale", Meter.prototype.Scale);
    await writeFile("Meter.cs", "public class Meter {\n" + method + "\n}\n");
}
```

In a local declaration such as `const /*#int*/factor = 2;`, the comment sets the C# type and emits `int factor = 2;`. Simple returns using known names, nonnegative decimal numbers and `+`, `-` and `*` share one body. Use one statement per line. The converter does not perform C# type checking; compile the output in the target project.

Alternatively, put metadata on separate lines at the beginning of the function body:

```javascript
function Scale(_value) {
    //@CS:{types:{_value:"double",factor:"double"},returnType:"double"}
    const factor = 2;
    return _value * factor;
}
```

```csharp
public double Scale(double _value) {
    double factor = 2;
    return _value * factor;
}
```

Use `//@CS:` for method metadata. Its keys are `types` and `returnType`. Metadata overrides inline type markers. For repeated entries the last value wins. Keys may be JSON strings or bare identifiers. Values use JSON syntax.

Use separate `ConvertMethod` calls for prototype methods from multiple modules and supply the containing C# class. The basic examples require only `gulp-mu-js2cs`. The handbook also shows the optional combination with `gulp-mu-build-filter`.

The handbook uses runnable functions to illustrate array lengths, square roots, lists, queues, stacks, dictionaries and strings in JavaScript and C#.

## Manual and demo

[Manual (PDF)](docs/microJS2CS-en.pdf) · [Manual (Word)](docs/microJS2CS-en.docx)

In the cloned repository, run `npm ci` and `npm run demo` for the demo conversion. `npm test` checks the API. `npm run verify:examples` generates the C# validation examples; `dotnet run --project build/verification` compiles and executes them using the .NET SDK. For the optional filter check, set `MU_BUILD_FILTER` to the absolute path of the locally installed filter entry module.

Run `npm run docs:manual` to rebuild both editions with LibreOffice.

Edit the manual in `dev/docs/handbook/de-DE.src.docx`. The build refreshes contents on working copies. For translation, compare the German source with `de-DE.docx`, update `en-US.docx`, then refresh the German baseline.

## Development: C++, shared architecture and Rust

Version 0.2.0 adds `ConvertMethodSource` and `ConvertClass` for C# and standard C++20, plus small bundled compatibility libraries. Initial shared class tests pass in both languages. C++ remains in development. A first shared checked IR handles pure `double`/`bool` methods for C# and C++20; complete JavaScript semantics and ownership analysis remain unimplemented. Rust and WebAssembly are planned. The existing DOCX/PDF manuals still describe the ConvertMethod baseline from 0.1.0; the bundled docs/compiler documentation covers the additions in 0.2.0.

The package name and existing API remain unchanged. µJS2Native is a long-term naming option only. The [roadmap](https://github.com/mamekudz/microJS2CS/blob/main/ROADMAP.md), [assessment](https://github.com/mamekudz/microJS2CS/blob/main/docs/compiler/assessment.de-DE.md), [compatibility matrix with development examples](https://github.com/mamekudz/microJS2CS/blob/main/docs/compiler/compatibility.de-DE.md) and [competitor analysis](https://github.com/mamekudz/microJS2CS/blob/main/docs/compiler/competition.de-DE.md) distinguish implementation from plans; these planning documents are currently in German. `npm run verify:vary` generates the new C#/C++ test projects; `npm run docs:planning` regenerates planning documents from their German source files.

The [first IR step documentation](https://github.com/mamekudz/microJS2CS/blob/main/docs/compiler/ir.de-DE.md) describes binding, type checking and the limited migration scope (currently in German). The API stays the same:

```javascript
import { ConvertMethodSource } from "gulp-mu-js2cs";
function Half(/*#double*/_value)/*#double*/ {
    const /*#double*/half = _value / 2;
    return half;
}
const cs = ConvertMethodSource("Half", Half.toString());
const cpp = ConvertMethodSource("Half", Half.toString(), { target: "cpp" });
// Both methods return 2.5 for an input of 5.0.
```

`npm run verify:ir` generates C# and C++20 test programs with 539 comparisons per target against the original JavaScript functions. Run `dotnet run --project build/ir-cs`; C++ build commands are in the IR documentation. More complex methods retain their existing conversion path for now. This limited IR is included in version 0.2.0.

## 0.3.1 - release notes

- Add task-oriented package documentation with an executable JavaScript-to-C#/C++20 example and explicit platform evidence.
- Fix nested assignment grouping, Number arithmetic, unsigned right shift, remainder and Math edge cases. Extend the pure IR with floor/ceil/trunc/abs/sign/min/max.
- Verify three million sfc32 outputs against JavaScript with compiled C#, MSVC C++20 and GCC C++20 (UBSan). See [numeric acceptance](docs/compiler/numeric-semantics.de-DE.md).
- MIT license; the six public exports and text API remain unchanged.


## License

MIT, copyright (c) 2026 Meinolf Amekudzi. See [LICENSE](LICENSE).

## 0.4.0 - Rust / WebAssembly

`ConvertMethodSource(name, source, { target: "rust" })` returns a native Rust function. `{ target: "wasm" }` returns Rust source with a scalar WebAssembly export ABI; compile it with rustc to obtain a real `.wasm` module. Both accept the pure Number64/Boolean IR subset; classes, mutation and native blocks are not supported. See [commands, ABI and acceptance](docs/compiler/rust-wasm.de-DE.md). 1,619 JavaScript comparisons passed per target, plus four Wasm Boolean ABI cases. WebAssembly ran in Node; no browser acceptance is claimed.

## Release metadata and tested combinations

See [release notes](RELEASES.json) and [migration guidance](RELEASE-NOTES.md), [exact tested combinations](COMPATIBILITY.json) and the [watcher/packaging guide](RELEASE-NOTES.md). The runtime APIs are unchanged.

---

> This README describes 0.5.0. For a supplied local archive, use `npm install --save-dev ./gulp-mu-js2cs-0.5.0.tgz`. Registry installation requires that version to be published.

## Deutsch

Verwende einen unterstützten Teil vorhandener JavaScript-Logik aus dem Browser auch in .NET oder einer nativen C++20-Anwendung. µJS2CS erwartet **annotierten JavaScript-Methodentext** oder ein zusammengesetztes Klassenartefakt und liefert **C#- oder C++20-Quelltext**. Die gemeinsame Berechnung bleibt einmal gepflegt; Anwendung, Zieltypen und externe Dienste stellt das Zielprojekt. Eine vollständige JavaScript-Laufzeit wird nicht nachgebildet.

## Eine JavaScript-Quelle. Explizite Steuerung. C# und C++20.

Release 0.4.3 korrigierte C++-Arrayparameterkopien durch Vektorreferenzen. Die **Weiterentwicklung in 0.5.0** verwendet nun durchgängig gemeinsame Collection-Handles, einschließlich Listen, Dictionaries, Unterarrays, Aliasen, Feldern und Rückgaben. Parameterneubindung und null-Defaults sind unterstützt. Siehe [Arrayvertrag](docs/compiler/array-parameters.de-DE.md).

Alle 22 Befunde der Collectionprüfung sind in 0.5.0 behoben; 52 native Identitäts-/Lebensdauerfälle bestehen gegen JavaScript in C#, MSVC und GCC. **Erzeugte C++-Typen und ABI ändern sich** auf `mu_js::array<T>`, `mu_js::list<T>` und `mu_js::dictionary<K,V>`; native Aufrufer neu erzeugen/kompilieren und die passende Runtime verwenden. Text-APIs und C#-Typen bleiben erhalten. [Migration, Beispiel, Grenzen und Nachweise](docs/compiler/collection-references.de-DE.md). Die Apple-/Unity-Abnahme steht weiterhin aus.

**Comment-Driven Multi-Target Transpilation** beschreibt die Idee hinter µJS2CS: Gemeinsame Logik bleibt als JavaScript ausführbar; Kommentare steuern ihre Übersetzung nach C# und C++20. Eine Annotation wie `/*#double*/` ist eine Anweisung an den Generator. JavaScript ignoriert den Kommentar und führt dieselbe Funktion weiterhin aus.

- **Eine ausführbare Referenz behalten.** Gemeinsame Berechnungen in JavaScript entwickeln und debuggen, dann die erzeugten nativen Implementierungen mit dieser Quelle vergleichen.
- **Zielentscheidungen sichtbar machen.** Native Typen und unterstützte Methodenabbildungen direkt bei der Logik festlegen; ausgewählte native C#- oder C++-Blöcke ergänzen, wenn eine Plattform eine eigene Implementierung benötigt.
- **Variable Objekte für mehrere Ziele erzeugen.** Modellkomposition mit µVary, Buildvarianten mit µBuildFilter und Methoden-/Klassenerzeugung mit µJS2CS in einer automatisierten Node.js- oder Gulp-Pipeline verbinden.
- **Coding-Agenten eine gemeinsame Arbeitsgrundlage geben.** Eine KI kann gemeinsame Logik, explizite Annotationen und Zielausnahmen zusammen bearbeiten. Native Tests machen Änderungen sprachübergreifend prüfbar. Das kann doppelte Pflege reduzieren; ein gemessener Produktivitätsvorteil wird daraus nicht abgeleitet.

C#- und C++20-Erzeugung sind für den dokumentierten Teilumfang bereits implementiert. Rust und WebAssembly sind in 0.4.0 für den reinen Number64/Boolean-Teilumfang implementiert; siehe [Umfang, ABI und ausführbares Beispiel](docs/compiler/rust-wasm.de-DE.md). Native Blöcke unterstützt der Konverter selbst; der optionale BuildFilter ergänzt Buildauswahl und erhält die Annotationen bei der Vorverarbeitung.

## Aufgabe, Plattformen und Nachweis

| Ebene | Umfang | Nachweis / Grenze |
| --- | --- | --- |
| Build-Host | Node.js 20+, ohne IDE nutzbar | Frische Paketbeispiele unter Windows x64; kein neuer macOS-/Linux-Hostlauf |
| Ein-/Ausgabe | Annotiertes JavaScript → C#-/C++20-Methoden und Klassen | npm 0.3.0; Typmarker vor der Konvertierung erhalten |
| Ausführung | JS-Vergleich mit .NET 10 und MSVC C++20 `/fp:strict` | Native Regressionen; lokal in 0.3.1 zusätzlich 3 × 1.000.000 sfc32-Ausgaben mit .NET, MSVC und GCC/UBSan; siehe [Abnahme](docs/compiler/numeric-semantics.de-DE.md) |
| Engines / weitere Ziele | Unity, Unreal, Android, iOS, Konsolen, Rust, Wasm | Kein vollständiger Engine-/Mobile-Port belegt; Rust/Wasm-Skalarmethoden separat geprüft |

## Automatische Übersetzung: Schnellstart

```sh
npm install --save-dev gulp-mu-js2cs@0.4.2
```

```javascript
// quickstart.mjs - run with node quickstart.mjs
import { ConvertMethodSource } from 'gulp-mu-js2cs';

function Root(/*#double*/value)/*#double*/ {
    return Math.sqrt(value);
}
console.log(Root(9)); // JavaScript: 3
console.log(ConvertMethodSource('Root', Root.toString()));
console.log(ConvertMethodSource('Root', Root.toString(), { target: 'cpp' }));
```

```csharp
public double Root(double value) {
return System.Math.Sqrt(value);
}
```

```cpp
double Root(double value) {
return std::sqrt(value);
}
```

Die Zielmethoden entstehen automatisch, ohne selbst geschriebene native Blöcke. C# benötigt eine umgebende Klasse, C++ hier `<cmath>`. Beide nativen Aufrufe sollen für 9 den Wert 3 liefern; Erzeugung allein ist kein Kompilierungsnachweis. Die später beschriebenen nativen `ONLY`-/`NEVER`-Blöcke sind ein gesonderter Ausweg mit selbst zu prüfendem Verhalten.

Für eine Methode genügt dieses Paket. `gulp-mu-build-filter@2.1.1` liefert bei Buildvarianten erhaltenen Text (`annotated-v1`) oder ein `structured-v1`-Quellartefakt an `ConvertMethodSource`. `gulp-mu-vary@0.3.1` liefert für vererbte Modelle ein `ClassArtifact` an `ConvertClass`. Die strukturierte Herkunft ist methodengenau, keine tokenexakte Ziel-Source-Map. Kommentare erst nach den Annotationen auswertenden Stufen bereinigen.

## Verwandte Ansätze und der Schwerpunkt von µJS2CS

Typisierung durch Kommentare und die Übersetzung von JavaScript haben etablierte Vorläufer. Entscheidend ist, was die Kommentare steuern und welche Ergebnisse das Werkzeug erzeugt:

| Ansatz | Dokumentierter Schwerpunkt |
| --- | --- |
| [Buildless TypeScript](https://github.com/theScottyJam/BuildlessTypeScript) | TypeScript-Syntax in Kommentaren bei unmittelbar ausführbarem JavaScript |
| [JSDoc](https://jsdoc.app/tags-type) | Typbeschreibungen in JavaScript-Dokumentationskommentaren |
| [Closure Compiler](https://developers.google.com/closure/compiler) | JavaScript-Analyse, Typprüfung und optimierte JavaScript-Ausgabe |
| [js2cpp](https://github.com/fabiosantoscode/js2cpp) | Experimentelle JavaScript-nach-C++-Konvertierung mit Typinferenz durch Tern |
| [ts2c](https://github.com/andrei-markeev/ts2c) | JavaScript-/TypeScript-nach-C-Konvertierung |
| [NectarJS / estree-cpp](https://github.com/NectarJS/estree-cpp/blob/master/README.md) | C++-Erzeugung aus einem ECMAScript-AST mit dynamischem Werte-Wrapper |
| [asm.js](https://developer.mozilla.org/en-US/docs/Games/Tools/asm.js) | Eingeschränkter, optimierbarer JavaScript-Teilumfang mit typisierten Zahlenoperationen |
| **µJS2CS** | **Ausführbares JavaScript, explizite Konvertierungsannotation, ausgewählte native Blöcke und C#-/C++20-Erzeugung in einem Arbeitsablauf** |

µJS2CS verbindet diese Fähigkeiten für gemeinsame Anwendungs- und Spiellogik mit einer ausführbaren JavaScript-Referenz und nativen Vergleichstests. Das ist die Positionierung des Projekts, keine Behauptung belegter weltweiter Einzigartigkeit oder vollständiger Kompatibilität mit den anderen Werkzeugen.


µJS2CS erzeugt C# aus annotierten JavaScript-Funktionen. Installiere das Paket mit Node.js ab Version 20:

```sh
npm install --save-dev gulp-mu-js2cs@0.4.2
```

µJS2CS konvertiert einen unterstützten annotierten JavaScript-Teilumfang; eine Unity-Anbindung benötigt ein eigenes Zielprojekt und eigene Prüfungen. Version 0.1.0 exportiert einzelne Methoden mit einem begrenzten gemeinsamen Sprachumfang.

`ConvertMethod(name, funktion)` liefert den C#-Quelltext einer öffentlichen Instanzmethode. Übergib eine gewöhnliche Funktion vor der Minifizierung. Parameter benötigen einen Typmarker wie `/*#int*/_value`. Der Rückgabetyp steht hinter der Parameterliste und ist standardmäßig `void`. Verwende für C# gültige Namen und Typen. Einfache Typnamen, qualifizierte Typen und Arrays werden unterstützt.

Beispiel für `game/Meter.mjs`

```javascript
export function Meter() {}

Meter.prototype.Scale = function (/*#int*/_value)/*#int*/ {
    const /*#int*/factor = 2;
    return _value * factor;
};
```

Im `gulpfile.mjs` kann µGulp diesen exportierten Task aufrufen.

```javascript
import { writeFile } from "node:fs/promises";
import { ConvertMethod } from "gulp-mu-js2cs";
import { Meter } from "./game/Meter.mjs";

export async function ExportMeter() {
    const method = ConvertMethod("Scale", Meter.prototype.Scale);
    await writeFile("Meter.cs", "public class Meter {\n" + method + "\n}\n");
}
```

Bei einer lokalen Deklaration wie `const /*#int*/factor = 2;` gibt der Kommentar den C#-Typ an. Daraus wird `int factor = 2;`. Einfache Rückgaben mit bekannten Namen, nichtnegativen Dezimalzahlen und `+`, `-` und `*` teilen denselben Methodenrumpf. Verwende eine Anweisung pro Zeile. Der Konverter führt keine C#-Typprüfung durch; kompiliere die Ausgabe im Zielprojekt.

Metadaten stehen alternativ auf eigenen Zeilen am Anfang des Funktionsrumpfs:

```javascript
function Scale(_value) {
    //@CS:{types:{_value:"double",factor:"double"},returnType:"double"}
    const factor = 2;
    return _value * factor;
}
```

```csharp
public double Scale(double _value) {
    double factor = 2;
    return _value * factor;
}
```

Verwende `//@CS:` für Methodenmetadaten. Die Schlüssel heißen `types` und `returnType`. Metadaten überschreiben Inline-Typmarker. Bei mehrfachen Angaben gilt der letzte Wert. Schlüssel dürfen JSON-Strings oder unquotierte Bezeichner sein. Werte folgen der JSON-Syntax.

Für Prototypmethoden aus mehreren Modulen rufst du `ConvertMethod` einzeln auf und ergänzt die umgebende C#-Klasse. Die Grundbeispiele verwenden ausschließlich `gulp-mu-js2cs`. Das Handbuch zeigt zusätzlich die optionale Kombination mit `gulp-mu-build-filter`.

Das Handbuch zeigt an ausführbaren Funktionen, wie du Arraylängen, Quadratwurzeln, Listen, Warteschlangen, Stapel, Dictionaries und Zeichenketten in JavaScript und C# verwendest.

## Handbuch und Demo

[Handbuch (PDF)](docs/microJS2CS-de.pdf) · [Handbuch (Word)](docs/microJS2CS-de.docx)

Im geklonten Repository starten `npm ci` und `npm run demo` die Beispielkonvertierung. `npm test` prüft die API. `npm run verify:examples` erzeugt die C#-Prüfbeispiele; `dotnet run --project build/verification` kompiliert und führt sie mit dem .NET SDK aus. Für die optionale Filterprüfung setze `MU_BUILD_FILTER` auf den absoluten Pfad des lokal installierten Filter-Einstiegsmoduls.

`npm run docs:manual` baut beide Handbuchsprachen mit LibreOffice.

Die bearbeitbare Handbuchquelle liegt in `dev/docs/handbook/de-DE.src.docx`. Inhalt und Formatvorlagen dort in Word oder LibreOffice pflegen. Der Handbuch-Build aktualisiert die Verzeichnisse auf Arbeitskopien. Beim Übersetzen den letzten deutschen Vergleichsstand (`de-DE.docx`) mit der Quelle vergleichen, die Änderungen in `en-US.docx` übernehmen und danach den Vergleichsstand erneuern.

## Weiterentwicklung: C++, gemeinsame Architektur und Rust

Version 0.2.0 ergänzt `ConvertMethodSource` und `ConvertClass` für C# und Standard-C++20 sowie kleine mitgelieferte Kompatibilitätsbibliotheken. Erste gemeinsame Klassentests bestehen in beiden Zielsprachen. C++ ist noch in Entwicklung. Eine erste gemeinsame geprüfte IR verarbeitet reine `double`-/`bool`-Methoden für C# und C++20; vollständige JS-Semantik und Ownership-Analyse fehlen weiterhin. Rust und WebAssembly sind geplant. Die bestehenden DOCX-/PDF-Handbücher beschreiben weiterhin die ConvertMethod-Basis aus 0.1.0; die mitgelieferte Dokumentation unter docs/compiler beschreibt die Erweiterungen in 0.2.0.

Paketname und bestehende API bleiben erhalten. µJS2Native ist nur eine langfristige Namensoption. Die [Roadmap](https://github.com/mamekudz/microJS2CS/blob/main/ROADMAP.md), [Bestandsaufnahme](https://github.com/mamekudz/microJS2CS/blob/main/docs/compiler/assessment.de-DE.md), [Kompatibilitätsmatrix mit Entwicklungsbeispielen](https://github.com/mamekudz/microJS2CS/blob/main/docs/compiler/compatibility.de-DE.md) und [Wettbewerbsanalyse](https://github.com/mamekudz/microJS2CS/blob/main/docs/compiler/competition.de-DE.md) unterscheiden Implementierung und Planung. `npm run verify:vary` erzeugt die neuen C#-/C++-Prüfprojekte; `npm run docs:planning` aktualisiert die Planungsdokumentation aus ihren deutschen Pflegequellen.

Die [Dokumentation zum ersten IR-Schritt](https://github.com/mamekudz/microJS2CS/blob/main/docs/compiler/ir.de-DE.md) beschreibt Bindung, Typprüfung und die bewusst begrenzte Migration. Die API bleibt gleich:

```javascript
import { ConvertMethodSource } from "gulp-mu-js2cs";
function Half(/*#double*/_value)/*#double*/ {
    const /*#double*/half = _value / 2;
    return half;
}
const cs = ConvertMethodSource("Half", Half.toString());
const cpp = ConvertMethodSource("Half", Half.toString(), { target: "cpp" });
// Beide Methoden liefern für 5.0 den Wert 2.5.
```

`npm run verify:ir` erzeugt C#- und C++20-Prüfprogramme mit 539 Vergleichen je Ziel gegen die ursprünglichen JavaScript-Funktionen. Ausführung: `dotnet run --project build/ir-cs`; die C++-Buildbefehle stehen in der IR-Dokumentation. Komplexere Methoden behalten zunächst ihren bestehenden Konvertierungspfad. Diese begrenzte IR ist Bestandteil von Version 0.2.0.

## 0.3.1 - release notes

- Add task-oriented package documentation with an executable JavaScript-to-C#/C++20 example and explicit platform evidence.
- Fix nested assignment grouping, Number arithmetic, unsigned right shift, remainder and Math edge cases. Extend the pure IR with floor/ceil/trunc/abs/sign/min/max.
- Verify three million sfc32 outputs against JavaScript with compiled C#, MSVC C++20 and GCC C++20 (UBSan). See [numeric acceptance](docs/compiler/numeric-semantics.de-DE.md).
- MIT license; the six public exports and text API remain unchanged.


## License

MIT, copyright (c) 2026 Meinolf Amekudzi. See [LICENSE](LICENSE).

## 0.4.0 - Rust / WebAssembly

`ConvertMethodSource(name, source, { target: "rust" })` liefert eine native Rust-Funktion. `{ target: "wasm" }` liefert Rust-Quelltext mit einer skalaren WebAssembly-Exporthülle; rustc erzeugt daraus ein echtes `.wasm`-Modul. Beide Ziele akzeptieren den reinen Number64/Boolean-IR-Teilumfang. Klassen, Mutationen und native Blöcke sind noch nicht unterstützt. [Befehle, ABI und Abnahme](docs/compiler/rust-wasm.de-DE.md): je 1.619 Vergleiche mit JavaScript sowie vier zusätzliche boolesche Wasm-ABI-Prüfungen bestanden. WebAssembly wurde in Node ausgeführt; eine Browserabnahme wird nicht behauptet.

## Release-Metadaten und geprüfte Kombinationen

[Release-Notizen](RELEASES.json) und [Migrationshinweise](RELEASE-NOTES.md), [exakt geprüfte Versionskombinationen](COMPATIBILITY.json) und [Wächter-/Paketierungsvertrag](RELEASE-NOTES.md). Die Laufzeit-APIs bleiben unverändert.
