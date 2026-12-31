# Gemeinsame Grundlage und Hostanbindungen – 0.15.0

Verfügbar in Version 0.15.0. Bestehende Zielsprachen und
öffentliche Konverter-/Verschlüsselungs-APIs bleiben getrennt. Es kommen keine
direkten Swift-/Go-Emitter hinzu.

## Rust-/WASM-Korrekturen

```js
import { ConvertClass, ConvertMethodSource } from 'gulp-mu-js2xxl';
import { PrepareClassArtifact } from 'gulp-mu-js2xxl/class';
const options = {
    target: 'wasm', rustCompatibility: true,
    rustClosures: true, rustDynamicValues: true,
    rustInstanceTypes: ['Example']
};
const source = 'class Example {constructor(){if(false)this.optional=1;this.present=2;}}';
const classCode = ConvertClass(PrepareClassArtifact(source), options);
const probe = ConvertMethodSource('Probe',
    'function(){return Object.keys(new Example());}', options);
// Zusammen mit RustRuntimeSource kompilieren: Ergebnis ["present"].
```

Aus Konstruktorzuweisungen erkannte Feldnamen dienen der Typprüfung. Sie legen
keine eigenen Eigenschaften mehr an, bevor die jeweilige Zuweisung ausgeführt
wird. Spätere Zuweisungen erzeugen die Eigenschaft in der tatsächlichen Reihenfolge.
Der vorhandene Vertrag für explizite annotierte Felddeklarationen bleibt bestehen.
Die Regressionen prüfen auch vorbereitete Vererbung, Methoden/Getters,
`Object.hasOwn`, `hasOwnProperty` und nicht aufzählbare Daten-Deskriptoren.

Direktes `throw new SyntaxError('invalid input')` und `throw SyntaxError(...)`
kompilieren jetzt wie die bereits unterstützten Error-/TypeError-/RangeError-
Throwformen. Argumente werden ausgewertet; anschließend wird ein Rust-Panic
ausgelöst. In WASM ist dies ein Trap, im nativen Binding ein abgefangener Fehler.
Das ist kein allgemeines JS-Fehlerobjektmodell und keine `try/catch`-Unterstützung.
Nach einem WASM-Trap ist die betroffene Instanz für diese Abnahme zu verwerfen.

`.size` liest jetzt eine Eigenschaft des tatsächlichen Empfängers. Ein leeres
Objekt liefert `undefined`, eine eigene Eigenschaft ihren Wert, ein vorbereiteter
Getter wird ausgewertet; Map und Set liefern weiterhin ihre Größe.

```js
ConvertMethodSource('SizeProbe',
    'function(){const object={};return typeof object.size;}', options);
// Laufzeitergebnis: "undefined", kein Collection-Trap.
```

`npm run verify:rust-corrections` kompiliert und vergleicht zwölf Fälle je Ziel
gegen JavaScript, prüft zwei Throwformen je Ziel und den leeren GC-Endbestand.
Es ist Bestandteil von `verify:rust-all`.

## Nachvollziehbare Zielmatrix und Prüfgruppen

`TARGETS.json` enthält zusätzlich `featureCoverage015`. `verified`, `unsupported`
und `not-verified` sind verschiedene Aussagen. Insbesondere werden die neuen
Rust-/WASM-Korrekturen nicht ohne Nachweis auf Java, C# oder C++ übertragen.
Ein gemeinsamer Grundkorpus ist keine Zusage vollständiger Sprachparität.

```sh
npm run verify:targets
npm run verify:targets -- --only=rust,bindings,swift-go,types
```

Gruppen: `rust`, `java`, `native` (C#/C++), `bindings` (Kotlin/Python), `swift-go`
und `types`. Berichte stehen unter `build/target-acceptance/`. Fehlende Compiler
lassen ausgewählte Gruppen fehlschlagen. Nicht ausgewählte Gruppen erscheinen als
`not-selected`; ihr Auslassen erzeugt keinen vollständigen Erfolgsnachweis.
Unabhängige Gruppen werden nach einem Fehler weiter geprüft.

Compilerumgebungen entsprechen den Einzelgates: Java über `MU_JAVA_HOME`, Kotlin
über `MU_KOTLIN_HOME`; Swift-/Go-/Rust-Pfade über `MU_SWIFTC`, `MU_GO`,
`MU_NATIVE_RUSTC`, bei WSL zusätzlich `MU_NATIVE_WSL=Ubuntu`. Die native C#/C++-
Gruppe verwendet derzeit .NET/MSVC unter Windows sowie GCC/Sanitizer unter WSL.

## Blocktransport der vorhandenen Hostanbindungen

Python, Swift und Go übertragen Anfragen/Antworten jetzt in UTF-16-Blöcken.
Ergänzt werden `mu_py_append_units`/`mu_py_copy_output` beziehungsweise
`mu_native_append_units`/`mu_native_copy_output`. Die skalaren ABI-1-Funktionen
bleiben vorhanden. Der Python-Client erkennt fehlende Blockfunktionen und nutzt
dann den bisherigen skalaren Transport. Swift-/Go-Code und Kernbibliothek sind
als passende Artefakte desselben Generierungslaufs zu bauen.

Die C-Blockfunktionen übernehmen Zeiger und Codeeinheitenanzahl, nicht Byteanzahl.
Puffer bleiben Eigentum des Hosts; Rust kopiert sie während des synchronen Aufrufs
und speichert keine Hostzeiger. Die gelieferten Fassaden stellen korrekt
ausgerichtete Puffer mit ausreichender Lebensdauer bereit. Go übergibt ausschließlich
primitive UInt16-Speicherbereiche ohne Go-Zeiger und hält sie bis zum Aufrufende.

`append_units` liefert 1 oder 0; `copy_output` liefert die kopierte Anzahl oder 0.
Nullzeiger bei nichtleerem Inhalt, falsche Ausrichtung, zu kleine Ausgabepuffer und
überschrittene Eingabelimits werden abgewiesen. Ein beliebiger ungültiger nativer
Zeiger lässt sich damit nicht sicher validieren: direkte C-Aufrufer müssen den
Speichervertrag einhalten. Das Handlemodell für Spielwerte bleibt unverändert.

JSON-Kodierung, Kopien und das Limit von 1.048.576 UTF-16-Einheiten bleiben bestehen.
Es ist keine Zero-Copy- oder Framezeit-Zusage. Der Hosttest misst zehn Echo-
Rundläufe mit je 32.768 Zeichen für den alten und neuen Transport und prüft
identische Ergebnisse; die Zeiten sind lokale Messwerte ohne feste Mindestquote.

## Verbleibende Grenzen

Array-`unshift` wird für Rust/WASM unterstützt: `const a=[3]; const n=a.unshift(1,2);`
führt zu `a=[1,2,3]` und `n=3`. Mehrere Argumente, Spread, leere Aufrufe,
Array-Lücken, Aliase und berechnete Methodennamen sind geprüft. Allgemeine
arrayähnliche Empfänger sind nicht Teil dieses Vertrags. Vollständige Spiel-, Browser-, Replay-, Eingabe-, Grafik-
und Audioabnahmen sind Aufgaben der Verbraucherprojekte.

Direkte typisierte FFI-Aufrufe ohne JSON, allgemeine Hostcallbacks, Apple-SDKs und
Geräteabnahme sowie direkte Swift-/Go-Ausgabe bleiben weitere Ausbauschritte.
Die lokalen Swift-/Go-Gates unter Linux ersetzen keine macOS-/iOS-Abnahme.

Grundlagen: [Rust-Puffervertrag](https://doc.rust-lang.org/std/slice/fn.from_raw_parts.html),
[cgo-Zeigerregeln](https://pkg.go.dev/cmd/cgo),
[Python ctypes](https://docs.python.org/3/library/ctypes.html).
