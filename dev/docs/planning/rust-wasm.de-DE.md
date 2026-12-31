# Rust und WebAssembly: implementierter skalarer Teilumfang

**Aktueller Stand in 0.6.0:** Methoden, Klassen, Collections und Wasm-Handle-ABI sind implementiert und nativ geprüft. [Verbindlicher aktueller Umfang und Abnahme](rust-compatibility.de-DE.md). Die folgenden datierten Abschnitte beschreiben frühere Implementierungs- bzw. Planungsstände; deren Einschränkung auf Skalare gilt nicht mehr für den lokalen Stand.

## Lokale Erweiterung nach 0.5.3: Zustand, Schleifen und sfc32

Noch nicht veröffentlicht. `target: "rust"` und `target: "wasm"` unterstützen nun
lokale Zuweisungen (`=`, `+=`, `-=`, `*=`, `/=`, `%=`), Prä-/Postinkremente und
-dekremente sowie `&`, `|`, `^`, `~`, `<<`, `>>`, `>>>` und ihre Zuweisungsformen.
Unterstützt sind `for`, `while`, `do...while` und unbeschriftetes `break`/`continue`.
Bei `continue` in einer for-Schleife läuft das Update weiterhin; bei do/while wird
die Bedingung danach geprüft. Boolesche Kurzschlüsse und bedingte Ausdrücke werten
nur den tatsächlich gewählten Zweig aus. Operanden werden von links nach rechts
ausgewertet; zusammengesetzte Zuweisungen sichern den alten Wert vor der RHS.

Der skalare Vertrag bleibt Number64/Boolean mit initialisierten `let`/`const`.
Zuweisungen gelten nur für gebundene Parameter/lokale Variablen; const-Schreiben
und Zugriff vor Initialisierung werden diagnostiziert. Kein `var`/Hoisting, kein
int-Speichervertrag, keine Array-/Property-Ziele, keine beschrifteten Sprünge,
keine Closures, externen Emit-Callbacks oder dauerhaften Modulzustände. Eine
Rückgabe nach Schleifen bleibt erforderlich; allgemeine Terminierung wird nicht
bewiesen. JavaScript-Number-Arithmetik bleibt f64. ToInt32 behandelt ±0, NaN,
Unendlich, Brüche und große Werte nach JS-Modulo; Shiftweiten werden mit 31
maskiert. `>>>` liefert den vorzeichenlosen Wert als f64, `<<` nutzt wrapping_shl.

Die Erweiterung ist ausdrücklich nur für Rust/Wasm in der gebundenen IR aktiviert
(Version 2, lokale Zustandsänderungen). C#/C++ behalten ihre bisherigen Pfade.
Keine AST-Textdurchreichung in den Rust-Emitter. ABI/öffentliche Exporte bleiben
unverändert. Rust-mut wird anhand der Schreibzugriffe gewählt. Für zulässigen
JS-Code unterdrückt der Generator gezielt Lints zu unbenutzten Namen/Labels,
überschriebenen Initialwerten, nach Entfernung unerreichbarer Statements übrigem
mut und unerreichbaren Schleifenenden; andere Warnungen bleiben Buildfehler.

Die ausführbare Fixture `test/fixtures/rust-state-cases.mjs` enthält sfc32 als
annotierte skalare Funktion: vier Zustandswerte, Schrittanzahl und Auswahl des
Rückgabewerts. Das ist eine Prüfhülle für den bestehenden skalaren ABI, keine neue
API für geteilte Generatorobjekte. Der Harness liest Ergebnis und vier Folgezustände
über dieselbe übersetzte Funktion. Zusätzlich prüfen Mehrschrittaufrufe die Schleife
im übersetzten Kern. Der JavaScript-Stromvergleich verwendet den bestehenden
sfc32-Referenzlauf mit drei Saaten und je einer Million Ausgaben. Es wird kein
separat von Hand geschriebener Rust-Zufallsgenerator geprüft.

Die folgenden Angaben zu 0.4.0 beschreiben den veröffentlichten Ausgangsumfang;
die dortigen Einschränkungen bei Schleifen/Zuweisungen/Bitoperationen gelten für
diese neue lokale Erweiterung nicht mehr. Klassen/Arrays und Plattformgrenzen
bleiben bestehen.

**Abnahme vom 26.12.2026:** `npm run verify:rust-wasm` besteht mit je **3.017.822
Beobachtungen** für natives Rust und ein echtes Wasm-Modul: 17.822 skalare Fälle
plus 3 × 1.000.000 sfc32-Ausgaben. Binär64-Vergleich einschließlich ±0, NaN-Payloads
kanonisiert. Vier zusätzliche Wasm-Aufrufe prüfen den booleschen ABI. Geprüft mit
rustc 1.100.1, Edition 2024, Optimierung 2 und `-Dwarnings` (gezielte Generator-Lints
wie oben ausgenommen), Windows x64 und Node 22.19.0 WebAssembly. Wasm hat keine
Host-Imports. Gesamte Testsuite: 431 Tests bestanden. Protokolle unter
`build/rust-wasm/acceptance.json`, `build/rust-state-native.log` und
`build/rust-state-all-tests.log`. Keine Browser-, Apple-, Unity-/IL2CPP-, Spiel-
oder Performanceabnahme. Kein Publish, Commit oder Push; npm 0.5.3 unverändert.

Ab dem lokalen Veröffentlichungskandidaten **0.4.0** akzeptiert die bestehende Text-API `ConvertMethodSource` zusätzlich `target: "rust"` und `target: "wasm"`. Die sechs öffentlichen Exporte bleiben erhalten. Beide Ziele verwenden dieselbe geprüfte Number64/Boolean-IR wie C# und C++.

## Erzeugen, kompilieren und ausführen

```javascript
import { writeFileSync } from 'node:fs';
import { ConvertMethodSource } from 'gulp-mu-js2xxl';

function Root(/*#double*/value)/*#double*/ {
    return Math.sqrt(value);
}
const source = Root.toString();
const rust = ConvertMethodSource('Root', source, { target: 'rust' });
writeFileSync('root.rs', rust + '\nfn main() { println!("{}", mu_Root(9.0)); }');
writeFileSync('root-wasm.rs', ConvertMethodSource('Root', source, { target: 'wasm' }));
```

```sh
rustc --edition=2024 -C opt-level=2 root.rs -o root.exe
./root.exe
rustup target add wasm32-unknown-unknown
rustc --edition=2024 -C opt-level=2 --target wasm32-unknown-unknown --crate-type cdylib root-wasm.rs -o root.wasm
```

```javascript
import { readFileSync } from 'node:fs';
const { instance } = await WebAssembly.instantiate(readFileSync('root.wasm'), {});
console.log(instance.exports.mu_Root(9)); // 3
```

**Die Text-API liefert bei beiden Zielen Rust-Quelltext.** Für `wasm` enthält er die Export-/ABI-Hülle; erst der explizite rustc-Aufruf erzeugt die `.wasm`-Binärdatei. Der npm-Konverter startet keinen Compiler und installiert keine Toolchain. Rust und das Ziel `wasm32-unknown-unknown` müssen im Buildprojekt vorhanden sein. Das Beispiel wurde mit rustc 1.100.1, Edition 2024 geprüft; andere Toolchainversionen sind nicht pauschal abgenommen. [Rust-Wasm-Ziel](https://doc.rust-lang.org/rustc/platform-support/wasm32-unknown-unknown.html).

## Sprachumfang und ABI

- Number64 wird `f64`, Boolean im nativen Rust `bool`.
- Initialisierte `let`-/`const`-Variablen, lexikalische Blöcke, `return`, `if`/`else`, bedingte Ausdrücke, Arithmetik `+ - * /`, typkorrekte Vergleiche und boolesche Kurzschlussoperatoren werden erzeugt.
- `sqrt`, `round`, `floor`, `ceil`, `trunc`, `abs`, `sign`, `min` und `max` sind unterstützt. JS-Rundung, sign und min/max verwenden eingebettete Helfer für NaN und vorzeichenbehaftete Null. Es gibt keine zusätzliche Cargo-Abhängigkeit.
- Funktionsnamen bekommen das Präfix `mu_`; ein Aufrufname `Root` wird zu `mu_Root`. Lokale Symbole erhalten unabhängige Namen, sodass Rust-Schlüsselwörter und interne Helfer nicht mit JS-Bezeichnern kollidieren.
- Wasm exportiert Zahlen als `f64`, boolesche Parameter/Ergebnisse als `i32`. Null bedeutet false, jeder andere i32-Wert true; Ergebnisse sind 0 oder 1. Am JavaScript-Aufruf gelten die üblichen WebAssembly-i32-Konvertierungen. Dies ist ein skalarer ABI-Vertrag, keine allgemeine JS-Wertekonvertierung.
- Die Wasm-Hülle nutzt `#[unsafe(export_name = "mu_...")]`, das Rust 2024 für explizite Linkersymbole verlangt. Es gibt keine `unsafe`-Blöcke, Zeigerzugriffe oder Speicherübergaben. Jeder präfixierte Export muss im gesamten Modul eindeutig sein; doppelte Definitionen sind ein Buildfehler. [Rust-Exportattribute](https://doc.rust-lang.org/edition-guide/rust-2024/unsafe-attributes.html).
- Strukturierte Quellartefakte und die bestehende methodengenaue Provenienz funktionieren auch für diese Ziele. Es entsteht keine tokenexakte Source Map.

Nicht implementiert sind Klassenartefakte/µVary-Objektzustand, Strings, Arrays, Schleifen, Zuweisungen, Bitoperationen, native Sprachblöcke, externe Aufrufe, Closures und Async. Sie erhalten `UNSUPPORTED_TARGET_SUBSET`; es wird kein C#-Text als Rust ausgegeben und kein nativer Alternativblock stillschweigend entfernt. Auch sfc32 liegt damit noch außerhalb dieses neuen Teilumfangs. Der weitergehende [Rust-Entwurf](rust.de-DE.md) bleibt Roadmap.

## Ausgeführte Abnahme

`npm run verify:rust-wasm` erzeugt und kompiliert beide Ziele mit Optimierung und Warnungen als Fehler. Native Rust-Ausgabe und ein echtes `.wasm`-Modul stimmen in jeweils **1.619 Beobachtungen** mit ausgeführtem JavaScript überein. Vier weitere Wasm-Aufrufe prüfen den booleschen ABI mit 0, 1, -1 und 2. Alle Number-Bits werden verglichen, einschließlich ±0; NaN-Payloads werden kanonisiert.

Geprüft: rustc 1.100.1, Windows x64, `--edition=2024 -Dwarnings -C opt-level=2`, Wasm-Ziel `wasm32-unknown-unknown`, Node 22.19.0 als WebAssembly-Laufzeit. `WebAssembly.validate` besteht; das Modul benötigt keine Hostimports. Quellen, Binärmodul, Logs und `acceptance.json` liegen unter `build/rust-wasm/`.

Nicht geprüft: Browser, WASI, Unity/Unreal/Bevy, Mobile/Konsolen und ARM. Das Paket enthält den Emitter; die projektspezifische kompilierte `.wasm`-Datei entsteht beim Anwenderbuild. Die vorhandenen C#-/C++-Ziele und der historische `ConvertMethod`-Parser bleiben bestehen.
