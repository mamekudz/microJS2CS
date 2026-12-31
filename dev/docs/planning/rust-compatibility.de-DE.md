> Erweiterung 0.9.0: [Sprachformen, Klassenvorbereitung und Abnahme](rust-language-090.de-DE.md). Der nachfolgende Stand 0.6.0 beschreibt die bisherige Basis; dessen allgemeiner Closure-Ausschluss wird nur für die dort dokumentierten synchronen Prädikate erweitert.

# Rust und WebAssembly: Methoden, Klassen und Collections

Stand: 26.12.2026, Version 0.6.0.
Der übernommene Umfang ist der annotierte Methoden-/Klassenvertrag von
`ConvertMethodSource` und `ConvertClass`. Das ist weiterhin ein begrenzter
JavaScript-Konverter, keine vollständige ECMAScript-Laufzeit. Der historische
`ConvertMethod`-Parser bleibt eine C#-API.

## Implementierter Umfang

| Bereich | Rust und Wasm | Abnahme |
| --- | --- | --- |
| Zahlen und boolesche Werte | `double`, `float`, `int`, `uint`, `long`, `ulong`, `bool`; Number-Arithmetik vor geprüfter Speicherung | Gesamter bestehender Numerikkorpus, 5.847 Werte plus neun Fehlergrenzen je Ziel |
| Kontrollfluss | `var`, `let`, `const`, Blöcke, if/else, for/while/do, switch mit Fallthrough, break/continue, Rückgabe | JS-Vergleich; Continue führt for-Update bzw. do-Test aus |
| Zuweisungen | Einfache und zusammengesetzte Zuweisungen, Prä-/Postinkremente; Variablen und Collection-/Feldziele | Linke Referenz und alter Wert vor RHS, jede Seite einmal |
| Bitoperationen | `&`, `\|`, `^`, `~`, `<<`, `>>`, `>>>`, zugehörige Zuweisungen; JS-ToInt32 und maskierte Shiftweiten | sfc32, NaN, Unendlich, große Werte, Seiteneffekte |
| Math | sqrt, round, abs, floor, ceil, trunc, sign, min/max, sin/cos/tan, pow; zusätzlich PI, clz32, isFinite | Rundung, ±0 und NaN geprüft; transzendente Funktionen sind keine plattformweite Bitgleichheitszusage |
| Strings | UTF-16-Codeeinheiten, Länge, Index, Gleichheit und Verkettung | Einschließlich einzelner Surrogates und Nullzeichen |
| Collections | Arrays, verschachtelte Arrays, List, Dictionary, Queue, Stack; Parameter, Rückgaben, Aliase, Null, Neubindung | 51 bestehende Referenzfälle je Ziel gegen JS |
| Collection-Operationen | Länge, Indexlesen/-schreiben, push, pop/shift, indexOf/removeAt, clear-Marker, Dictionary contains/delete/Schlüsselschleife | Typisierte Speichergrenzen; leere Queue/Stack und ungültige Indizes sind Fehler |
| Klassen | Konstruktoren, Instanz-/statische Felder und Methoden, gebundene Delegates, Standardargumente, µVary-Komposition und Dispatch | Diamond-Komposition, Modellwechsel, Callback, zwei isolierte Instanzen und Lebensdauer |
| Quellen | Text-API, annotated-v1/structured-v1, methodengenaue Provenienz, targetMethods und Bibliotheksquellen | Bestehende Quellenprüfung bleibt erhalten |
| Zielblöcke | RUST; bei Wasm RUST und WASM; ONLY/NEVER ANY/ALL | Rust-Block wird wörtlich übernommen; fehlende Rust-Alternative zu fremdem nativen Code wird diagnostiziert |

Die schnellen skalaren Methoden bleiben auf der gebundenen IR. Der erweiterte
Kompatibilitätspfad bindet den annotierten AST und verwendet eine mitgelieferte
Referenzwert-Laufzeit. Er behauptet keine vollständige Migration der Klassen in
die skalare IR und keine abgeschlossene Escape-/Ownership-Analyse.

## Erzeugen und ausführen

```javascript
import {copyFileSync, writeFileSync} from 'node:fs';
import {ConvertMethodSource, RustRuntimeSource} from 'gulp-mu-js2xxl';

const source = 'function(/*#int[]*/a)/*#int*/{a[0]+=1;return a[0];}';
copyFileSync(RustRuntimeSource, 'mu_js_runtime.rs');
for (const target of ['rust', 'wasm']) {
    const code = ConvertMethodSource('Next', source, {
        target, rustCompatibility: true
    });
    writeFileSync(target + '.rs', 'include!("mu_js_runtime.rs");\n' + code);
}
```

```sh
rustc --edition=2024 -Dwarnings -C opt-level=2 --crate-type rlib rust.rs
rustc --edition=2024 -Dwarnings -C opt-level=2 --target wasm32-unknown-unknown --crate-type cdylib wasm.rs -o module.wasm
```

Die Toolchain und das Ziel müssen bereits installiert sein. Der Konverter
startet keinen Compiler und liefert für beide Ziele **Rust-Quelltext**.
`RustRuntimeSource` ist ein zusätzlicher öffentlicher Datei-URL-Export; die sechs
bisherigen Exporte und die Text-API bleiben erhalten. Die Laufzeit einmal pro
Crate einbinden. Cargo-Abhängigkeiten sind nicht nötig.

Für eine zusammengehörige Gruppe aufrufender Methoden **alle** mit
`rustCompatibility: true` übersetzen. So bestehen einheitlich die internen
`mu_Name_value(mu_this, Vec<Value>)`-Aufrufgrenzen, auch bei ansonsten rein
skalaren Hilfsmethoden. `ConvertClass` macht dies automatisch. Ein einzelner
skalarer IR-Aufruf ohne diese Option bleibt wie bisher ohne Laufzeitdatei nutzbar.

## Native Rust-API und Klassen

Numerische Parameter und Ergebnisse verwenden Rust-Primitivtypen, bool verwendet
`bool`. Referenzen und Strings verwenden `mu_js::Value`; `.clone()` kopiert den
Handle, nicht die referenzierten Daten. Änderungen eines Alias bleiben sichtbar;
Neubindung eines Parameters ersetzt die Variable beim Aufrufer nicht.

Eine Klasse `Holder` erzeugt `mu_Holder_new(...)`,
`mu_Holder_new_value(Vec<Value>)`, `mu_Holder_statics()` und
`mu_Holder_Method(receiver, ...)`. Der zusätzliche Struct `Holder` hält
`value: mu_js::Value` und bietet `call(name, args)`. Instanzfelder sind über
`Value::get/set` erreichbar. Der C#-/C++-ABI wird nicht geändert.

Die durch µVary bereits aufgelöste Komposition wird übernommen; Rust erfindet
keine Mehrfachvererbung. Bibliotheken und `targetMethods` müssen wie bei C#/C++
passende annotierte Quellen liefern. Zielabhängig ausgelassene Felder können aus
einem WJS-Artefakt weiterhin nicht rekonstruiert werden.

Gebundene Methoden behalten ihren Empfänger, wenn der Callback den Aufruf
verlässt. Auf dem eigenen Empfänger gespeicherte Methoden erzeugen intern keinen
Selbstzyklus; das Lesen liefert wieder einen besitzenden Callback. Ein nativer
Lebensdauertest prüft sowohl die verzögerte Freigabe als auch die endgültige
Freigabe. Beliebige vom Anwender aufgebaute Referenzzyklen müssen wie beim
C++-Referenzvertrag explizit aufgelöst werden; es gibt keinen Tracing-GC.

## Wasm-ABI und Ownership

Primitive Zahlen werden direkt übergeben, bool als i32 (0=false, sonst true).
`long`/`ulong` verwenden i64 und damit BigInt an der JS-Wasm-Grenze; innerhalb der
übersetzten Logik bleibt die gemeinsame Number-Semantik mit deren Genauigkeit.
Strings, Collections, Objekte und Callbacks verwenden **u32-Handles**. 0 ist kein
gültiger Handle. Null erzeugt `mu_null_new()`.

```javascript
import {readFileSync} from 'node:fs';
const {instance} = await WebAssembly.instantiate(readFileSync('module.wasm'), {});
const e = instance.exports;
const type = e.mu_text_new();
for (const c of 'int[]') e.mu_text_append(type, c.charCodeAt(0));
const array = e.mu_sequence_new(type);
const zero = e.mu_number_new(0);
e.mu_value_push(array, zero);
console.log(e.mu_Next(array)); // 1; derselbe Arrayzustand ist jetzt verändert
for (const h of [zero, array, type]) e.mu_handle_release(h);
```

| Exportgruppe | Vertrag |
| --- | --- |
| `mu_number_new/get`, `mu_bool_new/get`, `mu_null_new` | Wert als Handle erzeugen bzw. auslesen |
| `mu_text_new/append/unit` | UTF-16-Text erzeugen; append nimmt eine Codeeinheit 0…65535; unit liest eine Codeeinheit |
| `mu_sequence_new`, `mu_dictionary_new`, `mu_object_new` | Typname als Texthandle; zunächst leere Collection bzw. Objekt |
| `mu_value_get/set/push/length/same` | get liefert einen neuen besitzenden Handle; set/push behalten den Wert intern; same prüft Werte bzw. Referenzidentität |
| `mu_value_clear/contains/remove/pop` | Collectionoperationen; pop bekommt zusätzlich front=0/1 und liefert einen besitzenden Handle |
| `mu_value_call` | Callable-Handle und Argument-Sequence (`value[]`); Ergebnis als besitzender Handle |
| `mu_handle_clone/release` | Neuer Besitz-Handle bzw. genau einmal freigeben; andere Aliase bleiben gültig |
| `mu_Class_new`, `mu_Class_Method`, `mu_Class_static_fields` | Konstruktor, Methoden und statischer Feldhandle einer erzeugten Klasse |

IDs werden nicht wiederverwendet. Freigegebene Einträge werden aus der Tabelle
entfernt, sodass nicht alle historischen Werte im Speicher bleiben. Nach
Erschöpfung des u32-ID-Raums wird abgebrochen, nicht eine alte ID wiederbelebt.
Ungültige/freigegebene Handles, falsche Werttypen, unzulässige Integer/Indizes und
ein nicht behandeltes `throw` ergeben einen Wasm-Trap. Eine so abgebrochene Instanz
nicht weiterverwenden. Natives Rust verwendet für diese Fehler Panics; der Host
kann sie mit Unwind-Build und `catch_unwind` an seiner Grenze behandeln.

## Native Erweiterungen und Grenzen

RUST-Blöcke arbeiten im Kompatibilitätspfad mit `mu_js::Value`. Sichtbare lokale
Namen werden für den Block bereitgestellt, Änderungen danach geprüft
zurückgeschrieben. Ein nativer Return lautet etwa
`return mu_js::number(x.number() * 2.0);`. `mu_this` und `mu_args` stehen intern
bereit. Die Rust-Sondernamen self/Self/super/crate werden nicht als lokale Aliase
erzeugt. Native Blöcke sind explizite Zielimplementierungen, keine automatisch
nachgewiesene JS-Äquivalenz.

Externe Dienste stellt der Anwender bereit: `rustFunctions` ordnet einen JS-Namen
einer Rust-Funktion mit `(Value, Vec<Value>) -> Value` zu; `rustConstructors` nutzt
`Vec<Value> -> Value`, `rustGlobals` liefert Rust-Ausdrücke mit Value-Ergebnis.
`rustTypes` kann logische Typaliase auf unterstützte annotierte Typnamen abbilden.
Native Rust-Callbacks entstehen mit `Value::function`. Es gibt keinen
automatischen Browser-/DOM-/Unity-/Reflection-Adapter und keine automatische
Übergabe beliebiger JavaScript-Funktionen durch die Wasm-Grenze.

Nicht zum bisherigen gemeinsamen Methodenvertrag gehören allgemeine Closures,
Async/Promises, ESM-Modulgraphen, dynamische Prototypänderungen, Sparse Arrays,
beliebige JS-Properties an Arrays und allgemeine try/catch/finally-Semantik.
Diese werden durch die Erweiterung nicht als unterstützt ausgegeben. Arrays und
Listen verlangen nichtnegative ganzzahlige Int32-Indizes; keine stille
Bruchabschneidung. Explizite numerische Casts sind dagegen eine deklarierte
Konvertierung. Rechteckige `T[,]`-Parameter verwenden geprüfte gleich breite
Zeilen; allgemeine Tensoren werden nicht zugesagt.

Die Referenzlaufzeit ist für einen Thread ausgelegt. Sie hält während eines
Methoden-/Callback-Aufrufs keine RefCell-Ausleihe offen. Performance, browser-
spezifische Grenzen, Apple/ARM, Unity/IL2CPP und echte Spielintegration sind
weiterhin eigene Abnahmen. Die meisten Math-Transzendenten verwenden die
Hostbibliothek; sie ersetzen kein versioniertes deterministisches Rechenprofil.

## Reproduzierbare Abnahme

`npm run verify:rust-all` führt sechs unabhängige Gates aus:

- `verify-rust-wasm.mjs`: 3.017.822 Vergleiche je Ziel, davon 3 × 1 Mio. skalare
  sfc32-Ausgaben, plus vier boolesche Wasm-ABI-Fälle.
- `verify-rust-collections.mjs`: die 51 vorhandenen Collection-Referenzfälle.
- `verify-rust-classes.mjs`: JS-Referenz und native/Wasm-Klassenkomposition,
  Standardargumente, Dispatch, Aliasparameter, isolierte Instanzen und Callback-Lebensdauer.
- `verify-rust-compat.mjs`: 26 weitere JS-Vergleiche zu switch, Reihenfolge,
  Queue/Stack, UTF-16, Zielblöcken und Defaultparametern.
- `verify-rust-numeric.mjs`: alle 5.847 bestehenden Numerikfälle, zusätzlich neun
  geprüfte Fehlergrenzen je Ziel.
- `verify-rust-interop.mjs`: weitere 3 × 1 Mio. sfc32-Ausgaben je Ziel, diesmal mit
  gemeinsam verändertem `int[]`; Wasm-Hostübergaben, Handles und sieben Negativfälle.

Beide sfc32-Formen ergeben zusammen **sechs Millionen gleiche Ausgaben je Ziel**.
Vergleiche unterscheiden ±0; NaN-Payloads sind keine zugesagte Identität. Gates
kompilieren den tatsächlich erzeugten Code mit rustc, Edition 2024, Optimierung
2 und Warnungen als Fehler. Zulässige unbenutzte/unerreichbare Generatorstellen
haben gezielte Lint-Ausnahmen. Rust-Windows x64 und WebAssembly in Node sind
abgenommen; ein erfolgreicher Node-Lauf ist keine Browserabnahme.
Quellen, Binärdateien und `acceptance.json` liegen unter `build/rust-*`.

Bereinigter Release-Checkout: **371 Tests bestanden** (einschließlich vier neuer Klassenargument-Regressionen). Die C#-/C++-Numerikabnahme
wurde ebenfalls wiederholt: je **3.005.849** Ergebnisse passend zu JavaScript in
.NET, MSVC und GCC; GCC mit UBSan. Clang ist in der Prüfumgebung nicht installiert.
Der gepackte Stand wird zusätzlich in einem frischen Anwenderprojekt installiert
und mit sämtlichen Rust-/Wasm-Gates geprüft. Version 0.6.0 erhält ein eigenes Archiv; veröffentlichte ältere Archive bleiben unverändert.
