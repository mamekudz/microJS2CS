# Swift-/Go-Hostanbindungen – 0.14.0

Implementiert in Version 0.14.0. `GenerateSwiftBindings` und
`GenerateGoBindings` ergänzen `gulp-mu-js2xxl/bindings`. Sie verwenden den
vorhandenen Rust-Konverter mit `rustCompatibility`, dynamischen Werten und
besitzenden Closures. Es entstehen keine neuen Swift-/Go-Emitter und keine
neuen Eingabesprachen. Die allgemeine Dateiverschlüsselung bleibt eine eigene API.

## Generierung und Zuständigkeit

```js
import { GenerateSwiftBindings, GenerateGoBindings } from 'gulp-mu-js2xxl/bindings';
const manifest = {
    methods: {
        Add: 'function(/*#double*/a,/*#double*/b)/*#double*/{return a+b;}'
    }
};
const swift = GenerateSwiftBindings(manifest);
const go = GenerateGoBindings({ ...manifest, packageName: 'generatedcore' });
```

Beide Artefakte liefern `rustSource`, `headerSource` und `abiVersion: 1`.
Swift ergänzt `swiftSource` und `moduleMapSource`; Go ergänzt `goSource` und
`packageName` (Standard `munative`). `methods`, `classes` und `options` haben
denselben Vertrag wie die bestehenden Hostgeneratoren. Klassen werden über
`PrepareClassArtifact` vorbereitet. Target-/interne ABI-Optionen sind gesperrt.

Der Anwender schreibt die Artefakte in sein Buildverzeichnis und kompiliert sie.
Der Generator führt keine Installation, Kompilierung, dynamische Bibliothekssuche
oder Veröffentlichung durch. C-Header: `mu_native.h`; Swift-Modul: `MuNativeABI`.
Die C-Symbole beginnen mit `mu_native_`; pro Hostprogramm wird eine generierte
Kernbibliothek eingebunden. Mehrere unterschiedlich generierte Bibliotheken im
selben Link-Namensraum sind noch kein unterstützter Vertrag.

## Native Bibliothek und Swift

Linux-Beispiel, alle Dateien im aktuellen Buildverzeichnis; Header und Modulmap
liegen in `include/`, Swift-Fassade heißt `MuNative.swift`:

```sh
rustc --edition=2024 --crate-type cdylib -C panic=unwind -C opt-level=2 core.rs -o libcore.so
swiftc -swift-version 6 -I include -L . -lcore -Xlinker -rpath -Xlinker "$PWD" MuNative.swift main.swift -o demo
./demo
```

```swift
let core = try MuCore()
defer { try? core.close() }
let value = try core.call("Add", [.number(2), .number(3)])
defer { try? value.close() }
print(try value.number()) // 5.0
```

Swift verwendet Foundation und den importierten C-Header. `MuCore` und `MuValue`
sind synchron, nicht `Sendable` und an den Erzeugerthread gebunden. Auch `close`
muss dort erfolgen. Ein Actor oder eine serielle DispatchQueue garantiert keinen
festen OS-Thread: Werte nicht über `await`, Tasks oder Queues weiterreichen.
Fremdthread-Aufrufe werden vor dem nativen Zugriff abgewiesen. Keine Freigabe aus
`deinit`, da dessen Thread nicht garantiert ist. Deshalb explizit schließen.
Mehrere Swift-Cores auf demselben Thread teilen native globale Zustände und
Statistiken; ihre Handles bleiben jeweils dem erzeugenden Core zugeordnet.

## Go und cgo

`mu_native.go` und `mu_native.h` gehören in dasselbe Go-Paket. Die Anwendung
konfiguriert cgo-Linkflags auf ihren Buildpfad; es werden keine absoluten Pfade in
den generierten Quelltext eingebaut. Linux-Beispiel:

```sh
CGO_ENABLED=1 CGO_LDFLAGS="-L/path/to/core -lcore -Wl,-rpath,/path/to/core" go test -race ./...
```

```go
core, err := generatedcore.NewCore()
if err != nil { panic(err) }
defer core.Close()
value, err := core.Call("Add", generatedcore.Number(2), generatedcore.Number(3))
if err != nil { panic(err) }
defer value.Close()
result, err := value.Number() // 5
if err != nil { panic(err) }
fmt.Println(result)
```

Jeder Go-Core besitzt eine Worker-Goroutine mit `runtime.LockOSThread`.
Eine vollständige native Transaktion bleibt auf diesem OS-Thread. Öffentliche
Aufrufe und `Close` werden serialisiert; sie dürfen aus mehreren Goroutinen kommen.
Mehrere Aufrufe bilden keine atomare Anwendungstransaktion. Den Core nicht kopieren.
`Close` gibt alle Handles frei, sammelt Zyklen und beendet den gesperrten Worker;
der Go-Laufzeitvertrag beendet dabei den OS-Thread und dessen TLS-Zustand.
Ein nicht geschlossener Core hält seinen Thread und seine Ressourcen fest.
Ein Core pro langlebiger Sitzung ist sinnvoller als ein Core pro Einzelaufruf.
Es werden keine Go-Pointer an Rust übergeben. cgo und ein C-Compiler sind erforderlich.

## Werte, Lebensdauer und Fehler

| Zweck | Swift | Go |
| --- | --- | --- |
| Werte anlegen | `core.value(argument)` | `core.Value(argument)` |
| Funktionen/Klassen | `call`, `create` | `Call`, `Create` |
| Methoden/Felder | `value.method`, `get`, `set` | `value.Method`, `Get`, `Set` |
| Native Referenz als Argument | `value.argument` | `value.Argument()` |
| Zahlen | `.number(Double)`; `value.number()` | `Number(float64)`; `value.Number()` |
| JSON-Kopie | `.json(String)`; `value.json()` | `JSON(string)`; `value.JSON()` |
| UTF-16-Codeeinheiten | `.utf16([UInt16])`; `value.utf16()` | `UTF16([]uint16)`; `value.UTF16()` |
| Unicode-Text | `.text(String)` | `Text(string)` |
| undefined | `.undefined` | `Undefined()` |
| Identität | `value.same(argument)` | `value.Same(argument)` |
| Freigabe/Sammlung/Statistik | `close`, `collect`, `stats` | `Close`, `Collect`, `Stats` |

Argumente sind bewusst explizit. Zahlen übertragen ihre binär64-Bits, einschließlich
NaN, Unendlichkeiten und negativem Nullwert. UTF-16 bewahrt auch einzelne Surrogate
und NUL. Swift-Strings und Go-UTF8-Strings sind kein Ersatz für rohe JS-Codeeinheiten;
ungültiges Go-UTF8 wird abgewiesen. Bei JSON-Kopien gelten die JS-JSON-Regeln:
große Ganzzahlen können gerundet werden, Prototypen/Identität gehen verloren,
Zyklen sind nicht darstellbar. Für Identität und zyklische Zustände Handles verwenden.

Jedes zurückgegebene Handle besitzt einen eigenen Freigabeanspruch. Aliaswerte
bleiben nach Freigabe eines anderen Handles gültig. Freigegebene und fremde Handles
werden abgewiesen. `close` eines Werts ist wiederholbar, solange sein Core offen
ist; `close` des Cores ist wiederholbar. Statistiken sind `[Handles, Graphknoten]`.

Der pointerfreie JSON-/UTF16-Transport ist auf 1.048.576 Codeeinheiten je Anfrage
und Antwort begrenzt. Seit 0.15.0 erfolgt die Übertragung blockweise (in 0.14.0 pro Einheit): dies ist keine Zero-Copy-FFI
oder Zusage für Frame-/Audio-/Grafikdaten. Die Übertragung kann zusätzliche Kopien
anlegen. Große Datenmengen und Latenzbudgets müssen separat gemessen werden.

Rust-Panics werden vor der C-Grenze abgefangen; `panic=unwind` ist vorgeschrieben.
Swift meldet `throws`, Go liefert `error`. Nach behebbaren Fehlern sind Folgeaufrufe
möglich, aber bereits erfolgte Mutationen werden nicht zurückgerollt. Der Rust-
Panic-Hook kann stderr beschreiben. OOM/Abort/native Speicherfehler sind nicht
abfangbar. Host-Callbacks, async/await-Brücken und DOM-/Browser-APIs fehlen bewusst.

## Abnahme und Plattformgrenzen

`npm run verify:swift-go` erzeugt beide Hosts aus denselben öffentlichen Fixtures,
kompiliert den echten Rust-Kern und vergleicht 48 gemeinsame Kernfälle und je 256
RNG-Ausgaben gegen JavaScript. Hinzu kommen Klassen/Aliase, Mutation, UTF-16,
Zahlengrenzen, JSON, 1.000 Zyklen, ungültige/fremde/freigegebene Werte, Größenlimits
und Folgeaufrufe nach Fehlern. Swift prüft Threadverletzungen; Go konkurrierende
Aufrufe und `Close` mit Race Detector. Das Gate unterstützt Linux/macOS sowie
Linux unter WSL über `MU_NATIVE_WSL`; Compilerpfade: `MU_NATIVE_RUSTC`, `MU_SWIFTC`,
`MU_GO`. Eine erfolgreiche Linux-Prüfung ist keine macOS-/iOS-/Windows-Abnahme.

Apple-SDKs, Codesigning, statische iOS-Einbindung, App-Lebenszyklen, echte Geräte,
weitere Architekturen und konkrete Verbraucher bleiben separat zu prüfen.
Swift-Direktausgabe und Go-Direktausgabe bleiben zukünftige, eigene Entscheidungen.

Lokaler Nachweis: Swift 6.4.4, Go 1.27.5 und Rust 1.100.0 unter Linux x64
(Ubuntu 24.04 / WSL). Beide Hosts bestanden die beschriebenen Laufzeitprüfungen;
Go zusätzlich 16 konkurrierende Goroutinen und konkurrierendes Schließen.
Die sieben öffentlichen TypeScript-Einstiege werden mit NodeNext und Bundler
geprüft, einschließlich zehn erwarteter Typfehler.

## Grundlagen

- [Swift: C-Interop](https://docs.swift.org/main/documentation/swift/c-interoperability/)
- [Swift: Modulmaps](https://docs.swift.org/main/documentation/packagemanagerdocs/modulemaps/)
- [Go: LockOSThread](https://pkg.go.dev/runtime#LockOSThread)
- [Go: cgo-Vertrag](https://pkg.go.dev/cmd/cgo)
