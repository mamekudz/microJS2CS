# Conformance, deterministische Numerik und Referenzintegration

Stand: 21.12.2026. **Konzept.** Die vorhandenen C#-/C++-Prüfprogramme sind erste Bausteine, noch keine vollständige gemeinsame Suite. JavaScript ist die semantische Referenz.

## Gemeinsamer Testfall

Ein Fall enthält eine unveränderte JS-Quelldatei, Eingaben, benötigte Hostfähigkeiten, Sprachprofil, Numerikprofil und erwartete Beobachtungskategorien. Ein Runner führt die Quelle in einem begrenzten JS-Prozess aus; andere Runner kompilieren dieselbe Quelle und führen das Ergebnis aus. Handgeschriebene C#-/C++-Alternativen zählen als Runtime-/Variantenprüfung, nicht als Nachweis automatischer Übersetzung des gemeinsamen Codes.

Der Vergleich umfasst Rückgabe, erreichbaren Objektgraphen, Property-Präsenz, geordnete Seiteneffekte, geworfene Werte, Reihenfolge von Callbacks sowie Zustände nach jedem Simulationsschritt. Timeout, Compilerdiagnose, nativer Buildfehler, Laufzeitfehler und semantische Abweichung sind unterschiedliche Ergebnisse. Nicht verfügbare Rust-/Wasm-Runner werden als **nicht implementiert** ausgewiesen, niemals als bestanden.

### Beobachtungsformat

Geplante kanonische Records verwenden explizite Tags statt gewöhnlichem `JSON.stringify` allein:

```json
{
  "schema": "mu-conformance/1",
  "completion": {"kind": "return", "value": {"kind": "number", "bits": "8000000000000000"}},
  "objects": [{"id": 1, "properties": [{"key": "owner", "value": {"kind": "ref", "id": 1}}]}],
  "effects": [{"sequence": 0, "kind": "input", "tick": 0}]
}
```

Das Beispiel beschreibt negative Null und einen zyklischen Objektverweis. `undefined`, `null`, Arraylöcher und fehlende Properties bekommen getrennte Tags. Stringwerte werden als UTF-16-Codeeinheiten transportiert, damit einzelne Surrogates erhalten bleiben. Objekt-IDs werden deterministisch bei Traversierung vergeben; der Graphvergleich prüft Aliasing, nicht native Speicheradressen. Property-/Map-Reihenfolge wird separat gespeichert und nicht durch Sortieren aus dem Vergleich entfernt.

Normale Number-Beobachtungen unterscheiden ±0, ±Infinity und NaN. NaN-Payloadbits sind nur in dafür definierten TypedArray-/Bitcast-Fällen Teil des Vertrags; pauschale Payloadgleichheit ist keine allgemeine ECMAScript-Zusage. Fehlermeldungen mit Plattformpfaden werden nicht blind bytegleich verglichen; semantische Fehlerkategorie, geworfener Wert und Effektpräfix dagegen schon.

## Testkatalog und Gates

| Ebene | Fälle | Abnahme |
| --- | --- | --- |
| Frontend | Scopes, Shadowing, Annotationkonflikte, ungültige Targets, Modulzyklen | Stabile Diagnosecodes und richtige Quellspannen; keine Ausgabe nach Fehler |
| Primitive Semantik | Rundung, Coercion, UTF-16, Null/Undefined, boolesche Kurzschlüsse, bitweise Operationen | Gleiche Rückgabe und Effekte; Grenzwerte und negative Fälle |
| Speicher / Objekte | Aliasing, Identität, Zyklen, Captures, Löschung, Mutationen während Iteration | Zustandsgraph identisch; keine zusätzlichen Panics, Dangling-Zugriffe oder stillen Kopien |
| Funktionen | Receiver, optionale Argumente, Callback-Lebensdauer, Rekursion, Exceptions/Finally | Reihenfolge und abrupt completion gleich |
| Modelle | µVary-Diamanten, virtuelle Basen, qualifizierte Methoden, Lebenszyklus und Dispatch | Komposition bleibt identisch; keine impliziten Supercalls |
| Toolchains | Debug/optimiert, unterschiedliche Compiler/Architekturen | Alle verpflichtenden Fälle auf jeder zugesagten Plattform bestanden |
| Regression | Kleine minimierte Fehlerfälle, ausgewählte Test262-Teilmengen | Bekannte Fehler bleiben reproduzierbar; Test262-Übernahme nur mit Lizenz-/Harnessprüfung |
| Spiele | Headless-Replays, Inputs, Seed, Tickfolge und Zustände | Erster abweichender Tick mit Feld-/Effektvergleich; keine bloße Endpunktprüfung |

Negativtests gehören zum Sprachumfang: Proxies, `eval`, dynamische Prototypänderung oder Async dürfen nicht einfach bis zum Backend durchrutschen, wenn das gewählte Profil sie nicht unterstützt. Ein Testmatrix-Eintrag erhält Status `supported`, `restricted`, `rejected` oder `planned` mit Fall-IDs und Toolchainbeleg. Ein fehlender Test kann keinen grünen Status erzeugen.

Generative Tests kombinieren gültige Programme im dokumentierten Teilumfang. Ein Shrinker reduziert Gegenbeispiele, ohne deren beobachtbare Abweichung zu verlieren. Native Sanitizer und Rust/Miri können später Speicherfehler ergänzend finden; sie ersetzen den JS-Vergleich nicht.

## Numerische Verträge

Festkommaarithmetik ist keine Voraussetzung. Ausgangspunkt sind JS-Number und IEEE-754-Binär64. Dafür müssen Operationsreihenfolge, Rundungsmodus, Subnormals, Integer-Konvertierungen und Runtime-Math gemeinsam festgelegt werden.

| Bereich | Strategie | Prüfung / verbleibende Grenze |
| --- | --- | --- |
| +, −, ×, ÷ | Binär64, gleiche Gruppierung, keine unbewiesene Reassoziation | Werte um 2^53, Subnormals, Overflow/Underflow, ±0 |
| `Math.round` | Eigene kompatible Runtime; Bindungen nicht auf native Standardrundung umbenennen | ±0.5, benachbarte Werte, ±Infinity, NaN, negative Null |
| ToInt32 / Bitoperationen | Trunkierung und Modulo 2^32 explizit; Shiftbreite gemäß JS | NaN/Infinity, negative und große Werte, Shiftcounts ≥32 |
| FMA | Kein Zusammenziehen von getrennt beobachtbaren Multiplikation/Additionen | Fälle, in denen eine versus zwei Rundungen differieren |
| Compilerflags | Profil protokolliert Flags; Fast-Math im strengen Profil verboten | Optimierter Build muss dieselben numerischen Tests bestehen |
| `sin`, `cos`, `pow` usw. | Pro Funktion definierter Vertrag; gemeinsame versionierte Implementierung oder dokumentiertes Toleranzprofil | Ein identischer Typ garantiert keine identische Standardbibliothek |
| Zufall | Injizierter, versionierter deterministischer Generator mit vollständigem Zustand | Seedformat, Stromzuordnung, Golden-Vektoren und Zustand im Replay; normales `Math.random` nicht als reproduzierbar behaupten |
| Zeit / Parallelität | Tickzeit und geordnete externe Ereignisse; keine versteckte Wanduhr | Scheduler-/Threadreihenfolge gehört zum Replayvertrag |

ECMAScript lässt für mehrere Math-Funktionen implementierungsabhängige Annäherungen zu. Rust dokumentiert ebenfalls plattform-/versionsabhängige Präzision für bestimmte `f64`-Funktionen. Deshalb ist universelle bitgenaue Gleichheit allein durch `double`/`f64` nicht begründbar. [ECMAScript Math](https://tc39.es/ecma262/multipage/numbers-and-dates.html#sec-math-object), [Rust f64](https://doc.rust-lang.org/std/primitive.f64.html).

Für Clang ist neben deaktiviertem Fast-Math die FMA-Vertragsoption gesondert zu setzen: `-fno-fast-math` allein setzt Kontraktion nicht auf `off`; das strenge Profil prüft deshalb zusätzlich `-ffp-contract=off`. Andere Compiler erhalten eigene geprüfte Profile. [Clang Floating-Point-Steuerung](https://clang.llvm.org/docs/UsersManual.html#controlling-floating-point-behavior).

Drei getrennte Zusagen sind vorgesehen: **JS-kompatibles Verhalten**, **bitgenauer Replay-Kern mit festem Profil** und **numerisch tolerierte Math-Operationen**. Toleranzen werden vor dem Test pro Operation festgelegt, nicht nachträglich vergrößert. Eine tolerierte Differenz darf nicht als Lockstep-Garantie verkauft werden. Für wirklich deterministische transzendente Funktionen muss auch die JS-Referenz ausdrücklich dieselbe versionierte Bibliothek verwenden; die normale `Math`-Implementierung wird nicht heimlich ausgetauscht.

## Bolo™ Cube und AIGCF

Bolo™ Cube ist der langfristige Referenzanwendungsfall, heute noch kein durch µJS2XXL nach allen Zielen portiertes Spiel. Das öffentliche Repository beschreibt Browser-Mockups, Unreal als Zielrichtung und eine separate Unity-Fassung. Daraus folgt keine Gleichheit der Spiellogik über diese Umgebungen. [Projektstand](https://github.com/goodgear25/stone-cube/blob/main/README.md).

Vorgeschlagene Grenze: Ein Headless-Simulationskern nimmt Seed, Zustand, geordnete Aktionen und Tickanzahl entgegen. Rendering, Audio, Input-Erfassung, Netzwerk, Persistenz und Ressourcen werden über versionierte Adapter angesprochen. Ein Replay speichert Compiler-/Runtime-/Modellversion, Numerikprofil, Startzustand und Eingaben. Browser, Unity, Unreal, Bevy und native CLI sind unterschiedliche Hosts dieses Vertrags, keine Backend-Sonderfälle im Parser.

Erste vertikale Referenz: eine Boden-/Musterfamilie aus µVary, kontrollierter Wechsel während eines Laufs, ein bewegtes Objekt, festes Inputskript und Zustandsvergleich nach jedem Tick. Danach Kollisionsfälle, Inventar, Modellwechsel und Lebenszyklus. Originalmodelle bleiben als lokale Regression nutzbar; öffentliche Fixtures sind rechtlich freigegebene eigenständige Beispiele.

AIGCF besitzt bereits schrittbasierte Sessions, Replayprüfung und Adapterfähigkeiten; seine Dokumentation unterscheidet diese vom weiteren Ausbau. Der erste vollständige Referenzpilot ist Bolo 1986, nicht automatisch Bolo™ Cube. [AIGCF README](https://github.com/mamekudz/AIGCF/blob/main/README.md).

Die vorgeschlagene Integration nutzt vorhandene Sessions und Operationsregistrierung. Zeitfähigkeiten werden explizit deklariert: Die vorhandene Uhrschnittstelle unterscheidet neutrale Eingaben, das Aufteilen von Tick-Eingaben und optionale spielbedingte Pausen. Einmalaktionen dürfen beim Aufteilen nicht wiederholt werden. [AIGCF-Zeitvertrag](https://github.com/mamekudz/AIGCF/blob/main/dev/docs/timing.de-DE.src.md).

Geplant sind Headless-Adapter pro nativer Laufzeit, Replayvergleich zwischen Targets, isolierte Vorhersagen und getrennte Trainings-/Evaluationsläufe. Beobachtungen für Agenten werden vom vollständigen kanonischen Testzustand getrennt. Framework-Berechtigungen, Abbruch und deterministische Eingabebudgets bleiben beim Framework; Rendering und Strategien bleiben beim Spiel bzw. Agenten. Diese Adapter sind noch nicht implementiert.

## Benchmarks

Semantikprüfung kommt vor Geschwindigkeitsmessung. Verglichen werden identische Fälle, Seeds und Resultate; Compile-/Linkzeit, Kaltstart, warme Ausführung, Speicher, Allokationen und Artefaktgröße werden getrennt erfasst. JS-JIT-Warmup wird protokolliert; native Optimierungsflags ebenfalls. Ergebnisse enthalten Hardware, OS, Architektur, Toolchain, Wiederholungen und Streuung. Größen werden als Byte, KB, MB, GB auf Basis 1024 angegeben. Heute liegt kein belastbarer Performancevorsprung gegenüber den untersuchten Wettbewerbern vor.

## Lokale Numerik-Abnahme nach 0.3.0

Zuweisungsklammern, Number-Arithmetik vor Bitkoerzierung, >>>, Restwert und exakte Math-Grenzfälle sind im lokalen 0.3.1-Stand korrigiert. C#, MSVC und GCC/UBSan wurden mit generiertem Code gegen JavaScript ausgeführt, einschließlich 3 × 1.000.000 sfc32-Ausgaben. Dies ist keine vollständige Spiel-/Engine-Abnahme. Clang ist in der verwendeten Ubuntu-Umgebung nicht installiert und wurde nicht geprüft. Details: [Numerik-Abnahme](numeric-semantics.de-DE.md).

## Rust/WebAssembly 0.4.0

Skalare Number64/Boolean-Methoden sind über target rust/wasm implementiert. Je 1.619 native Rust-/Wasm-Beobachtungen stimmen mit JavaScript überein; vier zusätzliche Wasm-Bool-ABI-Prüfungen bestanden. Klassen, Effekte, Schleifen, Strings und native Blöcke bleiben offen. WebAssembly tatsächlich in Node ausgeführt, nicht im Browser. Details: [Rust/Wasm-Abnahme](rust-wasm.de-DE.md).
