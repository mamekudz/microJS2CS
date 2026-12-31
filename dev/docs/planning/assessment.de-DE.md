**Aktueller Stand in 0.6.0:** Methoden, Klassen, Collections und Wasm-Handle-ABI sind implementiert und nativ geprüft. [Verbindlicher aktueller Umfang und Abnahme](rust-compatibility.de-DE.md). Die folgenden datierten Abschnitte beschreiben frühere Implementierungs- bzw. Planungsstände; deren Einschränkung auf Skalare gilt nicht mehr für den lokalen Stand.

# Bestandsaufnahme und Bericht: µJS2XXL als Multi-Target-Compiler

Stand: 21.12.2026. Untersucht wurde der lokale Arbeitsstand einschließlich der laufenden C++-Erweiterung. Bestehende Benutzeränderungen wurden erhalten. Paketversion und veröffentlichte Schnittstelle sind von diesem Entwicklungsstand zu unterscheiden: `package.json` nennt weiterhin 0.1.0; die neuen APIs sind unveröffentlicht. Weder Commit, Push, npm-Veröffentlichung noch Umbenennung gehören zu diesem Arbeitsschritt.

## Ergebnis

µJS2XXL besitzt einen nutzbaren, begrenzten C#-Methodenkonverter und inzwischen einen erweiterten quelltextbasierten Entwicklungszweig für C# und Standard-C++20. Eine erste gemeinsame geprüfte IR für reine Number64-/Boolean-Methoden ist implementiert; vollständige Semantikanalyse, allgemeine Typinferenz und Ownership-Analyse fehlen weiterhin. Der Stand ist daher **kein universeller JavaScript-to-Native-Compiler**. Rust und WebAssembly sind geplant. Details: [IR-Schritt 1](ir.de-DE.md).

Die vorgeschlagene Trennung in Frontend, geprüfte IR, Zielsprachen-Backend und Runtime ist sinnvoll. Sie sollte schrittweise hinter den bestehenden APIs entstehen. Neue Zielsprachen durch weitere Bedingungen in der heutigen Ausgabe zu ergänzen, würde die vorhandenen Semantik- und Wartungsprobleme verstärken.

## Komponentenprüfung

| Bereich / Dateien | Tatsächlicher Stand | Sprachbindung und Lücke |
| --- | --- | --- |
| `src/index.mjs` | Bestehendes `ConvertMethod(name, fn)` mit Signatur-, Metadaten- und zeilenbasierten Regeln; englischer Diagnosefallback | Direkt C#; bewusst begrenzter Sprachumfang. Parallel zum neuen Weg weiter erhalten |
| `src/source.mjs` | Acorn-AST, inerte Funktionsquellen, Zielblockauswahl, Typkommentare und Metadaten, Ausdrücke und Kontrollfluss | Reine skalare Methoden laufen über `src/ir/pure.mjs` und `src/backends/pure.mjs`; übrige Methoden behalten den bisherigen gemischten Pfad |
| Semantikanalyse | Einzelprüfungen, Kontexttypen, Methoden-/Feldinformationen, explizite Fehler für mehrere unbekannte Konstrukte | Kein vollständiger Binder, keine Kontrollfluss-/Definite-Assignment-Analyse, kein allgemeines Alias-/Effektmodell; manche ungültigen Fälle fallen erst beim nativen Kompilieren auf |
| Typinferenz | Annotierte Parameter, lokale Variablen und Felder; begrenzte Abfragen für Array-/Collectionzugriffe | Keine allgemeine, constraintsbasierte Inferenz. Typen überwiegend Strings mit C#-Schreibweisen |
| `src/class.mjs` | Liest µVary-Artefakt, ergänzt ursprüngliche Methoden aus Plan/Bibliotheken, erzeugt Felder, Delegates, Konstruktor und Methoden | Kennt µVary und beide Zielsprachen unmittelbar; C# `partial class`, C++ Klasse/Header und `std::function`-Wrapper |
| Vererbung | µVary entscheidet Zusammensetzung, Reihenfolge, qualifizierte Methoden, virtuelle Basismodelle und Dispatch | Modell-Mehrfachvererbung wird nicht als C#-Mehrfachklassenvererbung ausgegeben. Allgemeine veränderliche JS-Prototypketten sind damit nicht gelöst |
| `src/cpp-types.mjs` | C++20-Abbildung ausgewählter logischer Typen, UTF-16-Strings, STL-Collections und expliziter Referenz-/Werttypen | Zielgebundene Stringabbildung; keine bewiesene Lebensdauer oder Aliasing-Erhaltung |
| `src/runtime/` | Kleine eigene C#-/C++-Hilfsbibliotheken, insbesondere JS-Rundung und ToInt32 | Keine vollständige JS-Runtime; keine GC-, Promise-, Exception- oder dynamische Objekt-Runtime |
| Zielvarianten | Ursprüngliche native Abschnitte bleiben separat; `targetMethods` kann geprüfte Ersatzquellen liefern | Die Existenz irgendeines CPP-Blocks beweist noch keine vollständige Abdeckung aller UCS-Blöcke. Blockweise Zuordnung und Effekte fehlen |
| Module / Closures | Einzelne Funktionen und generierte Klassen; gebundene Modellcallbacks | Kein allgemeiner ESM-Linker, keine Live-Binding-/TDZ-/Modulzyklusanalyse; keine allgemeinen Closure-Umgebungen |
| Tests | Node-Tests, erzeugte C#-Beispiele, paketbezogener Smoke-Test; neue gemeinsame Klassenprüfung und optionale Originalprüfung | Kein vollständiger gemeinsamer Conformance-Runner. Noch keine flächendeckenden Negativ-, Fuzz-, Sanitizer- oder Cross-OS-Tests für den neuen Weg |
| Build / Auslieferung | npm-Skripte, Gulp-Demo, README-Generator, Word/PDF-Export über LibreOffice, NAS-/Git-Tasks | `prepublishOnly` führt nur Node-Tests aus. Native Abnahmen sind noch kein verbindliches Release-Gate. Keine CI-Workflowdatei im untersuchten Checkout vorhanden |
| Dokumentation | Zweisprachige README; deutsche Word-Pflegequelle und übersetzte Handbücher; lokales Projektgedächtnis | Handbücher dokumentieren den bisherigen Paketumfang. Entwicklungsstatus und neue Architektur werden separat dokumentiert |

## Nachgewiesene Prüfungen

- 20 Node-Tests bestanden: bestehende Methodenkonvertierung plus erste Tests für den neuen Quelltexteingang.
- Die bisherigen ausführbaren C#-Beispiele bestehen weiterhin, einschließlich numerischer Präzision und Überlaufbeispiel.
- `dev/verify-vary.mjs` erzeugt dieselbe unabhängige Modellfamilie für C# und C++20. Beide Programme wurden kompiliert und ausgeführt: Diamantvererbung, virtuelle Basismodelle, qualifizierte Methoden, gebundene Callbacks mit Standardparametern, Morph-Dispatch und getrennte Instanzzustände bestehen.
- C++ wurde lokal mit MSVC 14.44 und `/std:c++20` geprüft; C# mit .NET SDK 10.0.405. Das ist keine Abnahme für GCC, Clang, Linux, ARM64 oder WebAssembly.
- 18 aus JavaScript berechnete Referenzwerte für Rundung und ToInt32 bestehen in beiden nativen Prüfprogrammen, einschließlich NaN, Infinity, negativer Null und großer Integergrenzen. Das ist eine begrenzte numerische Regression, keine vollständige Math-Abnahme.
- 17 originale Modellvarianten ergeben 425 Methoden, die gegen vorhandene historische Spiel-Runtime-Assemblies kompilieren: 0 Fehler, 104 Warnungen aus u. a. ungenutzten Variablen, unerreichbarem Code und veralteten Engine-APIs. Diese Prüfung verwendet eine abgeleitete Testklasse und vorhandene Runtime-Mitglieder. Sie belegt **nicht** die komplette neu erzeugte Klasse oder eine laufende Spielintegration.
- Eine gesonderte lokale Erzeugungsprüfung konnte 1.318 Originalmethoden ohne Konverterabbruch ausgeben. Das ist ausdrücklich keine Kompilierungs- oder Semantikabnahme dieser Gesamtmenge.
- Das lokale npm-Archiv wurde in einen separaten Verbraucher installiert: bestehende und neue Exporte sowie beide Runtime-Dateien sind vorhanden. Die aus dem installierten bisherigen API erzeugte C#-Methode kompiliert mit 0 Fehlern/0 Warnungen. Das Archiv ist ein Entwicklungsprüfartefakt, keine neue Veröffentlichung.

## Kritische Risiken vor einer neuen Veröffentlichung

1. **Auswertungsreihenfolge:** C++-Funktionsargumente und Teiloperationen haben nicht allgemein die JS-Reihenfolge. Direkte Textausgabe kann bei Seiteneffekten abweichen. Vor Freigabe müssen betroffene Ausdrücke in explizit sequenzierte temporäre Werte abgesenkt oder abgelehnt werden.
2. **Identität und Lebensdauer:** C++-Wertkopien von Collections und nicht besitzende Objektzeiger bilden JS-Aliasing/GC nicht allgemein ab. An `this` gebundene Callbacks dürfen ihren Besitzer nicht überleben. Das Verbot von Kopieren/Verschieben generierter Klassen schützt nur einen Teilfall.
3. **Typ- und Operatorsemantik:** Annotationen wie `int` sind keine automatische Erlaubnis, JS-Number-Arithmetik in überlaufende native Integerarithmetik umzuwandeln. Coercion, Truthiness, `undefined` gegenüber `null`, `===`, Stringverkettung und Exceptions benötigen explizite Verträge.
4. **Zielblöcke:** C#-Text ist kein JavaScript-AST. Fehlende CPP-Entsprechungen dürfen weder entfallen noch aus einer unvollständigen Variante geraten werden. Bibliotheksimplementierungen brauchen dieselben Conformance-Fälle wie Compilerregeln.
5. **Kontext:** Ein WJS-Artefakt kann target-spezifische Felder bereits verworfen haben. Die aktuelle Diagnose `TARGET_FIELD_ARTIFACT_REQUIRED` ist eine echte Integrationsgrenze; langfristig ist ein zielneutraler µVary-Vertrag erforderlich.
6. **Diagnosen:** Neue Diagnosecodes existieren, aber konsistente Quellpositionen, Ursachenkette, i18x-Kontexte und vollständige Ablehnung semantisch unsicherer Eingaben fehlen noch.
7. **Veröffentlichung:** Der Rechteinhaber hat inzwischen ausdrücklich MIT gewählt; LICENSE und Paketmetadaten sind ergänzt. Die neue Numerik-Abnahme umfasst auch GCC/UBSan; Umfang und Grenzen stehen in [Numerik-Abnahme](numeric-semantics.de-DE.md).

## Empfohlene Reihenfolge

Zuerst den tatsächlich zugesagten JS-Teilumfang und Negativdiagnosen festlegen; danach die jetzigen C#-/C++-Prüffälle in einen gemeinsamen Referenzrunner überführen. Anschließend Binder, strukturierte Typen und Effektinformationen hinter einer internen IR-Grenze extrahieren. C++-Ownership und Auswertungsreihenfolge sind Freigabekriterien, keine spätere Optimierung. Rust beginnt erst mit einem kleinen bewiesenen Teilumfang, ohne `unsafe` und ohne pauschales `Rc<RefCell<_>>`.

Ein mögliches Profil ist die Kombination aus unverändert ausführbarer JS-Quelle, µVary-Komposition, dokumentierten nativen Ausgaben, mitgelieferten Kompatibilitätsbibliotheken und reproduzierbaren Spielzuständen. Die Recherche belegt keine weltweite Einzigartigkeit. [Wettbewerbsanalyse](competition.de-DE.md), [Architektur](architecture.de-DE.md), [Roadmap](../../ROADMAP.md).
