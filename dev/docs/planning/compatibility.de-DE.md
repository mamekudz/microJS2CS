**Aktueller Stand in 0.6.0:** Methoden, Klassen, Collections und Wasm-Handle-ABI sind implementiert und nativ geprüft. [Verbindlicher aktueller Umfang und Abnahme](rust-compatibility.de-DE.md). Die folgenden datierten Abschnitte beschreiben frühere Implementierungs- bzw. Planungsstände; deren Einschränkung auf Skalare gilt nicht mehr für den lokalen Stand.

# Kompatibilitätsmatrix und Entwicklungs-APIs

**Aktualisierung 24.12.2026, Paketstand 0.5.0:** Arrays, Listen und Dictionaries verwenden nun durchgängig geteilte C++-Handles; 52/52 native Identitäts-/Lebensdauerproben bestehen in JS/C#/MSVC/GCC. Das ändert die erzeugten C++-Typen/ABI, nicht die Text-API oder C#-Typen. [Verbindlicher aktueller Collectionvertrag und Migration](collection-references.de-DE.md). Die folgende Matrix beschreibt den historischen 0.2.0-Stand; deren allgemeine offenen Ownership-/Callback-Fragen sind damit nicht vollständig erledigt.

Stand: 21.12.2026. **Dokumentierter Teilumfang von Release 0.2.0.** „Geprüft“ bezeichnet die genannten Fälle, nicht die gesamte jeweilige Sprachkategorie.

| Merkmal | Bisheriges `ConvertMethod` | Neuer C#-Weg | C++20 | Rust / Wasm |
| --- | --- | --- | --- | --- |
| Einzelne annotierte gewöhnliche Funktion | Begrenzter Umfang geprüft | AST-basiert, in Entwicklung | AST-basiert, in Entwicklung | Geplant |
| Parameter-/Rückgabe-/Lokaltags | Geprüfte einfache Typen/Arrays | Kontexttypen, Defaults, Generics teilweise | Explizite Typabbildung; unbekannte Engine-Typen benötigen Vertrag | Geplant |
| Klassen aus µVary | Nicht vorhanden | Gemeinsamer Modelltest kompiliert/ausgeführt | Derselbe Modelltest kompiliert/ausgeführt | Geplant |
| Virtuelle Modelle / Mehrfachvererbung | Nicht vorhanden | Komposition durch µVary, kein neuer MRO | Dasselbe; keine native Mehrfachklassenhierarchie | Geplant |
| Gebundene Methoden / Default-Callbacks | Nicht vorhanden | Delegates, ausgewählter Test bestanden | Callback-Wrapper, ausgewählter Test bestanden; Lifetime nicht allgemein gelöst | Geplant |
| Typische Kontrollstrukturen | Stark begrenzt | If/Schleifen/Switch vorhanden, keine vollständige Sprachabnahme | Entsprechende Ausgabe vorhanden; Sequenzierung noch Freigabeblocker | Geplant |
| Arrays / Collections | Einzelne dokumentierte Regeln | Ausgewählte Typ-/Markerregeln; Alias-/Fehlerverhalten noch lückenhaft | STL-Abbildung nicht allgemein JS-identisch | Geplant |
| UTF-16 / negative Null / ToInt32 | Nur Teilfälle | Kleine Runtime vorhanden | UTF-16-Repräsentation und kleine Runtime vorhanden | Geplant |
| Native Zielblöcke | CS/UCS begrenzt | Originalblockauswahl, native Zeilen separat | CPP-Blöcke und `targetMethods`; fehlende Varianten diagnostiziert | Geplant |
| Geprüfte skalare IR | Nicht im bisherigen Release | Number64 / Boolean | Number64 / Boolean | Reine Methoden, siehe [IR-Schritt 1](ir.de-DE.md); allgemeine Typinferenz bleibt geplant |
| Beliebige Closures / Modulgraph | Nein | Nein | Nein | Konzept |
| Dynamische Prototypen, Proxy, eval | Nicht unterstützt | Nicht zugesagt; vollständige Negativdiagnostik offen | Nicht zugesagt | Nicht im ersten Profil |
| Async/Await, Promises, Generatoren | Nein | Nicht unterstützt | Nicht unterstützt | Spätere Phase |
| GC / zyklischer JS-Heap | Nein | Keine allgemeine JS-Objektruntime | Keine allgemeine GC-/Ownership-Lösung | Konzept |
| Vollständige Spielintegration | Nein | Originalmethoden kompiliert, kein vollständiger Spieltest | Kein vollständiger Spieltest | Geplant |

## Entwicklungs-API ohne Dateiumweg

Die folgenden APIs sind in 0.2.0 zusätzlich vorhanden. `ConvertMethod(name, fn)` bleibt unverändert. Es wird keine Veröffentlichung dieser Erweiterung als 0.1.0 behauptet.

```javascript
import { ConvertMethodSource } from "gulp-mu-js2xxl";

const source = "function(/*#double*/_value)/*#double*/{return Math.round(_value);}";
const csharp = ConvertMethodSource("Round", source);
const cpp = ConvertMethodSource("Round", source, { target: "cpp" });
```

Beide Ausgaben referenzieren die mitgelieferte Kompatibilitätsruntime (`MuJs.Runtime.Round` bzw. `mu_js::round`). Sie ersetzen JS-Rundung nicht durch die unterschiedliche Standardrundung des Hosts. Zum Bauen stellt das Paket `CsRuntimeSource` und `CppRuntimeHeader` als Datei-URLs bereit. Der Anwender kopiert die passende Datei in sein erzeugtes Projekt bzw. nimmt sie in den Include-/Compile-Pfad auf. Die Quellen werden nicht ausgeführt, um sie zu übersetzen.

`ConvertClass(artifact, options)` konsumiert das Ergebnis der µVary-Klassenerzeugung. `options.libraries` erhält die ursprünglichen Bibliotheksdefinitionen, damit UCS-Abschnitte nicht aus der bereits ausgewählten WJS-Fassung verloren gehen. `types` ergänzt belegte Runtime-Typen; `target: "cpp"` wählt C++20. `cppTypes`, `referenceTypes`, `valueTypes` und `staticTypes` sind explizite Abbildungen, keine Ownership-Beweise.

`targetMethods` ersetzt eine qualifizierte Methode durch eine geprüfte annotierte Zielimplementierung. Unbekannte Namen sind Fehler. Allgemeine Varianten sollen als versionierte Bibliothek mit gemeinsamen Tests geliefert werden; ein Engineadapter ergänzt ausschließlich echte Hostabhängigkeiten. Die geplante blockweise und effektgeprüfte Registrierung ist noch nicht umgesetzt.

## Reproduzierbare Entwicklungstests

```sh
npm test
npm run verify:examples
dotnet run --project build/verification
npm run verify:vary
dotnet run --project build/vary-cs
```

In einer eingerichteten MSVC-Developer-Shell:

```bat
cl /std:c++20 /EHsc /fp:strict /Fe:build\vary-cpp\verify.exe /Fo:build\vary-cpp\verify.obj build\vary-cpp\main.cpp
build\vary-cpp\verify.exe
```

Andere C++-Compiler benötigen eigene Abnahme. `verify:originals` ist optional und erwartet `OXYD_ROOT` sowie `OXYD_MANAGED` für lokale Originalquellen/Assemblies. Es erzeugt einen Kompilierungstest, keinen ausführbaren Ersatz der Engine. Historische Spielquellen und Runtime-Binaries werden nicht mitgeliefert.


## Variantenauswahl: ALL-Korrektur vom 21.12.2026

SelectSource und damit ConvertMethodSource verwenden für ONLY_ALL_OF alle in der Direktive genannten Tags als Anforderungen. Zusätzliche Auswahltags sind zulässig. NEVER_ALL_OF ist die Negation; ONLY_ANY_OF und NEVER_ANY_OF bleiben unverändert. Zeilen- und Blockkommentarform wählen identisch aus; native Bereiche bleiben im raw-Artefakt, gemeinsame CS/JS-Bereiche bleiben JavaScript.

| Direktive | Auswahl | ONLY_ALL_OF aktiv |
|---|---|---|
| CS,3D | CS | nein |
| CS,3D | 3D | nein |
| CS,3D | CS,3D | ja |
| CS,3D | CS,3D,DEBUG | ja |
| CS,3D | JS,2D | nein |
| CS | CS,3D | ja |
| CS,3D | leer | nein |

Die vorherige Prüfung Auswahl ⊆ Direktiventags wurde bewusst ersetzt. Bestehende Verbraucher müssen ihre Auswahl prüfen; wer nur irgendein passendes Tag verlangt, verwendet ANY. Syntax, API-Signatur und Rückgabeform bleiben bestehen. Diese Aussage betrifft gültige benannte Tags; eine leere Direktivenliste erhält hier keine neue Syntaxdefinition.


## Typbewahrende BuildFilter-Übergabe (21.12.2026, lokal implementiert)

BuildFilter bietet additiv `outputProfile: "annotated-v1"` im remove-Modus. Dieser Text behält Inline-Typmarker, Metadatenkommentare und originale Sprachblöcke; BUILD-Auswahl bleibt aktiv. Kein unityvariants an diesen Filteraufruf übergeben: Sprachwahl erfolgt anschließend in µVary bzw. ConvertMethodSource über dessen variants-Kontext. Dadurch entsteht kein ####C####-Zwischentext. Die bestehende Standardausgabe bleibt unverändert und ist weiterhin kein annotierter Compilereingang.

Pipeline: BuildFilter annotated-v1 → µVary AnalyzeMethod/GenerateClass → vollständiges ClassArtifact → ConvertClass. Alternativ annotierten Methodentext direkt an ConvertMethodSource übergeben. Source und Modellplan zusammen erhalten; Cleanup erst nach Codegenerierung. Integrationstest: `node dev/verify-filter-handoff.mjs PFAD_ZUM_PROJEKTSTAMM`; lädt explizit lokale BuildFilter-/µVary-Quellen. Prüft String/Stream, Parameter-, Rückgabe- und lokale Typen, BUILD-Ausschluss, ClassArtifact und native Sprachwahl. Native Laufzeitabnahme siehe nachfolgenden Abschnitt; strukturierte Segmente und ursprüngliche Quellpositionen bleiben offen.


## Native annotated-v1-Abnahme · 21.12.2026

Lokal bestanden: `npm run verify:filter-native` erzeugt, kompiliert und startet C# sowie C++20 und vergleicht beide Ausgaben mit tatsächlich ausgeführtem JavaScript. Optional: `npm run verify:filter-native -- PFAD_ZUM_PROJEKTSTAMM`. Benötigt lokale Geschwisterprojekte gulp-mu-build-filter und microVary, .NET SDK 10 und Windows x64 mit MSVC Build Tools/vswhere. Fehlende Compiler führen zum Fehler, nicht zu einem übersprungenen Erfolg.

Geprüfter Pfad: ursprünglicher annotierter Methodentext → öffentlicher BuildFilter-String-/Gulp-Transform → µVary GenerateClass/ClassArtifact → ConvertClass → native Klasse. Parameter int, Rückgabe und lokale Variable double bleiben erhalten; ein ausgeschlossener BUILD-Block enthält absichtlich einen nicht auflösbaren Aufruf. Separat werden native C#-/C++-Blöcke über ConvertMethodSource gewählt und ausgeführt; die jeweilige fremde Syntax darf nicht in der Ausgabe erscheinen.

14 Binär64-Beobachtungen je Ziel stimmen bitgenau mit JavaScript überein: vier Methodenresultate für 0, 1, -3 und 2147483647; vier aufeinanderfolgende Mutationen; Zustand beider unabhängigen Instanzen; vier Ergebnisse der expliziten Native-Varianten. Die native Variante dieses Fixtures hat ausdrücklich denselben Verhaltensvertrag wie JS. Dies behauptet keine allgemeine Gleichheit beliebiger Native-Blöcke.

Umgebung: Node 22.19.0, .NET SDK 10.0.405, MSVC 19.38.33145, Windows x64; C# Release, C++ `/std:c++20 /EHsc /fp:strict`. Zwei Läufe bestanden. Historischer Erstlauf: C# meldete eine CS0162-Warnung; durch die nachfolgend dokumentierte Fallback-Korrektur behoben. Keine Kompilierungsfehler. Compiler-Bestandssuite zusätzlich 82/82 bestanden.

Artefakte unter build/filter-handoff-native: annotated.json, reference.json, generierte Quellen, Buildlogs, cs-results.txt/cpp-results.txt und acceptance.json mit Umgebung und Status. Der Runner setzt den Status vor jedem Versuch auf running und schreibt passed erst nach beiden erfolgreichen Ausführungen und dem vollständigen Vergleich.

Grenzen: keine Unity-/Unreal-/Wasm-/Rust-Abnahme, keine Clang-/GCC-/ARM-Prüfung, keine allgemeine Alias-/Exception-/Float-Randfall-Conformance. Der Zustandsfall prüft zwei getrennte Instanzen, keine geteilte Objektidentität. Strukturierte Segmente/Source Maps bleiben offen. Bestehende parallele IR-Arbeiten und Produkt-APIs unverändert; kein Commit, Push oder Release.


## Native Returns und gemeinsamer Fallback (21.12.2026)

ConvertMethodSource entfernt jetzt einen abschließenden gemeinsamen Return nur, wenn der unmittelbar vorangehende ausgewählte Native-Block aus genau einem eindeutig unbedingten Return besteht. Die Erkennung ist bewusst eng: einfache Ausdrücke ohne Strings, Kommentare, Präprozessor oder zusammengesetzte Anweisungen. Unbekannte Formen bleiben unverändert. Kein allgemeiner C#-/C++-Kontrollflussparser und keine allgemeine Dead-Code-Elimination.

Die ursprüngliche JavaScript-Quelle und SelectSource bleiben unverändert. Insbesondere bleiben Fallbacks hinter bedingten nativen Returns, Schleifen, effektbehafteten Aufrufen und außerhalb eines bedingten Elternblocks erhalten. Deklarationen oder andere nachfolgende Anweisungen werden durch diese Korrektur nicht entfernt.

Abnahme: 14 neue Regressionstests (vorher zwei fehlgeschlagen), insgesamt 96/96 bestanden. npm run verify:filter-native erweitert um bedingte Native-Returns mit positivem und negativem Zweig: 18 Binär64-Beobachtungen je C#-/C++-Ziel stimmen mit tatsächlich ausgeführtem JavaScript überein. C# Release mit -warnaserror:CS0162: 0 Fehler/0 Warnungen. MSVC /std:c++20 /EHsc /fp:strict /W4 /we4702: kein unerreichbarer Code; im damaligen Lauf zwei C4100-Warnungen für ungenutzte generierte Parameter (durch die nachfolgend dokumentierte Korrektur behoben). Umgebung unverändert: .NET 10.0.405, MSVC 19.38.33145, Node 22.19.0, Windows x64.

Der neue bedingte JavaScript-Referenzfall wurde zunächst versehentlich als Funktionsfabrik statt als ausgeführte Funktion verglichen; der Vergleich schlug korrekt fehl. Nach Korrektur des Testaufrufs bestanden beide Ziele. Keine Produktänderung zur Anpassung an falsche Erwartungswerte.


## Unbenutzte generierte C++-Parameter (21.12.2026)

Die C4100-Warnungen für _landscape und _conf sind lokal behoben. C++-Konstruktoren, der bestehende Methodenpfad und der reine IR-Emitter verwenden einen gemeinsamen internen Helfer: Wenn der Parametername im ausgegebenen Rumpf nicht als Bezeichnertoken vorkommt, erhält seine Deklaration [[maybe_unused]]. Das standardisierte Attribut verändert weder Typ/ABI noch Namen, Reihenfolge, Defaultargumente oder Argumentauswertung. C# bleibt unverändert. Es werden keine Dummy-Aufrufe oder Casts zur Nutzung des Parameters in den Methodenrumpf eingefügt und keine Warnungen global abgeschaltet.

Die Prüfung ist konservativ, keine vollständige Liveness-Analyse. Namensvorkommen in nativen Fragmenten sowie auch in Kommentaren/Strings verhindern die Kennzeichnung; dadurch können in anderen Programmen noch Warnungen verbleiben. Das Attribut selbst wäre auch bei einem benutzten Parameter semantisch unschädlich.

Regression: vier neue Tests, vor Korrektur drei Fehler, anschließend 100/100 Projekttests bestanden. Geprüft sind Konstruktor/Lifecycle, Parameterreihenfolge und Defaults, nur nativ benutzte Parameter sowie der reine IR-Pfad. Erweiterte native Abnahme: 21 Binär64-Beobachtungen je Ziel stimmen mit JavaScript überein, einschließlich Aufrufen mit ausgelassenen und expliziten Defaultargumenten sowie einem unbenutzten IR-Parameter.

C# Release: 0 Fehler/0 Warnungen, CS0162 weiterhin als Fehler. MSVC C++20: /EHsc /fp:strict /W4 /WX /we4702, 0 Fehler/0 Warnungen. Toolchains: .NET 10.0.405, MSVC 19.38.33145, Node 22.19.0, Windows x64. Wiederholung: npm test und npm run verify:filter-native. Logs/Referenzwerte unter build/filter-handoff-native. Andere Compiler/Engines bleiben ungeprüft. Keine öffentliche API-, Paketversions- oder Exportänderung; kein Commit oder Push.
