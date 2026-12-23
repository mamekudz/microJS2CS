# Rust und WebAssembly: implementierter skalarer Teilumfang

Ab dem lokalen Veröffentlichungskandidaten **0.4.0** akzeptiert die bestehende Text-API `ConvertMethodSource` zusätzlich `target: "rust"` und `target: "wasm"`. Die sechs öffentlichen Exporte bleiben erhalten. Beide Ziele verwenden dieselbe geprüfte Number64/Boolean-IR wie C# und C++.

## Erzeugen, kompilieren und ausführen

```javascript
import { writeFileSync } from 'node:fs';
import { ConvertMethodSource } from 'gulp-mu-js2cs';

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
