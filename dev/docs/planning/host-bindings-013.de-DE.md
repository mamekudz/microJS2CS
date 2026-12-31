# Kotlin-/Python-Anbindungen und TypeScript-Deklarationen in 0.13.0

Implementiert und geprüft in Version 0.13.0. Der neue Node-Einstieg
`gulp-mu-js2xxl/bindings` liefert Quelltexte, startet aber keine Compiler, legt keine
Dateien an und installiert keine Toolchains. Die bestehenden Konverter-/Paket-APIs
bleiben erhalten. Die Generatoren sind keine zusätzlichen JS-Zielsprachen:
`target: 'kotlin'`, `'python'` oder `'typescript'` bleiben ungültig. Auch TypeScript
als Eingabe ist nicht implementiert.

## Gemeinsames Manifest

```js
import { PrepareClassArtifact } from 'gulp-mu-js2xxl/class';
import { GenerateJvmBindings, GeneratePythonBindings } from 'gulp-mu-js2xxl/bindings';

const manifest = {
    methods: {
        Add: 'function(/*#double*/a, /*#double*/b)/*#double*/ { return a + b; }'
    },
    classes: [PrepareClassArtifact(
        'class Counter { constructor(/*#double*/value) { this.value=value; } ' +
        'Add(/*#double*/delta)/*#double*/ { this.value+=delta; return this.value; } }',
        { types: { value: 'double' } })]
};
```

`methods` ordnet öffentlichen Namen annotierte JS-Quellen oder strukturierte
Quellartefakte zu; `classes` enthält vorbereitete/komponierte Klassenartefakte.
`options` reicht bestehende Konverteroptionen weiter. Der Generator bestimmt
target und interne Wrappernamen selbst; Überschreibungen werden abgewiesen.
Namen müssen mit einem ASCII-Buchstaben beginnen und danach nur Buchstaben,
Ziffern oder Unterstriche enthalten, eindeutig über Methoden/Klassen hinweg.
Hostausdrücke/native Zielblöcke sind vertrauenswürdiger Buildcode, keine Sandbox.
Pro Ziel gilt weiterhin dessen eigener Sprachvertrag.

## Kotlin/JVM über Java

```js
import { writeFileSync } from 'node:fs';
const jvm = GenerateJvmBindings({
    ...manifest, className: 'GeneratedCore', packageName: 'example.generated'
});
writeFileSync('GeneratedCore.java', jvm.javaSource);
writeFileSync('MuJs.java', jvm.runtimeJavaSource);
writeFileSync('GeneratedCoreKotlin.kt', jvm.kotlinSource);
```

Das Ergebnis enthält `className`, `javaSource`, `kotlinSource`,
`runtimeJavaSource` und die unveränderte Runtime-URL `runtimeSource`.
Bei packageName unbedingt runtimeJavaSource verwenden: dieser Text enthält die
passende package-Zeile. Ohne packageName wird das Default-Package verwendet.
Der Klassenname beginnt mit einem ASCII-Großbuchstaben. Paketsegmente verwenden
kleine ASCII-Buchstaben, Ziffern und Unterstriche; reservierte Sprachwörter sind
ausgeschlossen. Generierte Methoden, Klassenfabriken und MuJs müssen zusammen
aus derselben Paketversion gebaut werden.

```kotlin
import example.generated.GeneratedCoreKotlin
import example.generated.MuJs

fun main() {
    check(GeneratedCoreKotlin.call("Add", MuJs.number(2.0), MuJs.number(3.0)).number() == 5.0)
    val state = GeneratedCoreKotlin.create("Counter", MuJs.number(3.0))
    check(GeneratedCoreKotlin.method(state, "Add", MuJs.number(4.0)).number() == 7.0)
}
```

```sh
javac --release 17 -d classes MuJs.java GeneratedCore.java
kotlinc -jvm-target 17 -classpath classes -d classes GeneratedCoreKotlin.kt Main.kt
kotlin -classpath classes MainKt
```

Die Fassade hat call(name, vararg args), create(name, vararg args) und
method(owner, name, vararg args). MuJs.Value wird direkt weitergereicht: Klassen,
Collections, Aliase und Java-Callbacks behalten Identität. Primitive Werte werden
explizit über MuJs.number/text/sequence usw. erstellt; Kotlin null ist kein Ersatz
für MuJs.NULL oder MuJs.UNDEFINED. Java-Ausnahmen laufen als JVM-Ausnahmen zum
Aufrufer. Zustandsoperationen bleiben synchron und auf einem Thread; keine
automatische Coroutine-/Multithread-Synchronisation. Kotlin Native, Kotlin/JS,
Android und Geräteintegration sind durch diesen JVM-Test nicht abgenommen.

Die Anbindung nutzt die reguläre [Kotlin-Java-Interop](https://kotlinlang.org/docs/java-interop.html).

## Python über einen nativen Rust-Kern

```js
const native = GeneratePythonBindings(manifest);
writeFileSync('core.rs', native.rustSource);
writeFileSync('mu_native.py', native.pythonSource);
```

Das Ergebnis enthält rustSource (inklusive Runtime und C-ABI), pythonSource und
abiVersion: 1. Standardoptionen sind rustCompatibility/rustClosures/
rustDynamicValues: true; die letzten beiden können über options geändert werden.
Es wird kein JavaScript in Python ausgewertet. Rust-Hostbindungen müssen bei
Verwendung zusätzlich vom Anwender im Build bereitgestellt werden.

```sh
rustc --edition=2024 --crate-type cdylib -C panic=unwind -C opt-level=2 core.rs -o core.dll
```

Der Befehl zeigt Windows; Linux verwendet üblicherweise libcore.so, macOS
libcore.dylib und jeweils eine passende native Rust-Toolchain. Nur Windows x64 ist
hier tatsächlich abgenommen. Es wird kein Binärpaket/Wheel veröffentlicht.
`panic=abort` wird ausdrücklich beim Kompilieren abgewiesen.

```python
from mu_native import NativeCore

with NativeCore("./core.dll") as core:
    with core.call("Add", 2, 3) as result:
        assert result.number() == 5
    with core.create("Counter", 3) as state:
        with state.method("Add", 4) as result:
            assert result.number() == 7
```

Python 3.10+ nutzt ausschließlich Standardbibliotheken, insbesondere
[ctypes.CDLL](https://docs.python.org/3/library/ctypes.html). Die native Bibliothek
wird über einen expliziten Pfad geladen und auf ABI-Version 1 geprüft. Das ist
vertrauenswürdiger nativer Code. Es gibt keine automatische Bibliothekssuche,
Installation oder Ausführung fremder heruntergeladener Kerne.

NativeCore bietet value, call, create, collect, stats und close. NativeValue bietet
method, get, set, same, number, to_json, to_python und close. Alle zurückgegebenen
NativeValue-Objekte besitzen ein eigenes natives Handle. Context-Manager oder
close verwenden; core.close gibt auch noch offene eigene Handles frei. Es gibt
keine vom Python-Finalizer abhängige Freigabe und kein erzwungenes DLL-Unload.
Neue Handles werden nicht wiederverwendet; freigegebene IDs und fremde Core-Werte
werden abgewiesen. Ein Alias bleibt bis zu seiner eigenen Freigabe nutzbar.

Die Instanz ist an ihren Erzeugerthread gebunden. Aufrufe von anderen Threads
werden vor der FFI abgewiesen. Mehrere Clients derselben Bibliothek auf demselben
Thread teilen native Bibliotheks-/Globalzustände; ihre gehaltenen Handles werden
getrennt verwaltet. stats liefert den bibliotheks-/threadweiten Bestand, keine
Byte- oder Prozess-Heapmessung. Benötigte harte Isolation verlangt getrennte
Prozesse. Es gibt keine Python-Callbacks in den Rust-Kern und keine reentranten
Python-Aufrufe während eines nativen Aufrufs.

### Daten, Fehler und Lebensdauer

Ein NativeValue-Argument erhält die native Referenzidentität. Python-Listen und
String-Key-Dictionaries werden dagegen als JSON-Daten kopiert; keine implizite
Rückmutation des Python-Objekts. Zyklische Eingabedaten, nicht unterstützte Typen
und Ganzzahlen außerhalb ±(2^53−1) werden abgewiesen. Python-float als direktes
Argument und number() verwenden eine binär64-genaue Bitdarstellung, einschließlich
NaN, Infinity und negativer Null. UNDEFINED ist ein expliziter Sentinel.
Verschachtelte JSON-Kopien enthalten nur endliche Zahlen. Native Zyklen entstehen
bei Bedarf durch set mit vorhandenen NativeValue-Referenzen.

to_json und to_python sind ausdrücklich JSON-Snapshots: normale JSON-Verluste
(z. B. nonfinite Zahlen, undefined und Methoden) gelten; Zyklen werden abgewiesen.
Bei vollständigem Zustandserhalt native Handles verwenden. UTF-16 einschließlich
ungepaarter Surrogate wird im Transport erhalten. Die Grenze liegt bei 1.048.576
UTF-16-Einheiten pro Request/Response; JSON-Eingabekopien in Python haben Tiefe128.
Der pointerfreie Transport ruft pro UTF-16-Einheit eine kleine FFI-Funktion auf.
Er ist ein überprüfbarer funktionaler Einstieg, keine Zusage für schnelle große
Assets oder frameweise Massendaten. Aufrufe sinnvoll bündeln und Anwendung messen.

Prüffehler und abgefangene Rust-Panics werden zu NativeError; danach sind weitere
Aufrufe möglich. Mutationen werden nicht zurückgerollt: nach einem Fehler kann
ein Spielzustand fachlich beschädigt sein und muss gegebenenfalls verworfen werden.
Der normale Rust-Panic-Hook kann zusätzlich stderr beschreiben; er wird nicht
prozessweit umgestellt. Abort, OOM, fremde native Speicherfehler und Prozessexit
sind keine behandelbaren JS-Ausnahmen. Die Fehlergrenze verwendet
[catch_unwind vor der C-ABI](https://doc.rust-lang.org/std/panic/fn.catch_unwind.html).

release/close löst kooperative Zyklusbereinigung aus; collect ist zusätzlich
explizit verfügbar. Lebende native Handles erhalten erreichbare Werte. Die
Runtime-Grenzen aus 0.12.0 gelten weiter; undurchsichtige native Captures werden
nicht automatisch zu verfolgbaren Referenzen. Java-GC und Rust-Zyklusbereinigung
sind unterschiedliche Lebensdauermodelle.

## TypeScript-Deklarationen

Alle sieben öffentlichen Einstiege (`.`, `/class`, `/reference`, `/bindings`,
`/package`, `/node`, `/browser`) erhalten .d.mts-Dateien und einen types-Zweig
in package.json exports. ESM-Laufzeitpfade und die bisherigen Haupt-Exporte
bleiben unverändert. TypeScript ist nur eine Entwicklungsabhängigkeit.

```ts
import { ConvertMethodSource, type ConvertOptions } from 'gulp-mu-js2xxl';
import { LoadBytes } from 'gulp-mu-js2xxl/browser';
const options: ConvertOptions = { target: 'wasm', rustCompatibility: true };
const rust: string = ConvertMethodSource('Add',
    'function(/*#double*/a,/*#double*/b)/*#double*/{return a+b;}', options);
const data = await LoadBytes(new Uint8Array([1]), { policy: 'allow-plaintext' });
if (data.encrypted) console.log(data.metadata.packageId);
else console.log(data.metadata); // null
```

Geprüft mit strict, ES2022+DOM, NodeNext und Bundler; keine CommonJS-Deklarationen.
URL, Web Crypto, Fetch und AbortSignal benötigen passende Plattformtypen, im Gate
aus lib DOM. Headerinspektion liefert authenticated:false, entschlüsselte Pakete
authenticated:true; LoadBytes besitzt eine diskriminierte Klartext/verschlüsselt-
Union. Typdeklarationen ersetzen weder Laufzeitprüfung noch die engen
Konverter-Syntaxverträge. [Exports-Typauflösung](https://www.typescriptlang.org/docs/handbook/modules/reference.html#packagejson-exports).

## Abnahme

`npm run verify:bindings` verlangt MU_JAVA_HOME (oder JAVA_HOME), MU_KOTLIN_HOME,
rustc und Python (optional MU_PYTHON). Fehlende Compiler führen zu einem Fehler,
nicht zu übersprungenen Erfolgsmeldungen. Das Gate kompiliert und startet Kotlin,
Java und eine native Rust-Bibliothek mit Python-Verbraucher. Je Host48 gemeinsame
Kernfälle und256 RNG-Ausgaben gegen JavaScript, zusätzlich Klassen, Mutationen,
Aliase, Unicode, numerische Sonderwerte, Fehler und Python-Thread-/Handlegrenzen.
Python gibt1000 zyklische Zustände bis zum Ausgangsbestand frei.

`npm run verify:types` prüft alle sieben öffentlichen Einstiege einschließlich
acht bewusst ungültiger API-Aufrufe und beider Auflösungsarten. Beide Gates auch
aus einer frischen lokalen Paketinstallation ausführen. Kotlin/JVM und Python
erben nicht automatisch sämtliche Fähigkeiten des jeweils anderen Backends.
Verschlüsselungs-APIs bleiben Node-/Browser-APIs; dieser Ausbau portiert keine
Kryptografie nach Python/JVM. Spiele und deren Browser-/Mobilgeräteabnahme bleiben
außerhalb dieses Auftrags.
