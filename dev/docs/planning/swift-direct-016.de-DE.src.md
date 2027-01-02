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
Für RegExp und Callbacks gelten die jeweiligen Erweiterungen. Eigenschaftsdeskriptoren
und Prototypketten sind weiter unten beschrieben. Allgemeine Unicode-Fallumwandlung,
replaceAll und JSON gehören nicht zum ursprünglichen Collection-Umfang.

## Grenzen und Diagnosen

Die späteren Klassen-, Closure-, Protokoll- und RegExp-Erweiterungen haben eigene
Verträge. Rekursion, async, destrukturierte Funktionsparameter, Parameterdefaults und native
Varianten gehören weiterhin nicht zum hier beschriebenen Skalarvertrag. Entsprechende Syntax wird mit
`SWIFT_*`-Diagnosen oder der gemeinsamen Eingabevalidierung abgewiesen. Es gibt
keinen automatischen Rückfall auf Rust oder JavaScript. Auch die
Dateiverschlüsselungs-APIs werden nicht nach Swift portiert.

### Optionale Zugriffe und logische Zuweisungen

`?.`, `?.[key]` und `?.(args)` brechen die zusammenhängende Kette bei
`null` oder `undefined` ab. Der verbliebene Ausdruck einschließlich berechneter
Schlüssel und Argumente entfällt. Klammern können die Kette beenden. Der Aufruf
`obj.fn?.()` behält `obj` als Empfänger. `delete obj?.key` liefert bei fehlendem
Empfänger `true`.

`??=`, `&&=` und `||=` lesen die linke Seite einmal. Rechte Seite und
Schreibzugriff erfolgen nur bei erfüllter Bedingung. Bei einem Objektschlüssel
kann JavaScript die Umwandlung in einen Eigenschaftsschlüssel sowohl beim
Lesen als auch beim Schreiben verlangen.

```javascript
function ReadScore() /*#int*/ {
    const /*#value*/ state = {rows: [{score: 0}]};
    const /*#value*/ row = state?.rows?.[0];
    row.score ??= 10;
    return row.score;
}
```

Der vorhandene Wert 0 bleibt erhalten. Bei `||=` würde er durch 10 ersetzt.

### Objektkopien und Destrukturierung

`Object.assign(target, ...sources)` schreibt in das Ziel und kann dessen
Setter aufrufen. Objekt-Spread erzeugt eine flache Kopie mit eigenen
Dateneigenschaften. Beide Wege lesen aufzählbare eigene String- und
Symbolschlüssel in Reihenfolge und überspringen `null` und `undefined`
als Quellen. Spätere Eigenschaften können frühere Werte ersetzen.

```javascript
function Total() /*#int*/ {
    const /*#value*/ source = {score: 7, bonus: 3};
    const {score: points = 0, ...rest} = source;
    const /*#value*/ copy = {...rest, points};
    let /*#int*/ sum = 0;
    for (const [key, value] of Object.entries(copy)) sum += value;
    return sum;
}
```

Objekt- und Arraymuster funktionieren in Deklarationen, Zuweisungen und
`for...of` mit deklarierter Schleifenbindung. Verschachtelte Muster,
berechnete Schlüssel, Lücken, Standardwerte und Restbindungen verwenden
dieselben Regeln wie bei `catch`.

### Abfangbare Fehler und finally

Das Swift-Backend unterstützt synchrones `throw`, `try/catch`, `try/finally`
und `try/catch/finally`, auch verschachtelt. `catch` funktioniert ohne Bindung,
mit einem Bezeichner oder mit verschachtelten Objekt- und Arraymustern.
Der geworfene Wert wird nur einmal ausgewertet und einschließlich Referenzidentität erhalten. Fehler
werden durch Methoden, Getter/Setter, Konstruktoren und Laufzeit-Callbacks bis
zum passenden Handler weitergereicht. Nachfolgende Anweisungen werden im
Fehlerfall nicht ausgeführt.

`finally` läuft bei normalem Ende, Fehlern, Rückgaben und Schleifenabbrüchen.
Eine Rückgabe, ein Fehler oder ein Abbruch aus `finally` ersetzt den vorherigen
Abschluss. Ohne solchen Ersatz bleibt beispielsweise der vor `finally`
ausgewertete Rückgabewert erhalten. Das Backend speichert dafür die Abschlussart
und das Sprungziel. Auch `break label` und `continue label` durchlaufen alle
betroffenen `finally`-Blöcke.

Bei `catch ({message: text = "Fehler"})` greift der Standardwert nur für
`undefined`. Berechnete Schlüssel werden in Quellreihenfolge ausgewertet.
Arraymuster wie `catch ([first, , ...rest])` nutzen das Iteratorprotokoll
und schließen einen vorzeitig verlassenen Iterator. Schlägt die Bindung
selbst fehl, überspringt die Ausführung den Handler und führt das zugehörige
`finally` aus. Das Restobjekt in `catch ({message, ...other})` enthält die übrigen
eigenen, aufzählbaren Eigenschaften einschließlich Symbolschlüsseln.
Berechnete Ausschlüsse werden einmal ausgewertet. Das Restobjekt ist eine
flache Kopie, enthaltene Objektreferenzen bleiben erhalten.

#### Standardfehler und Prototypen

`Error`, `RangeError`, `TypeError`, `ReferenceError`, `SyntaxError`, `URIError`,
`EvalError` und `AggregateError` unterstützen den Aufruf mit und ohne `new`,
auch mit Spread-Argumenten. Ein eigener Klassenname oder lokaler Bezeichner
hat Vorrang vor dem eingebauten Konstruktor. `AggregateError` kopiert das
übergebene Iterable in ein eigenes Array `errors`.

`name` und die leere Standardmeldung stammen vom Prototyp. Eine explizite
Meldung außer `undefined` erzeugt eine eigene, nicht aufzählbare Eigenschaft
`message`. Die Option `cause` wird bei vorhandenem Schlüssel auch für
`undefined` übernommen. `message`, `cause` und `errors` erscheinen deshalb
weder in `Object.keys` noch im Restobjekt. Eine per Zuweisung hinzugefügte
Eigenschaft wie `code` wird dagegen kopiert.

```javascript
function ReadCode() /*#int*/ {
    const /*#value*/ e = new SyntaxError("invalid input", {cause: 7});
    e.code = 42;
    try { throw e; }
    catch ({message, cause, ...other}) {
        return message === "invalid input" && cause === 7 ? other.code : 0;
    }
}
```

Die Prototypkette unterstützt `instanceof`, `constructor`, `isPrototypeOf`,
`Object.getPrototypeOf` und eigene Klassen mit `extends SyntaxError` oder
einer anderen Standardfehlerbasis. `Error.prototype.toString` liest zuerst
`name`, dann `message`. Auch leere Namen, überschriebene Werte und der
generische Aufruf mit `.call` werden berücksichtigt. Strings bleiben als
UTF-16-Codeeinheiten erhalten. Die Fehlerkennung für den Objekt-Tag
`[object Error]` ist unabhängig von der sichtbaren Eigenschaft `name`.

#### Prototypen und Eigenschaftsdeskriptoren

Für gewöhnliche Objekte unterstützt das Swift-Ziel `Object.create` mit einer
optionalen Deskriptortabelle sowie `getPrototypeOf` und `setPrototypeOf`
über `Object` und `Reflect`. Ein Wechsel des Prototyps beeinflusst geerbte
Eigenschaften, `instanceof` und die Suche nach Methoden und Eigenschaften
über `super`. Die Initialisierung durch `super()` bleibt an die vorbereitete
Basisklasse gebunden.

```javascript
function ReadValue() /*#int*/ {
    const /*#value*/ base = {};
    Object.defineProperty(base, "twice", {
        get() { return this.value * 2; },
        configurable: true
    });
    const /*#value*/ item = {value: 21};
    Object.setPrototypeOf(item, base);
    return item.twice;
}
```

Der Getter erhält `item` als Empfänger. Die Funktion liefert 42. Das Abfragen
des Deskriptors mit `Object.getOwnPropertyDescriptor(base, "twice")` führt
den Getter nicht aus. `Reflect.get` und `Reflect.set` erlauben auch einen
expliziten Empfänger.

- `Object.defineProperty` und `Object.defineProperties` verarbeiten Daten-
  und Zugriffseigenschaften. Neue Deskriptoren erhalten für fehlende Flags
  den Wert `false`. Bei Änderungen bleiben nicht angegebene Attribute erhalten.
- `Object.getOwnPropertyNames`, `Object.getOwnPropertyDescriptors` und
  `Reflect.ownKeys` erfassen auch nicht aufzählbare Eigenschaften. Die letzten
  beiden berücksichtigen zusätzlich Symbolschlüssel.
- `Object.preventExtensions` sperrt neue Eigenschaften und Änderungen der
  Prototypkette. Ein unveränderter Prototyp bleibt zulässig. `isExtensible`
  prüft den Zustand. Beide Operationen sind auch über `Reflect` verfügbar.
- Bei abgelehnten Änderungen liefern `Reflect.defineProperty`,
  `Reflect.setPrototypeOf`, `Reflect.set` und `Reflect.deleteProperty`
  den Wert `false`. Ungültige Deskriptoren lösen auch über `Reflect`
  einen abfangbaren `TypeError` aus.

#### Integritätsstufen und Arrays

`Object.seal` verhindert neue Eigenschaften, Löschung und Umkonfiguration.
Schreibbare Daten bleiben änderbar. `Object.freeze` macht sie zusätzlich
schreibgeschützt. Beide wirken flach. Vorhandene Setter bleiben aufrufbar.
`Object.isSealed` und `Object.isFrozen` berücksichtigen auch einzeln gesetzte
Deskriptoren und `preventExtensions`.

Arrayindizes unterstützen Daten- und Zugriffseigenschaften. Die eigene
Eigenschaft `length` ist weder aufzählbar noch konfigurierbar. Ein neuer
Index kann die Länge erhöhen, solange diese schreibbar ist. Beim Kürzen
werden Einträge von hinten entfernt. Ein nicht löschbarer Index stoppt den
Vorgang und setzt die Länge auf diesen Index plus eins. Die Obergrenze
bleibt 1.048.576 Elemente. Bei Deskriptoren oder gesperrten Erweiterungen
laufen auch push, pop, shift, unshift, splice, reverse und fill über die
geprüften Eigenschaftszugriffe.

Ungültige Arraylängen führen zu einem abfangbaren `RangeError`.
Fehlende Aufrufbarkeit, ungültige Callbacks, Zugriffe auf nullische Werte
und unzulässige Schreibzugriffe können als `TypeError` abgefangen werden.
Der direkte Generator behandelt blockierte Zuweisungen wie strikter
JavaScript-Code. `Reflect.set` kann dafür `false` zurückgeben.

Hostobjekte, Proxies,
enginespezifische Stacktraces und zyklische Nutzerdaten gehören nicht zum
Umfang. Die Swift-Runtime weist auch Prototypverbindungen zurück, die
einen Speicherzyklus über andere Eigenschaften erzeugen würden.

`npm run verify:swift-exceptions` vergleicht die Direktübersetzung mit
JavaScript anhand der Ausnahme- und Eigenschaftsfälle. Der Test benötigt
Swift und Node.js und läuft unabhängig vom Schwesterprojekt und von .NET.

#### Aufruf aus Swift

```javascript
const source = 'function(/*#int*/index)/*#int*/{try{if(index<0)throw new RangeError("negative index");return index;}catch(e){return -1;}finally{}}';
const swift = ConvertMethodSource('CheckIndex', source, { target: 'swift' });
```

Für Swift-Aufrufer entsteht zusätzlich zum bisherigen `mu_CheckIndex` ein
`mu_CheckIndexThrowing` mit `throws`. Abfangbare Fehler sind
`MuJSException`; die Eigenschaft `value` enthält den ursprünglichen Wert.
Dynamische Klassen-/Runtime-Aufrufe werden am Hostrand mit
`try MuJS.evaluate { object.get(key).call(object, args) }` ausgeführt.
Die bestehende nichtwerfende `mu_*`-Funktion behandelt ungefangene Fehler
weiterhin als Prozessabbruch mit Diagnose.

Intern verbindet eine threadlokale Fehlerablage die synchronen, nichtwerfenden
Runtime-Callbacks mit Swift-`throws`. Erzeugter Code prüft diese Grenzen vor
der Weiterverarbeitung. Der Zustand wird beim Abfangen entfernt; dies macht
geteilte `MuStore`-Objekte nicht nebenläufig verwendbar. Interne
Vertragsverletzungen (etwa falsche native Typen, Collection-Limits oder
verbotene Referenzzyklen) bleiben Swift-Preconditions und sind keine
JavaScript-Exceptions.

`npm run verify:swift-xxl2js -- ../microXXL2JS/src/index.mjs` prüft die vollständige
`SampleBuffer`-Klasse aus dem lokal gebauten Schwesterprojekt. Beide Ausgabewege
(TypeScript über typbewahrende JS-Normalisierung sowie annotiertes JavaScript)
werden nach Swift übersetzt, kompiliert und ausgeführt. Werte, Array-Referenzen,
Getter/Setter und Konstruktorzustand werden mit JavaScript und dem unter .NET
ausgeführten C#-Original verglichen. Alle acht Index-/Längenfehler werden in
erzeugten JavaScript-Handlern abgefangen; danach wird dieselbe Instanz weiter
verwendet. Zusätzliche Fälle prüfen Abschlusspriorität, Fehleridentität,
Callbacks, Zugriffsmethoden und Iteratoren gegen JavaScript. Native
Swift-Handler sowie 13 absichtlich ungefangene Fehler in separaten Prozessen
werden ebenfalls geprüft. Die Handler-Fixtures gehören zum nachgelagerten
µJS2XXL-Test; dies erweitert nicht den C#-Eingabevertrag von µXXL2JS.
Bericht: `build/swift-xxl2js/report.json`. Fehlende .NET-/Swift-Toolchains
führen zu einem Fehler und werden nicht als erfolgreicher Test übersprungen.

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
