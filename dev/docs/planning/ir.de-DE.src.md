**Aktueller Stand in 0.6.0:** Methoden, Klassen, Collections und Wasm-Handle-ABI sind implementiert und nativ geprüft. [Verbindlicher aktueller Umfang und Abnahme](rust-compatibility.de-DE.md). Die folgenden datierten Abschnitte beschreiben frühere Implementierungs- bzw. Planungsstände; deren Einschränkung auf Skalare gilt nicht mehr für den lokalen Stand.

# Gemeinsame IR – Schritt 1

Ergänzung 26.12.2026, lokal nach 0.5.3: Rust/Wasm verwenden auf ausdrückliche
interne Auswahl zusätzlich IR-Version 2 mit gebundenem lokalem Zustand,
Zuweisungen/Updates, Bitoperationen und for/while/do-Schleifen samt break/continue.
Der bisherige reine C#/C++-Pfad bleibt Version 1 und unverändert. Const-/TDZ- und
Typprüfung bleiben verbindlich; Effekte werden konservativ als lokale Zustandsarbeit
markiert. Keine allgemeine Modulbindung oder öffentliche IR-API. Umfang und native
Abnahme stehen in [Rust/Wasm](rust-wasm.de-DE.md).

Stand: 21.12.2026, Release 0.2.0 mit begrenztem IR-Teilumfang. Die öffentlichen Exporte und Aufrufsignaturen bleiben unverändert. `ConvertMethodSource` verwendet automatisch die interne IR, wenn eine vollständige Methode in den unten beschriebenen Teilumfang fällt. `ConvertClass` nutzt diesen Weg für passende Methoden über seinen bestehenden Aufruf. `ConvertMethod` bleibt unverändert. Eine öffentliche IR-API wird nicht eingeführt.

## Tatsächlich implementiert

`src/ir/pure.mjs` bindet Parameter und lokale Variablen an Symbol-IDs, bildet lexikalische Blockbereiche und prüft Typen, Initialisierung und strukturell vollständige Rückgabepfade. Die IR enthält strukturierte Operationen, die semantischen Typ-IDs `Number64` und `Boolean`, Symbolreferenzen, Quellspannen und die für diesen Teilumfang bewiesene Effektangabe `pure`. Sie enthält keine Acorn-Knoten, Zielsprachentexte oder ausführbaren Funktionen, ist tief eingefroren und lässt sich als JSON serialisieren. Quellspannen sind UTF-16-Offsets im ausgewählten Funktionstext, nicht in der ursprünglichen Datei vor der Zielblockauswahl.

`src/backends/pure.mjs` enthält C#- und C++-Printer mit getrennten Typ- und Intrinsic-Zuordnungen. Beide konsumieren dieselbe geprüfte IR. Lokale Namen werden kollisionsfrei vergeben, damit verschachtelte JS-Variablen gleichen Namens auch unter den strengeren C#-Namensregeln funktionieren.

Unterstützt werden explizit mit `double` beziehungsweise `bool` typisierte Parameter und Ergebnisse, initialisierte `let`-/`const`-Variablen mit Typannotation, Blöcke, `return`, `if`/`else` und bedingte Ausdrücke. Ausdrücke umfassen Zahl-/Bool-Literale, gebundene Variablen, `+`, `-`, `*`, `/`, Vergleiche, Gleichheit zwischen gleichen Typen, boolesches `!`, `&&` und `||`, unäres `+`/`-` sowie `Math.sqrt` und `Math.round` mit einem numerischen Argument. `Math` bezeichnet dabei das unveränderte Standardobjekt. Kurzschlussauswertung und die Auswahl genau eines bedingten Zweigs bleiben erhalten. Zahlkonstanten werden als Binär64-Werte ausgegeben, auch bei `1 / 2` oder hexadezimaler Quellschreibweise. `Math.round` nutzt die mitgelieferte JS-kompatible Runtime.

## Beispiel über die unveränderte API

```javascript
import { ConvertMethodSource } from "gulp-mu-js2xxl";

function Half(/*#double*/_value)/*#double*/ {
    const /*#double*/half = _value / 2;
    return half;
}

const source = Half.toString();
console.log(ConvertMethodSource("Half", source));
console.log(ConvertMethodSource("Half", source, { target: "cpp" }));
console.log(Half(5)); // 2.5
```

Die erzeugte C#-Methode lautet:

```csharp
public double Half(double _value) {
double muLocal1 = (_value / 2.0);
return muLocal1;
}
```

C++20 erhält dieselbe Methode ohne `public`; im Klassenkörper muss sie öffentlich zugänglich sein. Beide liefern für `5.0` den Wert `2.5`. Intrinsic-Beispiele mit `round` benötigen weiterhin `MuJsRuntime.cs` beziehungsweise `mu_js_runtime.hpp`; `sqrt` benötigt die entsprechende Mathematikbibliothek. C++ ohne Fast-Math oder andere Transformationen bauen, die IEEE-754-Verhalten verändern; geprüft wurde MSVC mit `/fp:strict`.

## Migrationsgrenze und Diagnosen

Die Zulässigkeitsprüfung erfolgt vor der Absenkung. Andere Typen, `var`, Defaultparameter, Schleifen, Zuweisungen, Objekt-/Feldzugriffe, allgemeine Aufrufe, Closures, native Zielblöcke und Cast-Metadaten bleiben im bisherigen Konvertierungspfad. Unaufgelöste externe Symbole benötigen den späteren Modulbinder und bleiben ebenfalls dort. Das bedeutet bestehende Unterstützung oder bestehende Diagnose, keine Zusage vollständiger Semantik für diesen Pfad.

Innerhalb des IR-Teilumfangs werden Typkonflikte mit `IR_TYPE_MISMATCH`, Lesen vor Initialisierung mit `IR_UNINITIALIZED_BINDING`, fehlende Rückgabe mit `IR_MISSING_RETURN` und doppelte Bindung mit `IR_DUPLICATE_BINDING` abgelehnt. Solche Fehler werden nicht durch Rückfall auf den alten Emitter verdeckt. Die bestehende englische/i18x-Diagnoseausgabe wird wiederverwendet. Numerische JS-Truthiness wird in diesem Schritt nicht in boolesche Bedingungen umgedeutet.

Noch offen sind allgemeine Typinferenz, `var`-Hoisting, Mutationen, explizite Sequenzierung von Seiteneffekten, Objektidentität, Callgraph, Module, Closures und Ownership. `pure` ist ein Nachweis für die zugelassene Syntax, keine bereits implementierte allgemeine Effektanalyse. Die gesamte Engine-Klassenerzeugung ist noch nicht auf IR umgestellt.

## Reproduzierbare Prüfung

`npm test` prüft unter anderem Bindung und Shadowing, unveränderliche/serialisierbare IR, beide Printer, Diagnosecodes, Metadaten und den Erhalt der Migrationsgrenzen. `npm run verify:ir` erzeugt zwei native Prüfprogramme aus denselben unveränderten JavaScript-Funktionen und deren in JavaScript berechneten Erwartungen:

```text
npm run verify:ir
dotnet run --project build/ir-cs
```

In einer MSVC-Entwicklerkonsole:

```text
cl /nologo /std:c++20 /EHsc /fp:strict /Fe:build\ir-cpp\verify.exe /Fo:build\ir-cpp\verify.obj build\ir-cpp\main.cpp
build\ir-cpp\verify.exe
```

Alternativ mit einer vorhandenen GCC-C++20-Toolchain (hier nicht ausgeführt):

```text
g++ -std=c++20 -ffp-contract=off build/ir-cpp/main.cpp -o build/ir-cpp/verify
build/ir-cpp/verify
```

Je Ziel wurden 539 Vergleiche bestanden: sieben Funktionen, 13 Grenzfälle und 64 deterministisch erzeugte Werte. Zahlen werden bitgenau einschließlich negativem Null verglichen; NaN wird als NaN geprüft, ohne Payload-Zusage. Zusätzlich bestehen die bisherigen C#-Beispiele und µVary-Klassentests in C# und C++20. Der lokale Originalkorpus mit 17 Modellen und 425 Methoden kompiliert mit 0 Fehlern und 104 Warnungen; das ist keine Ausführung des vollständigen Spiels.

## Erweiterung im lokalen Stand 0.3.1

Zusätzlich sind floor, ceil, trunc, abs und sign mit einem Number64-Argument sowie min/max mit beliebig vielen Number64-Argumenten als geprüfte Intrinsics implementiert. min/max mit null Argumenten liefern die JavaScript-Identitäten. Mutationen und Bitoperationen bleiben im Kompatibilitätspfad. Native Grenzfallprüfung beider Pfade: [Numerik-Abnahme](numeric-semantics.de-DE.md).

## Rust/WebAssembly 0.4.0

Skalare Number64/Boolean-Methoden sind über target rust/wasm implementiert. Je 1.619 native Rust-/Wasm-Beobachtungen stimmen mit JavaScript überein; vier zusätzliche Wasm-Bool-ABI-Prüfungen bestanden. Klassen, Effekte, Schleifen, Strings und native Blöcke bleiben offen. WebAssembly tatsächlich in Node ausgeführt, nicht im Browser. Details: [Rust/Wasm-Abnahme](rust-wasm.de-DE.md).
