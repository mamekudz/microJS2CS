## Direkte Swift-RegExp und String-Fallbacks 0.18.0

Die direkte Swift-Ausgabe erhält eine begrenzte UTF-16-RegExp-Engine mit Literalen/Konstruktor, Captures, Zeichenklassen, Alternativen, Quantifizierern und g/i/m/s/y. exec/test, lastIndex, match/matchAll/search/replace sowie RegExp-split und wörtliche String-Ersetzung sind integriert. i ist auf ASCII begrenzt; Unicode-Flags, Lookarounds, Rückreferenzen, benannte Gruppen und replaceAll bleiben offen. [API, Grenzen und Abnahme](docs/compiler/swift-regexp-018.de-DE.md). Installation: `npm install --save-dev --save-exact gulp-mu-js2xxl@0.18.0`.

## Direkte Swift-Klassen und Closures 0.17.0

ConvertClass unterstützt vorbereitete Instanzklassen; direkte Swift-Methoden können Closures mit gemeinsamen veränderlichen Captures und explizitem this erzeugen. Array-Prädikate, Methodenbindung und Schleifenbindungen sind durch native Vergleiche geprüft. ARC bleibt auf azyklische Zustände begrenzt; Einfache Vererbung, super, statische Mitglieder und Getter sind jetzt enthalten; Setter, statische Blöcke, Instanzfelder, private und berechnete Mitglieder sowie Symbol-/Objektschlüssel sind ebenfalls enthalten. Synchrone Iterator-, hasInstance-, toStringTag-, isConcatSpreadable- und split-Protokolle sowie eigene match/matchAll/replace/search-Hooks werden ausgewertet. Der 0.18-Ausbau ergänzt Engine und Fallbacks innerhalb eines begrenzten Vertrags. [API, Beispiele und Grenzen](docs/compiler/swift-objects-017.de-DE.md). Paketversion: 0.17.0.

## Direkte Swift-Ausgabe 0.16.0

`ConvertMethodSource(..., {target: 'swift'})` erzeugt erstmals direkt Swift für annotierte Methoden mit skalaren Werten, UTF-16-Strings und Collections. `SwiftRuntimeSource` liefert die passende Swift-Laufzeit. Numerik, Bool, Kontrollfluss, 32-Bit-Operationen, rohe UTF-16-Codeeinheiten und azyklische Referenz-Collections sind enthalten; Klassen und Closures noch nicht. Die vorhandene Swift-Anbindung über Rust bleibt separat erhalten. [Beispiele und Grenzen](docs/compiler/swift-direct-016.de-DE.md). Installation: `npm install --save-dev --save-exact gulp-mu-js2xxl@0.16.0`.

Rust/WASM korrigiert im dynamischen Kompatibilitätspfad optionale Array-Prädikataufrufe, eigene `.length`-Eigenschaften und Array-`reverse` mit Referenz- und Lückenerhalt. `npm run verify:rust-corrections` vergleicht generierte Rust- und WASM-Ausführung mit JavaScript; das ersetzt keine vollständige Spielabnahme.

## Korrekturen und gemeinsame Grundlage 0.15.0

Rust/WASM erhält korrekte Präsenz bedingter Instanzeigenschaften, direkten SyntaxError-Throw und dynamischen `.size`-Zugriff sowie Array.unshift. Python-/Swift-/Go-Anbindungen übertragen UTF-16 blockweise; ABI-1-Skalarfunktionen bleiben erhalten. Zielmatrix und `verify:targets` unterscheiden geprüfte, offene und nicht unterstützte Funktionen. [Vertrag, Beispiele und Grenzen](docs/compiler/core-foundation-015.de-DE.md). Installation: `npm install --save-dev --save-exact gulp-mu-js2xxl@0.16.0`.

## Swift-/Go-Anbindungen 0.14.0

`GenerateSwiftBindings` und `GenerateGoBindings` ergänzen synchrone native Hostfassaden über dem Rust-Kern. Explizite Referenzen, JSON-Kopien, verlustfreies UTF-16 und binär64; Swift ist threadgebunden, Go serialisiert Aufrufe auf einem festen OS-Workerthread. Keine neuen Sprach-Emitter. [Buildbeispiele, Lebensdauer und Plattformgrenzen](docs/compiler/swift-go-014.de-DE.md). Installation: `npm install --save-dev --save-exact gulp-mu-js2xxl@0.16.0`.

## Kotlin-/Python-Anbindungen und TypeScript 0.13.0

Der neue Einstieg `gulp-mu-js2xxl/bindings` erzeugt eine Kotlin/JVM-Fassade über dem Java-Ziel sowie eine Python-ctypes-Anbindung an native Rust-Kerne. Alle sieben öffentlichen Einstiege enthalten TypeScript-Deklarationen. Es sind Hostanbindungen und API-Typen, keine zusätzlichen Quelltextemitter. [Beispiele, Builds, Lebensdauer und Grenzen](docs/compiler/host-bindings-013.de-DE.md). Installation: `npm install --save-dev --save-exact gulp-mu-js2xxl@0.16.0`.

## Gemeinsamer Kernvertrag 0.12.0

Der zusätzliche Opt-in `rustDynamicValues: true` deckt dynamische String-/Arrayformen, JSON-Speicherstände, begrenzte RegExp-Literale, geprüfte i128-BigInt-Arithmetik und WeakMap ab. Die Standardverträge bleiben erhalten. JSON-Hostfehler können ohne Instanzverlust behandelt werden. Umfang und Grenzen sind im verlinkten Rust/WASM-Vertrag beschrieben.

Rust/WASM ergänzt außerdem geordnete Map/Set, Daten-Deskriptoren, vorbereitete Vererbung/Getter und optional besitzende Closures. [APIs, Tests und offene Vollkerngrenzen](docs/compiler/rust-extended-012.de-DE.md). Hinzu kommen explizite Zyklusbereinigung, Callbackmuster, Object-Spread, Uint16Array und Klassenidentität.

Der C#/C++-Referenzwertpfad unterstützt zusätzlich switch, Dictionary-for-in, Inline-Casts, native Zielblöcke und Zuweisungen an bekannte Klassenfelder.

Java/JVM unterstützt jetzt den begrenzten Vertrag für typisierte Muster, lokale Arrow-Aufrufe, map, includes und Spread-push aus Rust/WASM. Gemeinsame Syntaxprüfungen und ausführbare Fälle sichern den Abgleich. C#/C++ behalten ihre bisherigen Verträge; die Abschnitte oben beschreiben die inzwischen ergänzten Hostanbindungen. [Umfang und Zielmatrix](docs/compiler/multi-target-core.de-DE.md). Installiere `gulp-mu-js2xxl@0.16.0` mit exakter Version.

## Rust/WASM-Kernsprache und HTTP-Loader 0.11.0

Ergänzt begrenzte typisierte Destrukturierung, synchrone lokale Arrow-Aufrufe, map, includes und Spread bei push im Rust/WASM-Kompatibilitätspfad. Der Browserloader unterscheidet kodierte HTTP-Content-Length von dekodierten Bytegrenzen. Die bisherigen Java-, C#- und C++-Syntaxverträge bleiben unverändert. [Verträge, Beispiele und Abnahme](docs/compiler/rust-core-011.de-DE.md). gulp-mu-js2xxl@0.16.0 mit exakter Version installieren.

## Java/JVM 0.10.0

Ergänzt `target: 'java'` für ConvertMethodSource/ConvertClass und den zusätzlichen Export `JavaRuntimeSource`. Der begrenzte annotierte Methoden-/Klassen-/Collection-Vertrag läuft damit auch auf Java 17+, einschließlich der Erweiterungen aus 0.9.0. Generierte Mitglieder gehören in eine umgebende Java-Klasse mit MuJs.java. `gulp-mu-js2xxl@0.16.0` mit exakter Version installieren oder das passende lokale Archiv testen. [Einstieg, APIs, Grenzen und JVM-Abnahme](docs/compiler/java-jvm.de-DE.md).

## Rust/Wasm 0.9.0

Ergänzt typisiertes for-of, optionale Zugriffe/Aufrufe, Nullish-Coalescing, Object.assign für Datenfelder, synchrone some/filter-Arrow-Prädikate mit Captures und Number-Potenzen. Der getrennte Einstieg `/class` bereitet annotierte ES-Basisklassen für ConvertClass einschließlich Konstruktorlogik vor. Methodengruppen verwenden `rustCompatibility: true`. Noch nicht in npm 0.8.0 enthalten. [Verträge, Grenzen und lokale Abnahme](docs/compiler/rust-language-090.de-DE.md).

## Allgemeine Dateiverschlüsselung ab 0.8.0

Version 0.8.0 ergänzt getrennte Einstiege `/package`, `/node` und `/browser`. Sie verschlüsseln beliebige Bytes und erlauben Klartext-Anwenderdateien nur ausdrücklich. Konverter-Exporte bleiben unverändert. [API, Beispiele und Formatvertrag](docs/compiler/encrypted-packages.de-DE.md).

## Deutsch

## Migration von µJS2CS

Version 0.7.0 führt `gulp-mu-js2cs` als `gulp-mu-js2xxl` weiter. Projekt und Repository heißen `microJS2XXL`. Konvertierungsregeln und die sieben öffentlichen Exporte bleiben gegenüber 0.6.0 unverändert; C# bleibt neben den bestehenden C++20- und Rust/WebAssembly-Pfaden unterstützt.

```sh
npm uninstall gulp-mu-js2cs
npm install --save-dev --save-exact gulp-mu-js2xxl@0.16.0
```

Imports im Anwendungscode und in `gulpfile.mjs` auf `import { ConvertMethodSource } from 'gulp-mu-js2xxl';` umstellen. `ConvertMethod`, `ConvertMethodSource`, `ConvertClass`, `SelectSource` und die Runtime-Quellpfade behalten Namen und Signaturen. `//@CS:`, kompatible `//@UCS:`-Metadaten und die annotierte/strukturierte Übergabe von µBuildFilter bleiben erhalten. Es gab keine eigene Paket-CLI; vorhandene Gulp-Tasknamen bleiben verfügbar. Frühere Versionen von `gulp-mu-js2cs` bleiben als separates Paket verfügbar; die Installation des neuen Namens leitet alte Imports nicht automatisch um. Für isolierte Archivtests kann auch das passende Archiv `gulp-mu-js2xxl-0.14.0.tgz` installiert werden.

## µLib-Unterstützung und typische Aufgaben

[µLib™ (microLib)](https://github.com/mamekudz/microLib) ist die zugehörige modulare JavaScript-Bibliothek. µJS2XXL verarbeitet einzelne annotierte Methoden innerhalb seines dokumentierten JavaScript-Teilumfangs, auch aus einer auf µLib basierenden Anwendung. Die gesamte µLib wird weder importiert noch mitgeliefert oder automatisch portiert. DOM, GUI, Audio, Browserdienste und eigene Prototyphelfer benötigen Zielimplementierungen oder unterstützte Anpassungen. Diagnosen verwenden einen installierten `String.prototype.i18xTrans`-Hook, sonst den englischen Fallback. Das bedeutet weder Unterstützung jeder µLib/i18x-API-Schreibweise noch eine Freigabe zur Verwendung von µLib.

Für Aufgaben wie gemeinsame JavaScript-Berechnungen in .NET, C++20-Methodengenerierung, Übersetzung zusammengesetzter Modellklassen oder den Vergleich nativer Rust-/WebAssembly-Ergebnisse mit JavaScript dient annotierter Methodentext als Eingabe. C# ist das Standardziel; `target: 'cpp'`, `'rust'` oder `'wasm'` wählen die anderen bestehenden Pfade. Rust/Wasm liefern Rust-Quelltext zur Kompilierung mit rustc. µVary liefert Klassenartefakte; µBuildFilter kann Varianten auswählen und dabei Metadaten erhalten. Plattformdienste und nicht unterstütztes JavaScript bleiben Aufgabe der Zielanwendung.

## Rust und WebAssembly

**Version 0.6.0 übernimmt den annotierten Methoden-/Klassenvertrag einschließlich Collections.** Rust und Wasm unterstützen Schleifen, Zuweisungen, 32-Bit-Operationen, UTF-16-Strings, Arrays/verschachtelte Arrays, Listen, Dictionaries, Queue/Stack sowie µVary-Klassen mit Feldern, statischen Mitgliedern, gebundenen Callbacks und Standardargumenten. Das bisherige Paket gulp-mu-js2cs erhielt diesen Umfang mit 0.6.0.

`ConvertMethodSource(name, source, {target: 'rust'})` und `{target: 'wasm'}` liefern **Rust-Quelltext**. rustc erzeugt daraus die native Ausgabe bzw. WebAssembly. Auch `ConvertClass` akzeptiert beide Ziele. Für Klassen/Collections die mitgelieferte `RustRuntimeSource` einmal einbinden; zusammengehörige aufrufende Methoden einheitlich mit `rustCompatibility: true` erzeugen. Native Referenzen verwenden geteilte `mu_js::Value`-Handles, Wasm geprüfte u32-Handles mit expliziter Freigabe. Text-API und C#/C++-ABI bleiben erhalten.

Natives Rust und echtes Wasm in Node bestehen jeweils **sechs Millionen sfc32-Ausgaben gegen JavaScript**, verteilt auf skalaren und gemeinsamen Arrayzustand, den vollständigen Numerikkorpus mit 5.847 Fällen, 51 Collectionfälle, Klassen-/Kompositions-/Lebensdauertests und weitere Kontrollfluss-/ABI-Tests. Ausführen mit `npm run verify:rust-all`. [Vollständiger Umfang, Beispiele, Ownership, Fehler und Abnahme](docs/compiler/rust-compatibility.de-DE.md).

Der Konverter bleibt begrenzt: allgemeine Closures, Async, dynamische Prototypen, beliebige zyklische Heaps und automatische Browser-/Engineadapter gehören nicht zum Vertrag. Transzendente Math-Funktionen versprechen keine Bitgleichheit auf jedem Host. Browser-, Apple-/Unity- und Performanceabnahme bleiben offen.

**Version 0.5.3:** Bitzuweisungen (`&=`, `|=`, `^=`) auf typisierten `double`-/`int`-Bezeichnern erhalten JS-Konvertierung und Auswertungsreihenfolge. Berechnete numerische Array-/Listenindizes werden in C# und C++ auf int32 geprüft; Dictionary-Schlüssel bleiben unverändert. Brüche und nichtendliche Indizes werden abgelehnt statt abgeschnitten. Siehe [Numerikvertrag und native Tests](docs/compiler/numeric-semantics.de-DE.md). Das veröffentlichte Paket 0.5.2 enthält diese Änderungen noch nicht.

**Version 0.5.2:** Shift-Zuweisungen (`<<=`, `>>=`, `>>>=`) auf typisierten `double`-/`int`-Bezeichnern erhalten jetzt JS-Zahlenkonvertierung und Auswertungsreihenfolge. Array-/Property-Ziele werden ausdrücklich abgelehnt. Siehe [Numerikvertrag](docs/compiler/numeric-semantics.de-DE.md). Das frühere Archiv 0.5.1 enthält diese Korrektur nicht.

Version 0.5.1 ergänzt einen begrenzten ToInt32-Schnellpfad ohne API-/ABI-Wechsel gegenüber 0.5.0. Native Numerik- und Arrayregressionen bestehen in C#, MSVC und GCC; siehe [Numeriknachweis](docs/compiler/numeric-semantics.de-DE.md).


Verwende einen unterstützten Teil vorhandener JavaScript-Logik aus dem Browser auch in .NET oder einer nativen C++20-Anwendung. µJS2XXL erwartet **annotierten JavaScript-Methodentext** oder ein zusammengesetztes Klassenartefakt und liefert **C#- oder C++20-Quelltext**. Die gemeinsame Berechnung bleibt einmal gepflegt; Anwendung, Zieltypen und externe Dienste stellt das Zielprojekt. Eine vollständige JavaScript-Laufzeit wird nicht nachgebildet.

## Eine JavaScript-Quelle. Explizite Steuerung. C# und C++20.

Release 0.4.3 korrigierte C++-Arrayparameterkopien durch Vektorreferenzen. Die **Weiterentwicklung in 0.5.0** verwendet nun durchgängig gemeinsame Collection-Handles, einschließlich Listen, Dictionaries, Unterarrays, Aliasen, Feldern und Rückgaben. Parameterneubindung und null-Defaults sind unterstützt. Siehe [Arrayvertrag](docs/compiler/array-parameters.de-DE.md).

Alle 22 Befunde der Collectionprüfung sind in 0.5.0 behoben; 52 native Identitäts-/Lebensdauerfälle bestehen gegen JavaScript in C#, MSVC und GCC. **Erzeugte C++-Typen und ABI ändern sich** auf `mu_js::array<T>`, `mu_js::list<T>` und `mu_js::dictionary<K,V>`; native Aufrufer neu erzeugen/kompilieren und die passende Runtime verwenden. Text-APIs und C#-Typen bleiben erhalten. [Migration, Beispiel, Grenzen und Nachweise](docs/compiler/collection-references.de-DE.md). Die Apple-/Unity-Abnahme steht weiterhin aus.

**Comment-Driven Multi-Target Transpilation** beschreibt die Idee hinter µJS2XXL: Gemeinsame Logik bleibt als JavaScript ausführbar; Kommentare steuern ihre Übersetzung nach C# und C++20. Eine Annotation wie `/*#double*/` ist eine Anweisung an den Generator. JavaScript ignoriert den Kommentar und führt dieselbe Funktion weiterhin aus.

- **Eine ausführbare Referenz behalten.** Gemeinsame Berechnungen in JavaScript entwickeln und debuggen, dann die erzeugten nativen Implementierungen mit dieser Quelle vergleichen.
- **Zielentscheidungen sichtbar machen.** Native Typen und unterstützte Methodenabbildungen direkt bei der Logik festlegen; ausgewählte native C#- oder C++-Blöcke ergänzen, wenn eine Plattform eine eigene Implementierung benötigt.
- **Variable Objekte für mehrere Ziele erzeugen.** Modellkomposition mit µVary, Buildvarianten mit µBuildFilter und Methoden-/Klassenerzeugung mit µJS2XXL in einer automatisierten Node.js- oder Gulp-Pipeline verbinden.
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
npm install --save-dev --save-exact gulp-mu-js2xxl@0.16.0
```

```javascript
// quickstart.mjs - run with node quickstart.mjs
import { ConvertMethodSource } from 'gulp-mu-js2xxl';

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

## Verwandte Ansätze und der Schwerpunkt von µJS2XXL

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
| **µJS2XXL** | **Ausführbares JavaScript, explizite Konvertierungsannotation, ausgewählte native Blöcke und C#-/C++20-Erzeugung in einem Arbeitsablauf** |

µJS2XXL verbindet diese Fähigkeiten für gemeinsame Anwendungs- und Spiellogik mit einer ausführbaren JavaScript-Referenz und nativen Vergleichstests. Das ist die Positionierung des Projekts, keine Behauptung belegter weltweiter Einzigartigkeit oder vollständiger Kompatibilität mit den anderen Werkzeugen.


µJS2XXL erzeugt C# aus annotierten JavaScript-Funktionen. Installiere das Paket mit Node.js ab Version 20:

```sh
npm install --save-dev --save-exact gulp-mu-js2xxl@0.16.0
```

µJS2XXL konvertiert einen unterstützten annotierten JavaScript-Teilumfang; eine Unity-Anbindung benötigt ein eigenes Zielprojekt und eigene Prüfungen. Version 0.1.0 exportiert einzelne Methoden mit einem begrenzten gemeinsamen Sprachumfang.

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
import { ConvertMethod } from "gulp-mu-js2xxl";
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

Für Prototypmethoden aus mehreren Modulen rufst du `ConvertMethod` einzeln auf und ergänzt die umgebende C#-Klasse. Die Grundbeispiele verwenden ausschließlich `gulp-mu-js2xxl`. Das Handbuch zeigt zusätzlich die optionale Kombination mit `gulp-mu-build-filter`.

Das Handbuch zeigt an ausführbaren Funktionen, wie du Arraylängen, Quadratwurzeln, Listen, Warteschlangen, Stapel, Dictionaries und Zeichenketten in JavaScript und C# verwendest.

## Handbuch und Demo

[Handbuch (PDF)](docs/microJS2XXL-de.pdf) · [Handbuch (Word)](docs/microJS2XXL-de.docx)

Im geklonten Repository starten `npm ci` und `npm run demo` die Beispielkonvertierung. `npm test` prüft die API. `npm run verify:examples` erzeugt die C#-Prüfbeispiele; `dotnet run --project build/verification` kompiliert und führt sie mit dem .NET SDK aus. Für die optionale Filterprüfung setze `MU_BUILD_FILTER` auf den absoluten Pfad des lokal installierten Filter-Einstiegsmoduls.

`npm run docs:manual` baut beide Handbuchsprachen mit LibreOffice.

Die bearbeitbare Handbuchquelle liegt in `dev/docs/handbook/de-DE.src.docx`. Inhalt und Formatvorlagen dort in Word oder LibreOffice pflegen. Der Handbuch-Build aktualisiert die Verzeichnisse auf Arbeitskopien. Beim Übersetzen den letzten deutschen Vergleichsstand (`de-DE.docx`) mit der Quelle vergleichen, die Änderungen in `en-US.docx` übernehmen und danach den Vergleichsstand erneuern.

## Weiterentwicklung: C++, gemeinsame Architektur und Rust

Version 0.2.0 ergänzt `ConvertMethodSource` und `ConvertClass` für C# und Standard-C++20 sowie kleine mitgelieferte Kompatibilitätsbibliotheken. Erste gemeinsame Klassentests bestehen in beiden Zielsprachen. C++ ist noch in Entwicklung. Eine erste gemeinsame geprüfte IR verarbeitet reine `double`-/`bool`-Methoden für C# und C++20; vollständige JS-Semantik und Ownership-Analyse fehlen weiterhin. Rust und WebAssembly haben eine skalare und eine Klassen-/Collection-Implementierung; siehe den eigenen Abschnitt oben. Die bestehenden DOCX-/PDF-Handbücher beschreiben weiterhin die ConvertMethod-Basis aus 0.1.0; die mitgelieferte Dokumentation unter docs/compiler beschreibt die Erweiterungen in 0.2.0.

Paketname und bestehende API bleiben erhalten. µJS2Native ist nur eine langfristige Namensoption. Die [Roadmap](https://github.com/mamekudz/microJS2XXL/blob/main/ROADMAP.md), [Bestandsaufnahme](https://github.com/mamekudz/microJS2XXL/blob/main/docs/compiler/assessment.de-DE.md), [Kompatibilitätsmatrix mit Entwicklungsbeispielen](https://github.com/mamekudz/microJS2XXL/blob/main/docs/compiler/compatibility.de-DE.md) und [Wettbewerbsanalyse](https://github.com/mamekudz/microJS2XXL/blob/main/docs/compiler/competition.de-DE.md) unterscheiden Implementierung und Planung. `npm run verify:vary` erzeugt die neuen C#-/C++-Prüfprojekte; `npm run docs:planning` aktualisiert die Planungsdokumentation aus ihren deutschen Pflegequellen.

Die [Dokumentation zum ersten IR-Schritt](https://github.com/mamekudz/microJS2XXL/blob/main/docs/compiler/ir.de-DE.md) beschreibt Bindung, Typprüfung und die bewusst begrenzte Migration. Die API bleibt gleich:

```javascript
import { ConvertMethodSource } from "gulp-mu-js2xxl";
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

## Repository initialisieren

`npm run project:init` installiert die npm-Abhängigkeiten und lädt fehlende, fest versionierte Swift-/Rust-/Go-Toolchains für Ubuntu 24.04 x86_64 (unter Windows: WSL) nach. In µGulp steht derselbe Task unter Wartung bereit. `npm run project:doctor` prüft den vorhandenen Stand. Einzelheiten und weitere Compiler-Voraussetzungen: [Projekt-Init im Repository](https://github.com/mamekudz/microJS2XXL/blob/main/dev/PROJECT-INIT.md). Generierte Daten unter `build` werden nicht auf das NAS gespiegelt.
