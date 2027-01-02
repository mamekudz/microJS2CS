# Gemeinsamer WebAssembly-Build

Der Node-Einstieg `gulp-mu-js2xxl/wasm` ist ab 1.5.0 verfügbar. Er benötigt
Node.js ab 20 und für die Kompilierung einen Rust-Compiler mit Edition 2024
und dem installierten Ziel `wasm32-unknown-unknown`. Verwende ausschließlich
vertrauenswürdige Quellen, Compiler und Hostfunktionen. Der Build ist keine
Sandbox.

## Methoden und Klassen konvertieren

```js
import { BuildWasm } from "gulp-mu-js2xxl/wasm";
import { PrepareClassArtifact } from "gulp-mu-js2xxl/class";

const { bytes, report } = await BuildWasm({
    classes: [PrepareClassArtifact(
        "class Counter { constructor(n){this.n=n;} next(){this.n++;return this.n;} }"
    )],
    methods: [{
        name: "Step",
        source: "function(){const c=new Counter(2);return c.next();}"
    }],
    options: {
        rustDynamicValues: true, rustClosures: true, rustInstanceTypes: ["Counter"]
    },
    requiredExports: ["mu_Step", "mu_number_get", "mu_handle_release"],
    maxBytes: 1024 * 1024
});
const { instance } = await WebAssembly.instantiate(bytes, {});
const api = instance.exports;
const id = api.mu_Step();
try { console.log(api.mu_number_get(id)); } // 3
finally { api.mu_handle_release(id); api.mu_collect_cycles(); }
console.log(report.converter, report.bytes, report.sha256);
```

Der Konverter setzt `target: "wasm"` und standardmäßig `rustCompatibility: true`.
Die Optionen unter `methods[i].options` ergänzen oder überschreiben die gemeinsamen
Konverteroptionen. Mit `rustInternal: true` können Hilfsfunktionen intern bleiben.
`hostSource` nimmt Rust-Definitionen für projektspezifische Schnittstellen auf.
Die Klassenreihenfolge, die Typinformationen und die fachliche Aufbereitung der
Quellen bleiben beim aufrufenden Projekt.

Für eine eigenständige skalare Funktion kann die Runtime entfallen.

```js
import { BuildWasm } from "gulp-mu-js2xxl/wasm";
const result = await BuildWasm({
    runtime: false, options: { rustCompatibility: false },
    methods: [{name:"Twice", source:"function(/*#double*/x)/*#double*/{return 2*x;}"}],
    requiredExports: ["mu_Twice"], optimization: "s"
});
const { instance } = await WebAssembly.instantiate(result.bytes, {});
console.log(instance.exports.mu_Twice(3.5)); // 7
```

## Bestehenden Rust-Code kompilieren

`CompileWasm(source, options)` übernimmt eine vollständige Rust-Quelldatei.
Darin kann `include!("runtime.rs");` die Runtime des installierten Pakets laden.
Das ist der Einstieg für bestehende Generatoren mit eigenen globalen Variablen,
Crate-Attributen und Hostbrücken. Zusätzliche Quelldateien werden nicht kopiert.

```js
import { CompileWasm, InspectWasm } from "gulp-mu-js2xxl/wasm";
const policy = {
    allowedImports: [{module:"env", name:"seed", kind:"function"}],
    requiredExports: ["read_seed"]
};
const result = await CompileWasm(`
    #[link(wasm_import_module="env")] unsafe extern "C" { fn seed()->u32; }
    #[unsafe(no_mangle)] pub extern "C" fn read_seed()->u32 { unsafe {seed()} }
`, policy);
console.log(InspectWasm(result.bytes, policy));
```

## Prüfen und weitergeben

- Beide Builds liefern `{bytes, report}`. Der Aufrufer entscheidet, was er
  speichert oder an die getrennte API `gulp-mu-js2xxl/node` zur Verschlüsselung
  weitergibt. Die temporären Compilerdateien werden auch bei Fehlern aufgeräumt.
- Der Bericht enthält die installierte Paketversion, Rust-Version, Ziel,
  Optimierungsstufe, Modulgröße in Byte sowie SHA-256 für Modul, Rust-Quelltext
  und bereitgestellte Runtime. Der Runtime-Hash bezeichnet die verfügbare Datei
  auch bei Builds ohne Einbindung. Die Hashwerte dienen dem Versionsvergleich.
- `InspectWasm(bytes, policy)` prüft das Modul ohne Ausführung und liefert
  `bytes` als Anzahl, `sha256`, `imports` und `exports`. Standardmäßig sind
  höchstens 64 MiB und keine Importe erlaubt. Importe benötigen Modul, Namen
  und Art. `requiredExports` fordert Namen, `allowedExports` begrenzt sie.
  Ohne Positivliste werden alle Exporte gemeldet. Die Prüfung umfasst keine
  Funktionssignaturen. Bei einer Freigabe auch Runtime-Exporte und Speicher
  berücksichtigen. Die API entfernt keine unerwünschten Funktionen.
- Der Compiler nutzt `-Dwarnings`, `strip=symbols` und standardmäßig
  `optimization: 2`. Weitere Stufen sind 0, 1, 3, "s" und "z". `rustc` ist
  ein Programmname im Suchpfad oder ein absoluter Pfad. `timeoutMs` gilt pro
  Compileraufruf und beträgt standardmäßig 240000.
- Die Abschnitte `name`, `sourceMappingURL`, `external_debug_info`,
  `.debug_info` und `.debug_line` führen zu `WASM_DEBUG`. Weitere Fehlercodes
  sind `WASM_OPTIONS`, `WASM_COMPILER`, `WASM_TIMEOUT`, `WASM_COMPILE`,
  `WASM_SIZE`, `WASM_INVALID`, `WASM_IMPORT`, `WASM_MISSING_EXPORT` und
  `WASM_EXPORT`. Compilerdiagnosen können Quelltext enthalten und gehören
  nur in lokale Entwicklungsprotokolle.

Mit `npm run verify:wasm-build` lassen sich die Beispiele und Fehlerpfade
einschließlich der Übergabe an die Paketverschlüsselung lokal prüfen.
