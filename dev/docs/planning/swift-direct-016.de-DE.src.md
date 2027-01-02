# Direkte Swift-Ausgabe – 0.16.0

Implementierter Umfang in Version 0.16.0. `target: 'swift'`
erzeugt Swift-Quelltext für annotierte Methoden mit skalaren Werten, UTF-16-Strings und Collections. Die erzeugten Funktionen
verwenden ausschließlich die mitgelieferte Swift-Laufzeit; Rust, C-ABI und ein
JavaScript-Interpreter sind dafür nicht erforderlich. Die bestehenden
`GenerateSwiftBindings`-Anbindungen bleiben ein eigenständiger Weg für größere
Rust-Kerne.

## Verwendung

```javascript
import { ConvertMethodSource, SwiftRuntimeSource } from 'gulp-mu-js2xxl';
import { copyFile, writeFile } from 'node:fs/promises';
const source = 'function(/*#double*/x)/*#double*/{return x * 2;}';
await writeFile('Generated.swift', ConvertMethodSource('Scale', source, { target: 'swift' }));
await copyFile(SwiftRuntimeSource, 'MuScalar.swift');
await writeFile('main.swift', 'print(mu_Scale(3))');
```

```sh
swiftc -swift-version 6 -O MuScalar.swift Generated.swift main.swift -o demo
./demo
# 6.0
```

Öffentliche Funktionen heißen `mu_<Methodenname>` und verwenden positionsbezogene
Argumente ohne Swift-Labels. Die öffentliche Signatur bildet `double` auf `Double`,
`int` auf `Int32`, `uint` auf `UInt32`, `bool` auf `Bool` und `void` auf `Void` ab.
Die Datei `MuScalar.swift` einmal je Swift-Modul mitkompilieren. `ConvertMethodSource`
bleibt der Einstieg; die historische `ConvertMethod`-API ist weiterhin C#-spezifisch.

## Unterstützter Umfang

- Explizit annotierte Parameter und Rückgaben; lokale Typen über vorhandene
  Annotationen/Metadaten, ansonsten `double`. Strings und Collections explizit
  annotieren; es gibt keine allgemeine dynamische Typinferenz.
- `var`, `let`, `const`, lokale Schattenbindungen, skalare Zuweisungen und
  Prä-/Postinkrement. Nicht ausgeführte var-Zuweisungen bleiben intern undefined.
- `if`, `while`, `do/while`, `for`, `break`, `continue` sowie `switch` mit
  JavaScript-Fallthrough sowie `for-of` über unterstützte Iterable. Markierte
  Schleifen und `for-in` bleiben offen.
- Zahlenarithmetik, Rest, Potenz, Vergleiche, boolesche Wahrheit, Kurzschluss
  mit `&&`, `||`, `??`, ternäre und Sequenzausdrücke.
- JavaScript-ToInt32/ToUint32, Bitoperatoren und maskierte Schiebezahlen;
  ausdrücklich geprüfte Auswertungsreihenfolge und zusammengesetzte Zuweisungen.
- Math.abs/floor/ceil/trunc/round/sign/sqrt/sin/cos/tan/atan2/pow/imul/min/max,
  Math.PI/E. Zufallsgeneratoren werden als deterministischer skalare Quellcode
  übersetzt; Math.random und implizite Hostzufallsquellen sind nicht enthalten.

Beispiel: `function(/*#double*/x)/*#double*/{return x >>> 0;}` liefert für -1
4294967295. `int`/`uint`-Speicherungen sind dagegen geprüft: Werte außerhalb des
annotierten Bereichs werden nicht stillschweigend abgeschnitten. bool verlangt
einen booleschen Wert. Verletzte Typ-/Bereichsverträge und fehlende skalare
Rückgaben beenden den Swift-Prozess; sie sind keine abfangbaren JS-Exceptions.
Nicht mit `-Ounchecked` bauen, da dieser Modus Prüfungen entfernen kann.

## UTF-16 und Collection-Vertrag

`string`, `value`, Arrays wie `int[]`/`value[]`/`int[][]`, `List<T>`, `Queue<T>`,
`Stack<T>`, `Dictionary<K,V>` (K: string/double/int/uint), `Map` und `Set` sind
zusätzlich annotierbar. Ihre öffentlichen Swift-Parameter und Rückgaben sind
`MuScalar`; die bisherigen skalaren Signaturen bleiben unverändert. `value`
ist für gemischte Inhalte gedacht. Eine typisierte Collection ist invariant:
Ein `int[]` wird nicht als `value[]` neu etikettiert. `null` ist für String- und
Collection-Referenzen zulässig; ein Zugriff darauf scheitert zur Laufzeit.

Strings werden niemals zur semantischen Bearbeitung in Swift-`String` normalisiert.
NUL, Surrogatpaare und einzelne Surrogate bleiben als UTF-16-Codeeinheiten erhalten.
Swift-Hosts konstruieren `.text([UInt16])` und lesen `.units`; eine Darstellung
als Swift-String ist eine ausdrückliche, bei einzelnen Surrogaten verlustbehaftete
Hostentscheidung. String-Länge und Indizes zählen Codeeinheiten, `for-of` und
String-Spread kombinieren dagegen gültige Surrogatpaare wie JavaScript.

```javascript
const text = 'function(/*#string*/s)/*#string*/{return s.slice(0,1);}';
const array = 'function(/*#value[]*/a)/*#value[]*/{const /*#value[]*/b=a;b.unshift(7);return b;}';
// ConvertMethodSource('FirstUnit', text, {target:'swift'})
// ConvertMethodSource('Prepend', array, {target:'swift'})
```

```swift
let unit = mu_FirstUnit(.text([0xD800, 65]))
print(unit.units) // [55296], kein Ersatzzeichen
let array = MuScalar.array([.number(3)])
let alias = mu_Prepend(array)
print(MuScalar.equal(array, alias, strict: true)) // true
print(array.get(.number(0)).number) // 7.0
```

| Bereich | Unterstützt |
|---|---|
| Strings | length, Index, charAt/charCodeAt/codePointAt/at, slice/substring, indexOf/lastIndexOf/includes/startsWith/endsWith, concat, split mit String-Trenner, trim/trimStart/trimEnd, repeat, String.fromCharCode/fromCodePoint |
| Arrays/List/Queue/Stack | Indexlesen/-schreiben, geprüfte length, Lücken und delete, push/pop/shift/unshift, slice/splice, includes/indexOf/lastIndexOf, join/concat/reverse/fill, Spread und for-of |
| Dictionaries | Datenliteral, berechnete Schlüssel, Lesen/Schreiben/Löschen, Object.keys/values/entries/hasOwn und hasOwnProperty; ganzzahlige Property-Schlüssel zuerst, sonst Einfügereihenfolge |
| Map/Set | Konstruktor aus Iterable, size, get/set beziehungsweise add, has/delete/clear, keys/values/entries und Live-Iteration mit Einfügereihenfolge und SameValueZero |
| Hilfen | Array.isArray, Array.from ohne Mappingcallback, typeof, null/undefined, Referenzgleichheit, String-Verkettung und begrenzte primitive Koerzierung |

Map/Set unterscheiden Objektidentitäten; NaN-Schlüssel sind gleich und -0 wird
als +0 gespeichert. Löschen und erneutes Einfügen hängt einen Eintrag hinten an.
Iterationen berücksichtigen Mutationen; erschöpfte Iteratoren bleiben erschöpft.
Array-Lücken bleiben von explizitem undefined unterscheidbar. Slice/Concat kopieren
die äußere Collection, enthaltene Referenzen bleiben geteilt.

Die mutable Swift-Runtime verwendet ARC und erlaubt in diesem Schritt nur
azyklische Referenzgraphen. Vor einer Speicherung werden Array-/Dictionary-/Map-/
Set- und Iterator-Verbindungen geprüft. Ein entstehender direkter oder indirekter
Zyklus wird vor der Speicherung abgewiesen; keine stille Referenzkopie und kein
unbemerkter ARC-Zyklus. Iteratoren halten ihren Ursprung bis zum Freigeben fest.
Diese Werte sind nicht thread-safe und nicht Sendable. Allgemeine Klassen,
WeakMap/WeakSet und eine Zyklusverwaltung bleiben offen.

Containeroperationen sind auf 1.048.576 Elemente/Einträge begrenzt; dieser Grenzwert
betrifft bei Map/Set auch gelöschte Iterationsplätze. Erzeugte Wiederholungen und
Verkettungen von Strings sind ebenfalls begrenzt. Ein-/Ausgabe direkt erzeugter
roher Hostwerte ist dadurch keine allgemeine Speicher-Sandbox. Map/Set/Dictionary
verwenden derzeit lineare Suche; große Zustände brauchen eine eigene Leistungsabnahme.
String-Groß-/Kleinschreibung, RegExp, replace/replaceAll, JSON, Callback-Methoden,
Property-Deskriptoren und Prototypketten sind noch nicht Teil des Vertrags.

## Grenzen und Diagnosen

Klassen, Vererbung, Prototypen, Getter/Setter, Closures, Callback-Methoden
wie map/filter/sort und freie Funktionsaufrufe,
Rekursion, async, Destrukturierung, Parameterdefaults, native Varianten und
try/catch/finally werden nicht unterstützt. Entsprechende Syntax wird mit
`SWIFT_*`-Diagnosen oder der gemeinsamen Eingabevalidierung abgewiesen. Es gibt
keinen automatischen Rückfall auf Rust oder JavaScript. Auch die
Dateiverschlüsselungs-APIs werden nicht nach Swift portiert.

### Nicht abgefangene Fehler

`throw` beendet den Swift-Prozess entsprechend dem vorhandenen Vertrag für
Laufzeitfehler. Es ist **kein abfangbarer Swift-Fehler**; die öffentliche ABI bleibt
ohne `throws`. Der Ausdruck wird einmal ausgewertet. Direkt geworfene
`Error`, `RangeError`, `TypeError`, `ReferenceError`, `SyntaxError`, `URIError`
und `EvalError` werden mit Fehlername und Meldung ausgegeben, jeweils als
Konstruktor oder Funktionsaufruf mit keinem oder einem Argument. Zusätzliche
Optionen wie `cause`, Spread-Argumente und separat konstruierte Error-Objekte
gehören nicht zu diesem begrenzten Vertrag. Gleichnamige lokale Bindungen oder
eigene Klassen werden nicht als eingebaute Fehlerkonstruktoren behandelt.

```javascript
const source = 'function(/*#int*/index)/*#int*/{if(index<0)throw new RangeError("negative index");return index;}';
const swift = ConvertMethodSource('CheckIndex', source, { target: 'swift' });
// Die Fehlerverzweigung enthält:
// MuScalar.throwError("RangeError", MuScalar.text([110,101,103,97,116,105,118,101,32,105,110,100,101,120]))
```

Bereits unterstützte Wertausdrücke können ebenfalls geworfen werden und erscheinen
als `Uncaught JavaScript throw: ...`. Die Konvertierung nach Swift-String dient
hier nur der Fehleranzeige; einzelne UTF-16-Surrogate können darin ersetzt werden.
`throw` gilt in Verzweigungen, Switch-Zweigen und Closures als beendende Anweisung.
Nachfolgende Anweisungen werden im Fehlerfall nicht ausgeführt.

`npm run verify:swift-xxl2js -- ../microXXL2JS/src/index.mjs` prüft die vollständige
`SampleBuffer`-Klasse aus dem lokal gebauten Schwesterprojekt. Beide Ausgabewege
(TypeScript über typbewahrende JS-Normalisierung sowie annotiertes JavaScript)
werden nach Swift übersetzt, kompiliert und ausgeführt. Werte, Array-Referenzen,
Getter/Setter und Konstruktorzustand werden mit JavaScript und dem unter .NET
ausgeführten C#-Original verglichen. Acht Index-/Längenfehler und zusätzliche
`throw`-Fälle laufen jeweils in eigenen Prozessen. Bericht:
`build/swift-xxl2js/report.json`. Fehlende .NET-/Swift-Toolchains führen zu einem
Fehler und werden nicht als erfolgreicher Test übersprungen.

Werte werden intern weiterhin in der Swift-Enum `MuScalar` geführt. Strings
bestehen aus `[UInt16]`; mutable Collections verweisen auf eine gemeinsame
`MuStore`-Instanz. Dies erhält Aliase und Referenzidentität, ohne Swift-Array-
Wertkopien als JavaScript-Referenzen auszugeben. Es ist kein allgemeines
JS-Objekt-/Prototypmodell.

## Lokale Abnahme

`npm run verify:swift-scalar` kompiliert den tatsächlich erzeugten Quelltext mit
Swift 6 und führt ihn gegen dieselben JavaScript-Eingaben aus. Der Gate ist auch
als Gruppe `swift-scalar` in `verify:targets` enthalten. Fehlende Compiler sind
Fehler, keine übersprungenen Erfolge. Auf Windows können `MU_NATIVE_WSL=Ubuntu`
und `MU_SWIFTC` auf einen installierten Linux-Swift-Compiler zeigen. Keine
Toolchain wird automatisch heruntergeladen oder installiert.

Der gemeinsame Numerikkorpus wird ohne Array-/Dictionary-Fälle verwendet;
zusätzlich werden Kontrollfluss, Bool, Integergrenzen und drei sfc32-Seeds mit
256 Einzelausgaben sowie je einem Lauf über 100000 Schritte geprüft. Negative
Syntaxfälle und fünf verletzte Laufzeitverträge werden separat geprüft.

Grundarithmetik, Bitoperationen, signierte Null und RNG werden bitgenau gegen
JavaScript verglichen (NaN-Nutzlasten ausgenommen). `pow` und trigonometrische
Funktionen verwenden Plattform-libm. Endliche Ergebnisse ungleich null dürfen
im Gate um höchstens 4 * Double.ulpOfOne relativ abweichen; Nullvorzeichen und
Sonderwerte werden weiterhin exakt geprüft. Das ist keine Garantie bitidentischer
plattformübergreifender Replays. Geeignete deterministische Spielkernverträge
müssen vor einem solchen Einsatz gesondert festgelegt werden.

Zusätzlich kompiliert `npm run verify:swift-collections` String-/Collection-Fälle
und vergleicht rohe Codeeinheiten, Zahlenbits, Array-Lücken, Einfügereihenfolge
und Referenzidentität mit JavaScript. Negative Typ-/Längen-/Zyklusfälle und
1000 ARC-Lebensdauerprüfungen laufen separat. Beide Gates sind im gemeinsamen
Zielrunner enthalten (`swift-scalar`, `swift-collections`).

Abnahme mit Swift 6 unter Linux/WSL. macOS-/iOS-Geräte, Apple-SDKs,
UI-Integration, vollständige Sprachparität und reale Spiele sind nicht abgenommen.

Sprachreferenzen: [Swift-Operatoren](https://docs.swift.org/swift-book/documentation/the-swift-programming-language/advancedoperators/)
und [Swift-Kontrollfluss](https://docs.swift.org/swift-book/documentation/the-swift-programming-language/controlflow/).
