## Compiler-Ausbau in Entwicklung

Im Entwicklungszyklus 1.1.0 unterstützen Python, Kotlin und Go unäre Callbacks für
Zahlen, Strings und Wahrheitswerte, nichtnumerische Map-Werte sowie geordnete
Modulinitialisierung für const und let.

Die direkte PHP-Ausgabe für annotiertes JavaScript und geprüftes TypeScript
unterstützt skalare Funktionen, Schleifen, Closures und benannte Funktionsimporte.
Dichte Arrays, geordnete Map und Set mit lebenden Iteratoren sowie mehrstufige
Klassenhierarchien sind ergänzt.
Die PHP-CLI vergleicht Ergebnisse gegen JavaScript. Initialisierte Modulbindungen,
Konstruktorberechnungen, skalare Standardwerte, statische Felder, Methoden,
statische Blöcke und Accessors sind ergänzt. Erweiterte Klassen unterstützen Vererbung,
private Felder, Getter, Setter und Methoden als freie oder gebundene Callbacks.
Getrennte Modulbindungen, benannte Importe, Default-Importe und dynamische
Namespace-Zugriffe mit typisierten Schlüsseln sind ergänzt.
Bindung an andere Empfänger und Teilanwendung typisierter Callbacks sind ergänzt.
Spread-Argumente bei bind und relative Laufzeitpfade im mitgelieferten
Modulgraphen sind unterstützt. Asynchrone Funktionen liefern MuPromise.
Die lokale Warteschlange unterstützt Verkettung und Promise-Kombinatoren.
Timer, Stream-Bereitschaft, benannte Ereignisse, asynchrone Klassenmethoden
und Generatoren mit for await...of sind ergänzt. Eigene Symbol.asyncIterator-Fabriken,
Capture, Zielphase, Bubbling, Listener-Optionen und Ereignisgrenzen im
lokalen Shadow DOM sind ergänzt. Die PHP-CLI unterstützt explizite UTF-8-Standardeingabe,
Tasten und Zeigeraktionen vom Host, lokale Navigation mit Verlauf sowie
Validierung, Absenden und Zurücksetzen von Formularen. Der PHP-Host kann
HTTP(S) für einen Ursprung freigeben, Dateien per Multipart senden und
Zeigerziele anhand von Pixelrechtecken und Masken bestimmen. cURL Multi ermöglicht
parallele Anfragen neben Timern und Streams. GD zeichnet einfache CSS-Boxen
als PNG. Ein optionaler lokaler Chromium-Helfer liefert Flexbox, Grid und
Browsertextsatz. Eine fortlaufende Sitzung verarbeitet Shadow-Bäume, Slots,
explizit geladene Bilder, Stylesheets und Schriften sowie Bild-Callbacks.
Die synchrone PNG-Ausgabe hat keine garantierte Bildrate.

Version 1.0.0 ersetzte die frühere Gleichsetzung von Bindings
mit direkten Sprachausgaben. Ein geprüftes skalares TypeScript-Frontend und direkte
skalare Python-/Kotlin-/Go-Emitter sind begonnen und unterstützen begrenzte dichte
Zahlenarrays sowie Closures mit begrenzten veränderlichen numerischen Captures.
Vorbereitete JS-Klassen mit skalaren Feldern, numerischen Feldmutationen und begrenzten
Basisketten mit Überschreibungen werden ebenfalls direkt für Python, Kotlin und Go ausgegeben;
allgemeine Klassen bleiben offen. Ergänzt sind Kopien dichter Zahlenarrays,
numerische Closures mit bis zu drei Parametern, Arrayverkettung und begrenzte Modul-Aliase.
Geordnete numerische Map/Set mit SameValueZero, Mutation, Referenzidentität,
Momentaufnahmen und verzögertem get-Ersatz sind ergänzt; diese Zustände können
auch durch numerische Closures und benannte Modul-Aliase geteilt werden.
Ergänzt sind getrennt typisierte boolesche Schlüssel, lebende Schlüssel-/Wertiteratoren
mit geteiltem Cursor und konsumierenden Momentaufnahmen sowie parameterlose
boolesche Closures und passende Fabriken über Modulgrenzen.
Gemeinsame Sprach-IDs, der Build-Filter-Adapter und eine opt-in-kompatible
µVary-Tagregel sind ergänzt.
Die vollständige Zielmatrix, breitere Typ-/Sprach-IR,
Module, Klassen-/Collection-Parität und die achtsprachige Gesamtdokumentation sind
weiter verbindliche offene Abnahmearbeiten. [Aktueller Entwicklungsvertrag](docs/compiler/compiler-foundation.de-DE.md).
Die folgenden versionierten Einträge sind die historische Ausbaufolge.

## 0.18.0: Direkte Swift-RegExp

Begrenzte UTF-16-Engine und String-Fallbacks implementiert. [Vertrag](docs/compiler/swift-regexp-018.de-DE.md). Offen bleiben Unicode-RegExp, Lookarounds, Rückreferenzen, benannte Gruppen, replaceAll und vollständige Prototyp-/Species-Semantik. Keine Spieleänderung.

## 0.17.0: Direkte Swift-Klassen und Closures

Vorbereitete Instanzklassen und entkommende Closures mit gemeinsamen Bindungszellen implementiert. Array-Callbacks, this und Schleifenbindungen ergänzen die native Prüfung. [Vertrag](docs/compiler/swift-objects-017.de-DE.md). Vererbung, super, statische Mitglieder und Getter sind ergänzt. Setter, statische Blöcke, Instanzfelder, private/berechnete Mitglieder, Symbol-/Objektschlüssel sowie synchrone Symbol- und RegExp-Hooks sind enthalten. Weiter offen: RegExp-Engine und String-Fallbacks ohne Hook, zyklische Ownership mit GC, breitere Sprache und Apple-Abnahme. Kein Go-Emitter und keine Spieleänderung in diesem Schritt.

## 0.16.0: Direkte Swift-Ausgabe

Erster Swift-Emitter mit Swift-Laufzeit, explizitem skalarem Vertrag und nativem
JS-Vergleich, ergänzt um UTF-16 und azyklische Referenz-Collections. Keine neue
Vollkernzusage. Nächste Schritte: Klassen, Closures, Zyklusverwaltung und Apple-Abnahme. Direkte Go-Ausgabe bleibt offen.
[Umfang](docs/compiler/swift-direct-016.de-DE.md).

## 0.15.0: Korrekturen, Zielnachweise und Blocktransport

Drei Rust-/WASM-Regressionsgruppen korrigiert: bedingte Eigenschaften,
SyntaxError-Throw, dynamisches size und Array.unshift. Gemeinsamer Prüflauf und explizite
Nachweiszustände; Python/Swift/Go mit UTF16-Blocktransport. Typisierte direkte
FFI-Aufrufe, Apple-Abnahme und neue Emitter bleiben offen.
[Umfang und Abnahme](docs/compiler/core-foundation-015.de-DE.md).

## 0.14.0: Swift-/Go-Hostanbindungen

Native Rust-Kerne über eine C-ABI mit Swift- und Go-Fassaden. Swift bleibt
threadgebunden; Go verwendet pro Core einen gesperrten OS-Workerthread.
Explizite Handles, JSON/UTF16 und binär64; keine neuen Emitter. Abnahme über
verify:swift-go; Apple-Geräte und weitere Plattformen separat.
[Vertrag und Beispiele](docs/compiler/swift-go-014.de-DE.md).

## 0.13.0: Hostanbindungen und TypeScript-Deklarationen

Kotlin/JVM über generiertes Java und Python über einen nativen Rust-cdylib sind
implementiert; sieben öffentliche ESM-Einstiege besitzen TypeScript-Deklarationen.
Keine neuen Sprach-Emitter. Native Verbraucherprüfungen und Typauflösung sind
separate Gates. [Vertrag](docs/compiler/host-bindings-013.de-DE.md).
Android/Kotlin Native, weitere Betriebssysteme, Python-Binärdistribution und
TypeScript als Eingabe bleiben offen. Swift-/Go-Hostanbindungen folgen in 0.14.0; direkte Emitter bleiben offen.
Installation: `npm install --save-dev --save-exact gulp-mu-js2xxl@0.13.0`. Spiele unverändert.

## Release 0.12.0

Gemeinsamer Kernvertrag, C#/C++-Konsolidierung sowie Rust-/WASM-Datenformen,
Speicherstände und zyklische Zustände sind in 0.12.0 enthalten. Installation:
`npm install --save-dev --save-exact gulp-mu-js2xxl@0.12.0`.
[Umfang, Prüfungen und Integrationsgrenzen](docs/compiler/rust-extended-012.de-DE.md).
Die folgenden lokalen Zwischenstände dokumentieren den Entwicklungsverlauf.

## 0.12.0: Dynamische Daten- und Speicherstandformen lokal geprüft

Rust/WASM ergänzt den Opt-in rustDynamicValues, String-/Sparse-Arrayformen,
JSON mit rückkehrender WASM-Hostfehlergrenze, begrenzte RegExp-Literale,
geprüfte i128-BigInt-Arithmetik und WeakMap-Ephemeronen. Elf Rust/WASM-Gates
und gemeinsame Zielregressionen bestehen lokal. Transitive Simulationsklassen
werden in privaten, lesenden Proben kompiliert; Initialisierung und
Speicherstand-Rundläufe werden gegen JavaScript geprüft. Vollständige Spiel-,
Replay-, Browser- und Speicherbudgetabnahmen bleiben Integrationsaufgaben.
[APIs und Grenzen](docs/compiler/rust-extended-012.de-DE.md). Keine Veröffentlichung.

## 0.12.0: Kontrollfluss und weitere Rust-/WASM-Verträge

C#/C++: switch/for-in, Inline-Casts, native Blöcke und bekannte Klassenfelder lokal geprüft. Rust/WASM: geordnete Map/Set, Deskriptoren, vorbereitete Basisklassen/Getter und optionale besitzende Closures ergänzt. Vollständige Spielkerne bleiben offen; konkrete Grenzen im [Erweiterungsvertrag](docs/compiler/rust-extended-012.de-DE.md). Keine Veröffentlichung.

## C#/C++-Konsolidierung unter 0.12.0 (lokal)

Der optionale Referenzwertpfad besteht den gemeinsamen Kernkorpus sowie native
Numerik-/RNG- und Lebensdauerprüfungen. Standard-ABI unverändert. Restumfang und
Abnahmegrenzen: [Kernvertrag](docs/compiler/multi-target-core.de-DE.md).
Keine Veröffentlichung; weitere Sprachanbindungen bleiben nachfolgende Arbeit.

## 0.12.0: Gemeinsamer Kernvertrag – erster Schritt lokal umgesetzt

Java/JVM an den begrenzten Rust-/WASM-Kern aus 0.11.0 angeglichen; gemeinsame Syntaxprüfungen, Testfälle und TARGETS.json ergänzt. Noch unveröffentlicht. Beschlossene Folge: C#/C++ konsolidieren, Kotlin-/Python-Anbindungen und Typdeklarationen, anschließend Swift und bei konkretem Serververbraucher Go. [Stand und Abnahme](docs/compiler/multi-target-core.de-DE.md).

## 0.11.0: Weitere Kernsprache und HTTP-Inhaltskodierung implementiert

Rust/WASM: Destrukturierung, begrenzte lokale synchrone Funktionen, map, includes und Spread-push ergänzt und nativ geprüft. Loadergrenzen berücksichtigen Content-Encoding. Vollspiel-/Browserabnahme bleibt beim Verbraucher. [Vertrag](docs/compiler/rust-core-011.de-DE.md).

## 0.10.0: Java/JVM implementiert

Eigener AST-Emitter, JavaRuntimeSource und geprüfte Referenzwert-Laufzeit für den annotierten Methoden-/Klassen-/Collection-Umfang einschließlich der Rust/WASM-Sprachergänzungen aus 0.9.0. Native javac/JVM-Abnahme mit Referenzfällen und sechs Millionen RNG-Ausgaben. Android, Engineadapter, Gesamtspiel- und Performanceabnahme bleiben offen. [Vertrag](docs/compiler/java-jvm.de-DE.md). Die nachstehenden früheren Planungsstände sind historisch.

## 29.12.2026: Umbenennung in µJS2XXL

Version 0.7.0 migriert das Paket nach gulp-mu-js2xxl und das Projekt nach microJS2XXL. Bestehende C#-, C++20- und Rust/Wasm-Konvertierung bleibt unverändert. Weitere Zielsprachen sind nicht Teil dieser Migration. µLib-Unterstützung und ihre Grenzen stehen ausdrücklich in README und Handbuch. Offene Engine-/Browser-/Apple-/Unity- und Performanceabnahmen bleiben offen.

# µJS2XXL – Roadmap zum Multi-Target-Compiler

## Ergänzung 26.12.2026: Rust/Wasm mit Klassen und Collections

Lokal nach 0.5.3 implementiert: gemeinsamer annotierter Methoden-/Klassenumfang,
Referenzcollections, µVary-Komposition und gebundene Callbacks, Wasm-Handle-ABI,
UTF-16 und native Rust-Zielblöcke. Je sechs Millionen sfc32-Ausgaben in zwei
Zustandsformen, kompletter Numerikkorpus und Collection-/Klassengates bestanden.
Der skalare IR-Pfad bleibt erhalten; Klassen verwenden einen getrennten gebundenen
Kompatibilitätspfad. Nicht veröffentlicht. Offen bleiben allgemeine Ownership-
Optimierung/GC, vollständige ECMAScript-Semantik und Browser-/Engine-/Geräteabnahme.
[Verbindlicher aktueller Vertrag](docs/compiler/rust-compatibility.de-DE.md).
Die älteren Phasen unten sind historische Planung, keine Gegenbehauptung zum
hier dokumentierten Implementierungsstand.

## Ergänzung 24.12.2026: Collection-Identität in 0.5.0 korrigiert

Die [Collectionkorrektur](docs/compiler/collection-references.de-DE.md) behebt alle 22 ursprünglich reproduzierten Abweichungen durch geteilte, per Wert kopierte Handles für Arrays, Listen und Dictionaries. Parameter, lokale Aliase, Rückgaben, Unterarrays und Felder bewahren Identität/Lebensdauer. Das erweiterte Gate `npm run verify:collection-references` besteht mit 52/52 Fällen in JS/C#/MSVC/GCC, darunter Wachstum, Ersetzung und lokale Neubindung. Native C++-Typen/ABI ändern sich; Migration erforderlich. Paketstand 0.5.0. Offen bleiben Apple-/Unity-Abnahme, Performance im Spiel, allgemeine JS-Objekte, Queue/Stack-Identität, Engineobjekt-/Callback-Lifetime, Zyklen und weitere Sequenzierungsfragen.



Stand: 21.12.2026. Die Phasen sind eine Entwicklungsplanung, keine Zusage bereits verfügbarer Funktionen oder fester Veröffentlichungstermine. C# besteht in begrenztem Umfang, C++20 befindet sich in Entwicklung; Rust, WebAssembly und neue Engineadapter sind geplant. Paketnamen, bestehende Installationen und APIs bleiben erhalten.



## Einstieg



- [Bestandsaufnahme und Abschlussbericht](docs/compiler/assessment.de-DE.md)

- [Gemeinsame Architektur und IR](docs/compiler/architecture.de-DE.md)

- [Rust-Konzept](docs/compiler/rust.de-DE.md)

- [Wettbewerbsanalyse](docs/compiler/competition.de-DE.md)

- [Kompatibilitätsmatrix und Entwicklungs-APIs](docs/compiler/compatibility.de-DE.md)

- [Conformance, Numerik und Referenzintegration](docs/compiler/conformance.de-DE.md)

- [Architekturentscheidungen](docs/compiler/decisions.de-DE.md)



## Phasen, Abhängigkeiten und Abnahme



| Phase / Stand | Meilenstein und Abhängigkeiten | Hauptgefahr | Überprüfbare Abnahme |

| --- | --- | --- | --- |

| 1. C# stabilisieren – läuft | Dokumentierter Sprachumfang, vollständige Fehlerdiagnosen, Runtime-Verträge; bestehende API erhalten | Kompilierbarkeit wird mit Gleichwertigkeit verwechselt | Alte Tests bleiben grün; neue Klassen-/Originalfälle kompilieren; gemeinsame JS/C#-Beobachtungen inklusive Fehler-/Randfälle stimmen; freigegebene Matrix und lokaler Pakettest |

| 2. Gemeinsame Komponenten konsolidieren – erster skalarer IR-Schritt implementiert | Binder, Type-IDs, Effekte, Quellspannen und interne IR-Grenze; nach stabiler Baseline aus 1 | Großer Umbau bricht funktionierende Pfade | Zuerst pure Methoden, danach Klassenpfad durch IR; Alt-/Neupfad bestehen denselben Corpus; Frontend importiert keine Backend-Printer; gesondert freigegebene Implementierungsschritte |

| 3. C++-Backend fertigstellen – läuft | Standard-C++20, Sequenzierung, Identität/Lifetime, Runtime-Varianten und native Diagnosen; auf 1/2 | Unbestimmte Reihenfolge, Dangling-Callbacks, Wertkopien und Integer-UB | MSVC, Clang und GCC für zugesagte Plattformen geprüft; Sanitizer ohne relevante Befunde; alle verpflichtenden JS/C++-Conformance-Fälle bestanden; unbekannte Zielvarianten diagnostiziert |

| 4. Wasm über C++ – geplant | Gepinnte Toolchain, Browser-/WASI-ABI, Imports, Speicher und Runtime; auf 3 | Native API-Annahmen funktionieren im Browser nicht | Dasselbe headless Beispiel in Browser-Wasm und mindestens einer CLI-Wasm-Umgebung; Zustände/Effekte identisch; Buildbericht enthält Toolchain/Flags |

| 5. Gemeinsame Conformance-Suite – Konzept erstellt | Gemeinsames Recordformat, JS-Runner, native Runner, Negativfälle, Shrinker; erste Arbeit parallel ab 1 | Fehler werden normalisiert oder übersprungen | Mindestens 100 verpflichtende semantische Fälle und 1.000 reproduzierbare generative Fälle für freigegebene Targets; nicht verfügbare Runner explizit fehlend; erster abweichender Effekt/State sichtbar |

| 6. Bolo™ Cube als Referenz – geplant | Headless-Kern, Bodenfamilie, Adapter und Replayvertrag; auf 3–5 | Rendering-/Timingzustand bleibt versteckt im Spielkern | Mindestens drei feste Seeds, je 10.000 Ticks und identische Inputfolgen; Vergleich nach jedem Tick zwischen JS und freigegebenen nativen Targets; echte Unity-/Unreal-Prüfung gesondert |

| 7. Rust-PoC – geplant | Reine Funktionen und kleine Modellfamilie über geprüfte IR; auf 2/5 | Rust-Regeln verändern JS-Semantik | Cargo-Projekt baut/läuft; verpflichtende PoC-Fälle stimmen mit JS überein; kein `unsafe`, keine generelle Rc/RefCell-Abbildung, keine zusätzlichen Panics |

| 8. Rust-Typanalyse / Ownership – geplant | Escape-, Alias-, Mutabilitäts- und Lifetimebeweise; auf 7 | Optimierung verletzt Identität oder Callback-Lebensdauer | Alias-/Zyklus-/Reentranzfälle bestanden; optimierte Repräsentationen mit Vorher/Nachher-Allokationsmessung; nicht beweisbare Fälle haben Runtimevertrag oder Diagnose |

| 9. Rust-Toolchain-Integration – geplant | Crates, Features, Lockfiles, native Hosts, Diagnosezuordnung; auf 8 | Runtime-/ABI-Versionen driften | Reproduzierbarer Build aus sauberem Paketverbraucher; Versionen protokolliert; freigegebene OS-/Architekturmatrix vollständig getestet |

| 10. Wasm über Rust – geplant | Browser/WASI getrennt, Strings/Handles/Errors an ABI; auf 9 und Wasmvertrag aus 4 | Host-/Thread-/Dateiannahmen | Dieselben verpflichtenden Fälle in Rust native und Wasm; Browseradapter getestet; fehlende Hostfähigkeiten ergeben klare Diagnose |

| 11. Plattformbenchmarks – geplant | Gleiche Semantik, Hardware-/Compilerprofile, Warmup und Streuung; auf 5/6/9/10 | Unfaire Vergleiche oder abweichende Berechnung | Reproduzierbare Skripte und Rohdaten; getrennte Compile-/Start-/Laufzeit-/Speicherwerte; keine Performancebehauptung bei nicht bestandener Conformance |

| 12. AIGCF-Integration – geplant | Fähigkeitsbasierte Adapter, Replays, isolierte Simulation und Training/Evaluation; auf 5/6, native Targets nach Verfügbarkeit | Zeit-, Eingabe- oder Berechtigungsregeln werden umgangen | Derselbe Session-/Inputvertrag pro Target; Replayvergleich, Abbruch, neutrale Inputs und Einmalaktionen geprüft; Trainings- und Evaluationsdaten getrennt |

| 13. Veröffentlichung / Community – geplant | Lizenzentscheidung, Runtime-Auslieferung, Doku, CI und Release-Gates; nach jeweils zugesagtem Teilumfang | Unfertige Ziele werden als vollständig vermarktet | Gepacktes npm-Paket aus sauberem Verbraucher getestet; native Gates bestanden; veröffentlichte Supportmatrix und bekannte Grenzen; expliziter Veröffentlichungsauftrag |



Phase 5 steht in der Produktfolge nach der ersten Wasm-Stufe; ihre Infrastruktur beginnt ausdrücklich früh, damit Phasen 1–4 nicht ohne Vergleichsbasis entwickelt werden. Ebenso darf ein kleiner freigegebener C#/C++-Release vor dem vollständigen Rust-Ausbau erfolgen, sofern sein zugesagter Umfang die Gates erfüllt.



## Produktoption µJS2Native



Die mögliche Familie umfasst µJS2Core, µJS2XXL, µJS2CPP, µJS2Rust, Runtime-Bibliotheken, Conformance, Benchmarks und Referenzprojekte. Das beschreibt Verantwortlichkeiten; es erzwingt heute weder getrennte npm-Pakete noch neue Repositories. Eine tatsächliche Namens-/Strukturänderung benötigt einen eigenen ausdrücklichen Auftrag. „Write JavaScript. Build Native.“ bleibt ein vorgeschlagener Claim.



## Unmittelbar nächste Schritte



1. Bekannte Semantikrisiken aus der Bestandsaufnahme in ausführbare Gegenbeispiele und verpflichtende Diagnosen überführen.

2. Gemeinsamen JS/C#/C++-Beobachtungsrunner für die vorhandenen Modell- und Numerikfälle aufbauen.

3. Ersten internen IR-Schritt für reine Number64-/Boolean-Methoden umgesetzt; APIs erhalten, C#/C++20 gegen JS geprüft. Nächster Schritt: kontrollierte Erweiterung um Mutationen und explizite Sequenzierung, danach Klassenpfad. Siehe [IR-Schritt 1](docs/compiler/ir.de-DE.md).

4. C++-Variantenbibliothek mit blockweiser Zuordnung, Effekten und Lebensdauerverträgen ergänzen.

5. Erst danach weitere Sprachbreite oder Rust-Implementierung beginnen.



## Projektübergreifende Abnahmen · Planung vom 21.12.2026



| Stufe | Abhängigkeit | Abnahmekriterium für den Compiler |

|---|---|---|

| P0 · Eingabe und Varianten | µVary-Kompositionsplan, typbewahrende Übergabe aus dem Build | Originalpositionen, Typkommentare und explizite Zielblöcke sind bis zur Ausgabe nachvollziehbar. Unterschiedliche Selektorprofile werden diagnostiziert oder ausdrücklich ausgewählt. |

| P0 · Semantik | JavaScript-Referenz und ausführbare Zielrunner | Reproduzierbare Seeds prüfen Binär64, geordnete Seiteneffekte und Objektidentität. Ein ungeprüftes Ziel erhält einen eigenen Status. |

| P1 · Spielregel | Unabhängiger Replay-Adapter, gleiches Manifest und gleiche Eingaben | JS, .NET und C++20 erzeugen denselben kanonischen Zustandsverlauf eines Kernels. Ein absichtlich abweichender Lauf nennt den ersten betroffenen Tick. |

| P2 · Weitere Ziele | Geprüfte IR, Ownership-Profil, funktionsfähige Toolchain | Rust und Wasm bestehen denselben Kerneltest oder liefern für ein unzulässiges Konstrukt eine lokalisierbare Diagnose. |



## ALL-Selektor · Phase 1 / P0 lokal korrigiert (21.12.2026)

SelectSource prüft nun Direktiventags ⊆ Auswahl, entsprechend dem korrigierten BuildFilter. Zusätzliche ausgewählte Tags sind zulässig; eine leere Auswahl erfüllt keine nichtleere Direktive. NEVER_ALL_OF negiert dieselbe Prüfung. ANY-Regeln, native Kennzeichnung und Blockgrenzen bleiben erhalten.

Abnahme: 58 neue Regressionen für beide Kommentarformen, ONLY/NEVER, ANY/ALL, zusätzliche/fehlende Tags, leere Auswahl, native und gemeinsame Bereiche sowie ConvertMethodSource. Vorher 22 Fehler, nachher alle 78 Projekttests bestanden. Lokaler Verbraucherabgleich mit BuildFilter bestanden. Die vier projektübergreifenden Abnahmestufen bleiben bestehen; diese Korrektur allein belegt keine allgemeine Austauschbarkeit der Text-/Metadatenpipelines.

Migration: Die bisherige umgekehrte Mengenrichtung ist bewusst korrigiert. ONLY_ALL_OF:CS,3D mit Auswahl CS wird jetzt ausgeschlossen, mit CS,3D,DEBUG eingeschlossen. Für NEVER_ALL_OF kehren sich diese Ergebnisse um. Verbraucher mit bisher unvollständiger Auswahl müssen alle erforderlichen Tags setzen; alternativ ist ONLY_ANY_OF zu verwenden, wenn tatsächlich eine Schnittmenge gemeint ist. Keine neue Option oder Paketumbenennung; lokaler, unveröffentlichter Entwicklungsstand.


## P0 · Typbewahrende Textübergabe lokal implementiert (21.12.2026)

Additives BuildFilter-Profil annotated-v1 bewahrt Typmarker und Sprachdirektiven vor µVary/Compiler. Öffentliche String-/Stream-Ausgabe bleibt erhalten; Standardprofil unverändert. Direkter und µVary-ClassArtifact-Verbraucher geprüft. Der P0-Vertrag ist damit für annotierten Text verbessert, aber noch nicht vollständig: strukturierte Segmente, Provenienz und Source Maps benötigen weiterhin eine separate Umsetzung. Native Abnahme dieses Integrationspfads am 21.12.2026 bestanden: npm run verify:filter-native, je 14 bitgleiche Binär64-Beobachtungen für JS/C#/C++20 unter Windows x64. Andere Toolchains/Engines bleiben offen; Details in der Kompatibilitätsdokumentation.


21.12.2026 · Lokal behoben: abschließender gemeinsamer Return nach einem eindeutig unbedingten Native-Return. 96 Tests und native JS/C#/C++-Abnahme mit 18 Beobachtungen bestanden; CS0162/unerreichbarer Fallback beseitigt. Unbekannte native Kontrollflüsse bleiben konservativ unverändert. Kein Commit/Push/Release. Details in der Kompatibilitätsdokumentation.


21.12.2026 · C++-Parameterwarnungen im nativen Übergabefixture behoben: gezieltes [[maybe_unused]] ohne Signaturänderung, auch im IR-Emitter. 100/100 Regressionstests und 21 JS/C#/C++-Vergleiche bestanden. Native Builds ohne Warnungen; C++ /W4 /WX. Andere Toolchains und vollständige Liveness-Analyse bleiben außerhalb dieser Abnahme.

## Lokale Numerik-Abnahme nach 0.3.0

Zuweisungsklammern, Number-Arithmetik vor Bitkoerzierung, >>>, Restwert und exakte Math-Grenzfälle sind im lokalen 0.3.1-Stand korrigiert. C#, MSVC und GCC/UBSan wurden mit generiertem Code gegen JavaScript ausgeführt, einschließlich 3 × 1.000.000 sfc32-Ausgaben. Dies ist keine vollständige Spiel-/Engine-Abnahme. Clang ist in der verwendeten Ubuntu-Umgebung nicht installiert und wurde nicht geprüft. Details: [Numerik-Abnahme](docs/compiler/numeric-semantics.de-DE.md).

## Rust/WebAssembly 0.4.0

Skalare Number64/Boolean-Methoden sind über target rust/wasm implementiert. Je 1.619 native Rust-/Wasm-Beobachtungen stimmen mit JavaScript überein; vier zusätzliche Wasm-Bool-ABI-Prüfungen bestanden. Klassen, Effekte, Schleifen, Strings und native Blöcke bleiben offen. WebAssembly tatsächlich in Node ausgeführt, nicht im Browser. Details: [Rust/Wasm-Abnahme](docs/compiler/rust-wasm.de-DE.md).


## Ergänzung 0.12.0: zyklische Rust-/WASM-Zustände (lokal)

Explizite kooperative Zyklusbereinigung für registrierte Zustände und generierte
Closure-Umgebungen ist implementiert. Hosthandles und externe Aliase bleiben
Wurzeln; undurchsichtige native Callbackzyklen sind konservativ. Ergänzt sind
Callback-Parametermuster, Object-Spread, hypot/atan2, begrenzte Uint16Array-
Speicherung und vorbereitete Klassenidentität/instanceof. Zehn Rust-/WASM-Gates
prüfen den Vertrag; vollständige Spielmethoden, Hostbrücken, Save/Restore,
Browserpausen und Speicherbudgets bleiben offen. Details stehen im
[Rust-Erweiterungsvertrag](docs/compiler/rust-extended-012.de-DE.md).

Direktes Swift 0.17.0 ergänzt eigene Symbol.match/matchAll/replace/search-Hooks einschließlich matchAll-Globalprüfung. RegExp-Engine und String-Fallbacks ohne Hook bleiben zukünftige Arbeiten; sie sind keine Voraussetzung für eine Veröffentlichung des dokumentierten Teilumfangs.

## Ergänzung: gemischte Schlüssel und Iteratorverbraucher

Unter der unveröffentlichten 1.0.0 sind UTF-16-Stringschlüssel, gemischte
getaggte Schlüssel, leere Objektidentitäten und native Iteratorverbraucher für
Python/Kotlin/Go implementiert. Die genaue Grenze und Beispiele stehen in
`compiler-foundation.de-DE.src.md`. Ergänzt sind Datenobjekte mit eigenen Feldern,
Methoden/Arrow-Eigenschaften mit bis zu acht geprüften Parametern, eigene synchrone Iteratoren mit
geprüftem Schließen, entries und Standard-Map-Iteration, Paar-Destrukturierung und
getrennte veränderliche Captures pro for-of-Iteration. Ergänzt sind gewöhnliche
Prototypketten, Getter/Setter, Deskriptorattribute, Object.defineProperty(s),
Ordinary-Reflect-Operationen sowie HomeObject-super und geordnete Default-/Restparameter
von Datenobjektmethoden. Ergänzt sind verschachtelte Parameterbindungen und
Default-/Restparameter eigenständiger Funktionen mit boxed variadischer ABI,
sowie unverändert feste einfache Signaturen. Die native Prüfung umfasst Descriptorfehler, Receiver,
Schreibschutz, Home-Borrowing, TDZ und frische Restarrays. Grenzen: Reflect.construct/Proxy,
Array-Exotic-Deskriptoren, allgemeine Klassen-/Datenobjekt-Interoperabilität,
breitere Funktionssignaturen, allgemeine arguments-/this-Semantik,
Generatoren/Async und vollständige Modulinitialisierung. Native Collection- und
skalare Funktionswertbrücken sowie gemeinsam veränderliche Parameterumgebungen für
Initialisierer-Closures sind ergänzt; rohe Hostimporte und nicht kopierbar exportierbare
Zahlen-/Boolansichten haben explizite Grenzen im Compilervertrag.
Zyklische benannte Funktionsimporte, schreibgeschützte TS-Collection-Parameter und
Prädikate mit bis zu drei Zahlenparametern sind ergänzt. Die Initialisierung von
Modulzustand und beliebige Callback-Signaturen bleiben offen.
Die Gesamtfreigabe von 1.0.0 folgt daraus nicht.
