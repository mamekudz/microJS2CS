## Umbenannt in gulp-mu-js2xxl

**Dieses Paket ist veraltet. Verwende [gulp-mu-js2xxl](https://www.npmjs.com/package/gulp-mu-js2xxl).** µJS2CS heißt jetzt µJS2XXL; die Weiterentwicklung erfolgt im [Projekt microJS2XXL](https://github.com/mamekudz/microJS2XXL). Passe die Abhängigkeit und Importpfade an. Bestehende Konverter-API-Namen bleiben kompatibel.

Version 0.6.1 ergänzt ausschließlich diesen Umbenennungshinweis und die Release-Metadaten. Der Konvertercode entspricht unverändert 0.6.0.

> This README describes 0.6.0. For a supplied local archive, use `npm install --save-dev ./gulp-mu-js2cs-0.6.0.tgz`. Registry installation requires that version to be published.

## Rust und WebAssembly

**Version 0.6.0 übernimmt den annotierten Methoden-/Klassenvertrag einschließlich Collections.** Rust und Wasm unterstützen Schleifen, Zuweisungen, 32-Bit-Operationen, UTF-16-Strings, Arrays/verschachtelte Arrays, Listen, Dictionaries, Queue/Stack sowie µVary-Klassen mit Feldern, statischen Mitgliedern, gebundenen Callbacks und Standardargumenten. Im veröffentlichten npm-Paket 0.5.3 steckt noch der frühere skalare Teilumfang.

`ConvertMethodSource(name, source, {target: 'rust'})` und `{target: 'wasm'}` liefern **Rust-Quelltext**. rustc erzeugt daraus die native Ausgabe bzw. WebAssembly. Auch `ConvertClass` akzeptiert beide Ziele. Für Klassen/Collections die mitgelieferte `RustRuntimeSource` einmal einbinden; zusammengehörige aufrufende Methoden einheitlich mit `rustCompatibility: true` erzeugen. Native Referenzen verwenden geteilte `mu_js::Value`-Handles, Wasm geprüfte u32-Handles mit expliziter Freigabe. Text-API und C#/C++-ABI bleiben erhalten.

Natives Rust und echtes Wasm in Node bestehen jeweils **sechs Millionen sfc32-Ausgaben gegen JavaScript**, verteilt auf skalaren und gemeinsamen Arrayzustand, den vollständigen Numerikkorpus mit 5.847 Fällen, 51 Collectionfälle, Klassen-/Kompositions-/Lebensdauertests und weitere Kontrollfluss-/ABI-Tests. Ausführen mit `npm run verify:rust-all`. [Vollständiger Umfang, Beispiele, Ownership, Fehler und Abnahme](docs/compiler/rust-compatibility.de-DE.md).

Der Konverter bleibt begrenzt: allgemeine Closures, Async, dynamische Prototypen, beliebige zyklische Heaps und automatische Browser-/Engineadapter gehören nicht zum Vertrag. Transzendente Math-Funktionen versprechen keine Bitgleichheit auf jedem Host. Browser-, Apple-/Unity- und Performanceabnahme bleiben offen.

**Version 0.5.3:** Bitzuweisungen (`&=`, `|=`, `^=`) auf typisierten `double`-/`int`-Bezeichnern erhalten JS-Konvertierung und Auswertungsreihenfolge. Berechnete numerische Array-/Listenindizes werden in C# und C++ auf int32 geprüft; Dictionary-Schlüssel bleiben unverändert. Brüche und nichtendliche Indizes werden abgelehnt statt abgeschnitten. Siehe [Numerikvertrag und native Tests](docs/compiler/numeric-semantics.de-DE.md). Das veröffentlichte Paket 0.5.2 enthält diese Änderungen noch nicht.

**Version 0.5.2:** Shift-Zuweisungen (`<<=`, `>>=`, `>>>=`) auf typisierten `double`-/`int`-Bezeichnern erhalten jetzt JS-Zahlenkonvertierung und Auswertungsreihenfolge. Array-/Property-Ziele werden ausdrücklich abgelehnt. Siehe [Numerikvertrag](docs/compiler/numeric-semantics.de-DE.md). Das frühere Archiv 0.5.1 enthält diese Korrektur nicht.

Version 0.5.1 ergänzt einen begrenzten ToInt32-Schnellpfad ohne API-/ABI-Wechsel gegenüber 0.5.0. Native Numerik- und Arrayregressionen bestehen in C#, MSVC und GCC; siehe [Numeriknachweis](docs/compiler/numeric-semantics.de-DE.md).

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

C#- und C++20-Erzeugung sind für den dokumentierten Teilumfang bereits implementiert. Rust und WebAssembly unterstützen lokal zusätzlich die oben beschriebene Klassen-/Collection-Erweiterung; siehe [Umfang, ABI und ausführbares Beispiel](docs/compiler/rust-wasm.de-DE.md). Native Blöcke unterstützt der Konverter selbst; der optionale BuildFilter ergänzt Buildauswahl und erhält die Annotationen bei der Vorverarbeitung.

## Aufgabe, Plattformen und Nachweis

| Ebene | Umfang | Nachweis / Grenze |
| --- | --- | --- |
| Build-Host | Node.js 20+, ohne IDE nutzbar | Frische Paketbeispiele unter Windows x64; kein neuer macOS-/Linux-Hostlauf |
| Ein-/Ausgabe | Annotiertes JavaScript → C#-/C++20-Methoden und Klassen | npm 0.3.0; Typmarker vor der Konvertierung erhalten |
| Ausführung | JS-Vergleich mit .NET 10 und MSVC C++20 `/fp:strict` | Native Regressionen; lokal in 0.3.1 zusätzlich 3 × 1.000.000 sfc32-Ausgaben mit .NET, MSVC und GCC/UBSan; siehe [Abnahme](docs/compiler/numeric-semantics.de-DE.md) |
| Engines / weitere Ziele | Unity, Unreal, Android, iOS, Konsolen, Rust, Wasm | Kein vollständiger Engine-/Mobile-Port belegt; Rust/Wasm-Methoden, Klassen und Collections separat geprüft |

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

Version 0.2.0 ergänzt `ConvertMethodSource` und `ConvertClass` für C# und Standard-C++20 sowie kleine mitgelieferte Kompatibilitätsbibliotheken. Erste gemeinsame Klassentests bestehen in beiden Zielsprachen. C++ ist noch in Entwicklung. Eine erste gemeinsame geprüfte IR verarbeitet reine `double`-/`bool`-Methoden für C# und C++20; vollständige JS-Semantik und Ownership-Analyse fehlen weiterhin. Rust und WebAssembly haben eine skalare und eine Klassen-/Collection-Implementierung; siehe den eigenen Abschnitt oben. Die bestehenden DOCX-/PDF-Handbücher beschreiben weiterhin die ConvertMethod-Basis aus 0.1.0; die mitgelieferte Dokumentation unter docs/compiler beschreibt die Erweiterungen in 0.2.0.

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

## 0.4.0 - Rust / WebAssembly (historischer Releaseumfang)

`ConvertMethodSource(name, source, { target: "rust" })` liefert eine native Rust-Funktion. `{ target: "wasm" }` liefert Rust-Quelltext mit einer skalaren WebAssembly-Exporthülle; rustc erzeugt daraus ein echtes `.wasm`-Modul. Beide Ziele akzeptieren den reinen Number64/Boolean-IR-Teilumfang. Klassen, Mutationen und native Blöcke sind noch nicht unterstützt. [Befehle, ABI und Abnahme](docs/compiler/rust-wasm.de-DE.md): je 1.619 Vergleiche mit JavaScript sowie vier zusätzliche boolesche Wasm-ABI-Prüfungen bestanden. WebAssembly wurde in Node ausgeführt; eine Browserabnahme wird nicht behauptet.

## Release-Metadaten und geprüfte Kombinationen

[Release-Notizen](RELEASES.json) und [Migrationshinweise](RELEASE-NOTES.md), [exakt geprüfte Versionskombinationen](COMPATIBILITY.json) und [Wächter-/Paketierungsvertrag](RELEASE-NOTES.md). Die Laufzeit-APIs bleiben unverändert.
