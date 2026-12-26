**Aktueller Stand in 0.6.0:** Methoden, Klassen, Collections und Wasm-Handle-ABI sind implementiert und nativ geprüft. [Verbindlicher aktueller Umfang und Abnahme](rust-compatibility.de-DE.md). Die folgenden datierten Abschnitte beschreiben frühere Implementierungs- bzw. Planungsstände; deren Einschränkung auf Skalare gilt nicht mehr für den lokalen Stand.

# Rust-Backend: Konzept und Abnahme

Ergänzung 26.12.2026: Die lokale Erweiterung nach 0.5.3 unterstützt jetzt skalare
Schleifen, Zuweisungen und JS-Bitoperationen. Annotierter sfc32-Kern mit 3 × 1 Mio.
Ausgaben je Rust/Wasm gegen JS geprüft. Arrays, Klassen, Ownership für Objektgraphen
und die weitergehenden Entwürfe unten bleiben offen. [Aktueller Vertrag](rust-wasm.de-DE.md).

Stand: 21.12.2026. **Skalares Rust-/Wasm-Backend in 0.4.0 implementiert; die weitergehenden Entwürfe unten bleiben geplant.** [Ausführbarer Umfang und Abnahme](rust-wasm.de-DE.md). Rust ergänzt denselben geprüften IR-Teilumfang. Es definiert keine neue Bedeutung für die gemeinsame JS-Quelle.

## Auswahl der Speicherrepräsentation

| Nachgewiesene Eigenschaft | Kandidat | Bedingung / Grenze |
| --- | --- | --- |
| Lokaler, nicht entkommender Wert ohne beobachtbare Identität | Lokale Variable / Struct direkt | Repräsentationswechsel muss Alias- und Identitätsbeobachtungen ausschließen |
| Ein Besitzer, Heap erforderlich | `Box<T>` | Besitztransfer darf kein weiterhin erreichbares JS-Alias entwerten |
| Zeitlich begrenzter Zugriff | `&T` / `&mut T` | Lebensdauer und für `&mut` Exklusivität bewiesen; keine überlappenden Callback-Zugriffe |
| Geteilte unveränderliche Daten, ein Thread | `Rc<T>` | Keine konkurrierenden Zugriffe; Zyklen gesondert behandelt |
| Geteilte Mutation, statische Borrow-Prüfung reicht nicht | Selektiv `Rc<RefCell<T>>` | Runtime-Borrow-Panik wäre eine JS-Abweichung: Reentranz analysieren oder Zugriffe über Runtime/Handles serialisieren |
| Tatsächlich geteilte Daten über Threads | `Arc<T>` plus passender Schutz | `Arc` allein macht Mutation nicht sicher; Determinismus und JS-Worker-Vertrag ausdrücklich festlegen |
| Viele zyklische Spielobjekte mit gemeinsamen Sitzungsgrenzen | Arena und generationengeprüfte Handles | Stabile Objektidentität, definierte Freigabe, ungültige Handles diagnostizieren; keine unbemerkte Wiederverwendung einer ID |
| Allgemeiner dynamischer Heap mit nicht auflösbaren Zyklen | Optionale Tracing-GC-Runtime | Roots, native Calls, Closure-Captures und Weak-Semantik gehören zum gemeinsamen Vertrag |

`Rc`/`RefCell` kann Referenzzyklen behalten; `Weak` ist nur zulässig, wenn die betreffende Kante semantisch tatsächlich schwach sein darf. Eine starke JS-Referenz zur Speicherersparnis in `Weak` umzuwandeln, wäre falsch. [Rust Book: Referenzzyklen](https://doc.rust-lang.org/book/ch15-06-reference-cycles.html).

**Standard:** kein `unsafe`, keine pauschale `Rc<RefCell<_>>`-Abbildung. Interne Runtime-Optimierungen mit `unsafe` benötigen später eine gesonderte Entscheidung, gekapselte Invarianten und überprüfte Tests; sie sind für den PoC ausgeschlossen.

## Analysen

Binder und Typinferenz liefern stabile Symbole, Uniontypen und Callgraph. Escape-Analyse markiert Rückgaben, globale Speicherung, Closure-Captures und unbekannte Hostcalls konservativ. Alias- und Effektanalyse bestimmen überlappende Zugriffe. Stark zusammenhängende Komponenten des Objektgraphen markieren mögliche Zyklen. Lebensdauerregionen werden für Stack, Aufruf, Objekt, Session und globale Runtime getrennt. Beweise werden in der IR festgehalten; das Rust-Backend darf sie nicht durch Namensheuristiken ersetzen.

Beispiel: Eine lokale Position, deren Felder nur innerhalb eines Aufrufs benutzt werden, kann ein Struct sein. Werden `a` und `b` auf dasselbe Objekt gesetzt und später `a.x` geändert, muss `b.x` dieselbe Änderung sehen. Hier genügt das Kopieren eines Structs nicht. Ein Arena-Handle ist eine mögliche Repräsentation; `Rc` ist eine andere, abhängig von Escape und Lebensdauer.

## Sprache und Laufzeit

- **Numerik:** JS-Number auf `f64`; ToInt32, Rundung, NaN, negative Null, Overflow und Math-Funktionen über den gemeinsamen Vertrag. Rust-`as` und `f64::round` sind kein pauschaler Ersatz für JS-Konvertierungen. Mathematische Standardfunktionen können unterschiedliche Präzisionsgarantien haben. [Rust f64](https://doc.rust-lang.org/std/primitive.f64.html).
- **Strings:** UTF-16-Codeeinheiten einschließlich einzelner Surrogates in einem eigenen `JsString`; Rust-`String` verlangt UTF-8 und hat andere Längen-/Indexsemantik. UTF-8-Konvertierung erfolgt explizit an der Hostgrenze.
- **Dynamische Werte:** geschlossene, bewiesene Unions als Enum; `JsValue` nur an tatsächlich dynamischen Grenzen. `Undefined`, `Null`, fehlende Property und Arrayloch bleiben getrennt.
- **Closures:** unveränderliche Captures wenn bewiesen direkt; mutable Captures als gemeinsame Zelle. `Fn`, `FnMut` und `FnOnce` werden aus Effekten und Nutzung abgeleitet. Ein Callback, der mehrfach aufgerufen werden kann, darf nicht als einmalig konsumierendes Closure ausgegeben werden.
- **Objektidentität:** stabile Handles/IDs; strukturelle Gleichheit eines Structs ersetzt kein `===` für Objekte. Boxing darf Identität nicht bei jedem Zugriff neu erzeugen.
- **Vererbung:** µVary-Komposition bleibt bereits aufgelöste Komposition mit qualifizierten Methoden und explizitem Dispatch. Rust erhält Structs/Impls und Tabellen; Traits dienen bekannten Schnittstellen, nicht einer erfundenen Mehrfachklassenhierarchie. Dynamische Prototypmutation bleibt außerhalb des ersten Profils.
- **Exceptions:** JS erlaubt beliebige geworfene Werte. Ein gemeinsamer `Completion<T>`-/`JsThrown`-Vertrag wird über `Result` abgesenkt. `panic!` ist für Compiler-/Runtime-Defekte reserviert und darf nicht normale JS-Exceptions ersetzen. `finally` muss Rückgabe, Throw, Break und Continue korrekt überlagern können.
- **Async/Await:** später eigener State-Machine-Pass mit Promise-Zuständen und definierter Microtask-Reihenfolge. Rust-Executor, Threadpool und JS-Eventloop sind nicht austauschbar. Abbruch, Reentranz und gespeicherte Captures müssen getestet werden.
- **Module:** ESM-Live-Bindings, TDZ und Zyklen werden vor Rust-Modulen aufgelöst. Cargo-Modulinitialisierung darf nicht die JS-Initialisierungsreihenfolge bestimmen.

## Cargo, Native und WebAssembly

Geplant sind ein erzeugtes Anwender-Crate und eine separat versionierte Runtime mit Features für Numerik, Collections, dynamische Werte, Arena und optional GC. Lockfile, Rust-Version, Target-Triple und Features werden im Buildbericht gespeichert. Dependencies werden nach Lizenz- und Funktionsprüfung ausgewählt; heute wird kein GC-Crate vorfestgelegt.

Native Builds beginnen als CLI-/Headless-Programm. Bevy ist ein separater Adapter: ECS-Entity-IDs werden nicht unbesehen mit JS-Objektidentität gleichgesetzt. Engine-Zugriffe erfolgen an definierten Tick-Grenzen.

Browser-Wasm und WASI sind getrennte Ziele. `wasm32-unknown-unknown` garantiert keine normale Datei-, Thread- oder Konsolenumgebung; Browser-Imports, Speicher, Strings und Ownership an der ABI müssen definiert werden. [Rust-Target-Dokumentation](https://doc.rust-lang.org/rustc/platform-support/wasm32-unknown-unknown.html). Ein erfolgreiches `cargo build --target ...` ist noch kein Replay- oder Browsernachweis.

## PoC und nächste Stufen

PoC: reine annotierte Funktionen, Number64/Boolean/String16, begrenzte Arrays, Verzweigungen und Schleifen; noch keine allgemeine GC, Async oder Prototypmutation. Dieselben Programme laufen in JS, C#, C++ und Rust. Abnahme: Rückgaben und Effektprotokoll identisch, definierte Grenzwerte bestanden, keine `unsafe`-Blöcke, keine zusätzlichen Panics, reproduzierbarer Cargo-Build.

Danach: Modellfamilie mit virtuellen Basen, gebundenen Methoden und Aliasing; anschließend gezielte Ownership-Optimierung mit Gegenbeispielen. Optimierung gilt nur als erfolgreich, wenn Conformance unverändert bleibt und Allokations-/Laufzeitmessungen den Nutzen zeigen. Vollständige Rust-Toolchain, Engineadapter und Wasm folgen als getrennte Roadmap-Phasen.
