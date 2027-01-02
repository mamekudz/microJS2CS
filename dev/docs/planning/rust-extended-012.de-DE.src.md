# Rust/WASM-Erweiterungen in 0.12.0 (lokal)

## APIs und Voraussetzungen

Der offizielle Weg bleibt ConvertMethodSource bzw. PrepareClassArtifact und
ConvertClass mit target rust/wasm und rustCompatibility:true. Annotationen und
explizite types bestimmen die Hostgrenzen; es werden keine Spielregeln ersetzt.
Generierten Code und passende RustRuntimeSource gemeinsam neu kompilieren.
Die interne Rust-Objektrepräsentation wurde für Property-Metadaten erweitert;
Hostcode darf nicht mehr von einem BTreeMap als Object-Speicher ausgehen.

```javascript
import { ConvertMethodSource, ConvertClass, RustRuntimeSource }
    from 'gulp-mu-js2xxl';
import { PrepareClassArtifact } from 'gulp-mu-js2xxl/class';
const source = `function()/*#double*/ {
    const /*#value*/ values = new Map();
    values.set(1, 3);
    values.set(2, 4);
    let total = 0;
    for (const [key, value] of values) total += key + value;
    return total;
}`;
const rust = ConvertMethodSource('Total', source,
    { target: 'rust', rustCompatibility: true });
// JS und generierter Rust-/WASM-Wrapper liefern 10.
```

Map/Set verwenden Einfügereihenfolge, SameValueZero einschließlich NaN und -0,
Referenzidentität, set/get/add/has/delete/clear/size, entries/keys/values und
Iterator-next. Löschungen hinterlassen Iterationsmarken; Ergänzungen während
einer laufenden Iteration werden besucht. Nach Ende bleibt ein Iterator beendet.
Map/Set dürfen als value annotiert werden; Map akzeptiert zur Migration auch eine
Dictionary-Annotation, ohne deren ursprüngliche Schlüssel-/Werttypprüfung zu
versprechen. Für neue Map-Integration value bzw. explizite Map-Typen verwenden;
eine Map ist kein normales Daten-Dictionary.

## Sequenzen und Datenproperties

reduce unterstützt synchrone Arrow-Callbacks und optionalen Startwert;
leere Eingaben ohne Startwert sind Fehler. Anfängliche Länge, aktuelle Elemente
und Mutationen werden berücksichtigt. sort verlangt einen expliziten synchronen
Vergleich; es sortiert stabil und erhält die Empfängeridentität. Vergleichsfunktionen
müssen konsistent sein; ihre konkrete Aufrufanzahl/-reihenfolge ist keine Zusage
gegenüber einer bestimmten JS-Engine. Kein parameterloses lexikografisches sort.
every und at sind ergänzt; Array-entries liefert Index/Wert-Paare.
for-of akzeptiert begrenzte Array-/Objekt-Bindungsmuster mit Defaults.
Object.entries/values/keys berücksichtigen aufzählbare eigene Datenproperties.

Object.defineProperty unterstützt Daten-Deskriptoren mit value, writable,
enumerable und configurable einschließlich der JS-Defaults false. Nicht
aufzählbare Properties gelangen nicht über Object.assign in eine Kopie.
Schreib-/Rekonfigurations-/Löschverbote werden geprüft. Keine Proxies oder
allgemeinen get/set-Deskriptoren; Getter werden über vorbereitete Klassen erfasst.
??=, &&= und ||= werten ihre Referenz einmal aus und erhalten Kurzschlussverhalten.

## Gespeicherte Funktionen: ausdrücklich aktivieren

rustClosures:true aktiviert besitzende Funktionswerte für synchrone Arrows und
anonyme Funktionen bzw. Objektmethoden. Ohne diese Option bleibt der frühere
begrenzte, nicht entweichende lokale Arrow-Vertrag erhalten.

```javascript
const source = `function()/*#double*/ {
    let count = 1;
    const add = x => { count += x; return count; };
    const /*#Dictionary<string,value>*/ state = { add };
    count = 4;
    return state.add(2);
}`;
ConvertMethodSource('Count', source, {
    target: 'wasm', rustCompatibility: true, rustClosures: true
}); // Ergebnis 6
```

Captures verwenden geteilte Zellen und erhalten spätere Schreibzugriffe,
Blockschattierung, TDZ-Fehler und separate let-Bindungen pro for-Iteration.
Arrows behalten lexikalisches this; Objektmethoden/anonyme Funktionen verwenden
den Aufrufempfänger. call(receiver,...) ist vorhanden. Kein async, Generator,
benannte Funktionsrekursion oder Restparameter. Array-/Objekt-Parameter und
Defaults sind für unterstützte synchrone Callbacks vorhanden; explizite
Annotationen bleiben an gemischten Daten- und Hostgrenzen erforderlich.

## Zyklische Zustände und Hostgrenze

Registrierte Objekte, Dictionaries, Sequenzen, Map/Set, Deskriptoren, Iteratoren,
Capture-Zellen und generierte Closures werden gemeinsam verfolgt. Die Runtime
zählt interne starke Kanten und erhält alle von externen Referenzen erreichbaren
Knoten. Geteilte Referenzen behalten ihre Identität; es werden keine Rückverweise
von Spielobjekten pauschal geschwächt. Globale Zustände und WASM-Handles sind Wurzeln.

Nach Freigabe nicht mehr benötigter Handles ruft der Host an einer geeigneten
Grenze `mu_collect_cycles()` auf, zum Beispiel nach einem Levelwechsel oder
periodisch nach einem Simulationsschritt. Nativ heißt der Aufruf
`mu_js::collect_cycles()`. Er liefert die Anzahl bereinigter Knoten.
`mu_gc_live_nodes()` bzw. `mu_js::gc_live_nodes()` liefert die Zahl lebender
registrierter Knoten, keine Bytezahl oder Browser-Heapmessung.

```javascript
const api = instance.exports;
api.mu_handle_release(oldStateHandle);
const clearedNodes = api.mu_collect_cycles();
const liveNodes = api.mu_gc_live_nodes();
```

`release` allein sammelt keine Zyklen. Der Collector läuft nicht bei jeder
Allokation und nicht automatisch pro Frame. Er arbeitet im Runtime-Thread,
benötigt zusätzlichen Graphspeicher und läuft synchron mit logarithmischer
Adresszuordnung. WeakMap-Ephemeronen können mehrere Markierungsdurchläufe erfordern. Eine aktive native RefCell-Ausleihe verschiebt
den gesamten Lauf (Rückgabe 0); ebenso ein rekursiver Collectoraufruf. 0 kann auch
bedeuten, dass nichts zu sammeln war. Echte Browserpausen und Speicherbudgets
müssen die Spielintegration messen. Freigegebener Rust-Speicher wird wiederverwendbar;
das WASM-Linear-Memory muss dadurch nicht schrumpfen.

Generierte Funktionen nutzen explizite, verfolgbare Umgebungen. Selbst-,
Gegen-, Container- und Owner/Callback-Zyklen sind geprüft. Native Hostcallbacks,
die über `Value::function` oder `dynamic_function` undurchsichtige Rust-Captures
halten, bleiben konservativ: Solche Rückverweise können eine Sammlung verhindern.
Für eigene native Integrationen `managed_function` mit expliziten cells/receiver/
values und einem nicht erfassenden Callback verwenden oder Zyklen selbst lösen.
Native Direktkonstruktionen von Rc-Varianten sind nicht registriert; die
Runtime-Fabriken verwenden. Kein allgemeiner GC für fremde Hostallokationen.

## Vererbung und Getter vorbereiten

```javascript
const artifact = PrepareClassArtifact(
    `class Child extends Parent {
        constructor(/*#double*/n) { super(n); this.x += 2; }
        Read()/*#double*/ { return super.Read() + 1; }
        get code() { return this.x * 10; }
    }`, {
        bases: { Parent: `class Parent {
            constructor(/*#double*/n) { this.x = n; }
            Read()/*#double*/ { return this.x; }
        }` },
        types: { n: 'double', x: 'double' }
    });
ConvertClass(artifact, { target: 'wasm', rustClosures: true });
```

Die Vorbereitung komponiert explizit übergebene Basisklassen anhand ihrer ASTs.
Super-Methodenaufrufe erreichen die Basisimplementierung; normale this-Aufrufe
bleiben virtuell. Ein expliziter abgeleiteter Konstruktor benötigt genau einen
direkten super-Aufruf auf oberster Konstruktor-Ebene. Vorherige Anweisungen
dürfen weder this/super benutzen noch return/throw enthalten; bedingte oder
mehrfache super-Aufrufe bleiben abgewiesen. Fehlende Basissourcen, dynamische Basisklassen,
Super-Propertyzugriffe, private/static Felder und Setter bleiben diagnostiziert.
Getter sind für Rust/WASM verfügbar, nicht automatisch für Java/C#/C++.
Ein nicht annotierter Getter gibt einen geprüften value zurück.

## Nachweise und verbleibender Ausbau

npm run verify:rust-extended kompiliert und führt die erweiterten Fälle nativ und
als tatsächliches WASM aus. Es prüft Ergebnisse, Mutationen, Reihenfolge,
Referenzen, Deskriptorfehler, Klassen/Gettereinsatz und 1000 Callback-Lebensdauern.
verify:rust-all umfasst nun elf Gates, einschließlich verify:rust-cycles.
Der Zyklus-Gate wiederholt 14 Grundszenarien und vier WeakMap-Szenarien je Ziel 1000-mal und prüft lebende
Aliase, Handlewurzeln, aktive Ausleihen und die Freigabe bis zum Ausgangsbestand. npm test prüft zusätzlich Syntax-/APIgrenzen.
C#/C++ besitzen einen eigenen Referenzwertpfad und separate native Gates.

Die Transitivquellen ausgewählter vollständiger Simulationsklassen werden in privaten,
lesenden Integrationsproben kompiliert. Initialisierung und Speicherstand-Rundläufe
werden mit JavaScript verglichen. Das ist keine vollständige Simulations-, Landschafts-,
System-, Replay-, Netzwerk- oder Browserabnahme. Hostadapter und vollständige Spieltests
bleiben beim Anwenderprojekt. Private Spielquellen gehören nicht ins npm-Paket.
Installation: `npm install --save-dev --save-exact gulp-mu-js2xxl@0.12.0`.

## Zusätzliche Daten- und Klassenformen

Object-Literale unterstützen Spread und berechnete Schlüssel bei explizitem
Dictionary-Typ. Spread kopiert aufzählbare eigene Werte, überspringt null/undefined
und erhält die Auswertungsreihenfolge; nicht die Property-Attribute der Quelle.
String-Spread kopiert UTF-16-Einheiten. Kein Symbol-/Proxy-/Prototypvertrag.

Math.hypot verwendet Skalierung und kompensierte Summation; Infinity hat Vorrang
vor NaN, leere Eingabe ergibt +0. Math.atan2 erhält die Argumentreihenfolge und
vorzeichenbehaftete Null. Transzendente Funktionen versprechen keine bitweise
Gleichheit zwischen beliebigen JS-Engines und Rust-Zielplattformen. Replays müssen
deshalb weiterhin mit der tatsächlichen Spielsimulation geprüft werden.

`const /*#Uint16Array*/ words = new Uint16Array(16); words[0] = 65537;`
speichert 1. Unterstützt sind Länge, Kopie einer vorhandenen Sequenz, numerischer
Indexzugriff, length und Iteration. Schreibwerte werden wie Uint16 abgeschnitten
und modulo 65536 reduziert, ungültige numerische Indizes ignoriert; Lesen außerhalb
ergibt undefined. Weitere unsigned Typen und Methoden sind im folgenden Datenvertrag ergänzt.
Kein ArrayBuffer, SharedArrayBuffer, Byteoffset, subarray oder vollständiger TypedArray-Vertrag. Die interne Speicherung verwendet Value-
Elemente und ist keine Zusage für gepackten 16-Bit-Speicher. Methoden außerhalb des
angegebenen Vertrags werden bei bekanntem Uint16Array-Typ diagnostiziert.

Vorbereitete Instanzen tragen interne Klassenidentität einschließlich expliziter
Basisklassen. Für `value instanceof FleetShip` bei ConvertMethodSource die bekannten
Klassen mit `rustInstanceTypes: ['FleetShip']` benennen; die geprüfte Instanz muss
vom entsprechenden generierten Konstruktor stammen. Die eigene Klasse ist im
Klassenemitter bekannt. Keine dynamischen Prototypänderungen, Symbol.hasInstance
oder beliebigen Hostkonstruktoren; ein Dictionary mit ähnlichen Feldern ist keine
Klasseninstanz. Diese Identitätsinformation ist keine aufzählbare Spielproperty.

## Dynamische Datenformen und Speicherstände (weiterhin 0.12.0)

```js
import { ConvertMethodSource, RustRuntimeSource } from 'gulp-mu-js2xxl';
const options = {
    target: 'wasm', rustCompatibility: true,
    rustClosures: true, rustDynamicValues: true
};
const code = ConvertMethodSource('ReadState',
    'function(text) { const state = JSON.parse(text); return state.items.filter(Boolean); }',
    options);
```

Der zusätzliche Opt-in verwendet für nicht annotierte Parameter, lokale Variablen,
Felder und Rückgaben den Referenztyp `value`. Fehlende Rückgaben ergeben undefined.
Explizite Annotationen und der bisherige Standardmodus bleiben erhalten. Alle
zusammengehörenden Methoden und Klassen müssen dieselben Optionen erhalten.
`RustRuntimeSource` einmal einbinden; erzeugten Rust-Code anschließend mit rustc
für das gewünschte Ziel kompilieren. WASM-value-Parameter/Rückgaben sind Handles,
keine direkten JS-Objekte; der Host muss sie nach Gebrauch freigeben.

Unterstützt sind formale und zuweisende Array-/Object-Muster, lokale
Funktionsdeklarationen, Sequenzausdrücke, Template-Literale und Spread-Argumente.
`rustGlobals` benennt explizite Rust-Ausdrücke für externe Werte;
`rustFunctions` bildet JS-Funktionen auf die Rust-value-Aufrufschnittstelle
`fn(Value, Vec<Value>) -> Value` ab, auch bei Übergabe als Funktionswert.
`Math.random` benötigt ausdrücklich `rustRandom: 'mu_host_random'` und eine
Hostfunktion `fn mu_host_random() -> mu_js::Value`. Ohne Bindung gibt es
`RUST_RANDOM_HOST_REQUIRED`. Kein versteckter Zufallszustand im Konverter.

String-Operationen: String/Number/Boolean-Konversion, UTF-16 slice/substring,
charAt/charCodeAt, startsWith/endsWith/includes/indexOf, split mit Stringtrenner,
padStart/padEnd, repeat, trim/trimStart/trimEnd und Groß-/Kleinschreibung.
Stringiteration verwendet Codepunkte; Indexoperationen verwenden UTF-16-Einheiten.
Ungepaarte Surrogate bleiben erhalten. Unicode-Fallabbildung folgt der Rust-
Toolchain; plattformübergreifende Unicode-Versionen sind kein Gleichheitsversprechen.

Array-Operationen ergänzen splice, slice, fill, join, find/findIndex, forEach,
flat/flatMap, Array.from/isArray und Iterator-/Spreadformen. Dynamische value-Arrays
unterstützen Löcher, Indexwachstum, length, delete und `new Array`.
map erhält Löcher; forEach/filter/reduce überspringen sie; Spread/Array.from lesen
sie als undefined und flat lässt sie weg. Typisierte Annotationen behalten ihren
engeren Vertrag. Uint8Array/Uint16Array/Uint32Array unterstützen Länge, Sequenzkopie,
from, Modulo-Schreibwerte und die dokumentierten Sequenzoperationen. Kein
ArrayBuffer, SharedArrayBuffer, Buffer-View, Byteoffset oder subarray. Die
Speicherung besteht aus Value-Elementen und ist nicht physisch gepackt.

Zusätzlich: Object.hasOwn, Object.defineProperties für Daten-Deskriptoren,
dynamisches Object.assign, parseInt, atob, Number-Prädikate, Math.fround/imul.
Keine allgemeinen Prototypen, Symbole, Proxies oder Objekt-coercion über valueOf.
Allgemeine Accessor-Deskriptoren bleiben außerhalb des Vertrags; vorbereitete
Klassen-Getter bleiben unterstützt.

### JSON-Vertrag und Fehlergrenze

JSON.parse und JSON.stringify akzeptieren jeweils genau ein Argument. Der Parser
prüft die JSON-Grammatik einschließlich Unicode-Escapes und Nachlaufdaten. Die
Serialisierung berücksichtigt eigene aufzählbare Properties, toJSON(key),
Schlüsselreihenfolge, nonfinite Number-Werte, undefined/Funktionen und Arraylöcher.
Wiederholte Referenzen sind erlaubt; echte Zyklen und BigInt werden abgewiesen.
Map/Set/RegExp/WeakMap werden wie leere Datenobjekte serialisiert. Keine automatische
Persistierung von Closures, Prototypen oder Laufzeitidentität. JSON ersetzt kein
Spielschema: Version, Wertebereiche, Berechtigung und maximal erlaubte Zustandsgröße
muss der Spielehost zusätzlich prüfen.

Grenzen: 16.777.216 UTF-16-Einheiten für JSON und Tiefe 256; reviver, replacer und
space sind nicht unterstützt (`RUST_JSON_OPTIONS_UNSUPPORTED`). Native Rust-APIs
`mu_js::json_parse`/`json_stringify` liefern Result. Für externe WASM-Daten:

- `mu_json_parse(textHandle)` und `mu_json_stringify(valueHandle)` liefern ein
  neues gehaltenes Ergebnis-Handle oder 0 bei einem Fehler.
- `mu_json_error()` liefert ein neues gehaltenes Text-Handle mit dem letzten
  Fehler; Erfolg leert den Fehlertext. Auch dieses Handle freigeben.
- Ein Fehler über diese Hostgrenze lässt die Instanz weiter nutzbar. stringify
  von undefined liefert ein gültiges Undefined-Handle, nicht den Fehlerwert 0.

Direkte konvertierte JS-Aufrufe verwenden weiterhin den geprüften Panic-/Trap-Pfad;
allgemeines JS try/catch wird nicht implementiert. Fremde Speicherstände daher über
die rückkehrende Hostfehlergrenze einlesen und erst danach dem Spiel übergeben.

### Begrenzte RegExp- und Ganzzahlarithmetik

RegExp-Literale unterstützen keine Flags oder g, UTF-16-Zeichenklassen, Bereiche,
Punkt, ^/$, d/w/s-Escapes, Captures, nicht erfassende Gruppen, Alternativen und
Quantoren einschließlich lazy. Numerische Quantorgrenzen liegen bei 1024.
.test, String.match und matchAll liefern Treffer/Captures; lastIndex berücksichtigt
globale Tests. matchAll wird als eager Capture-Sequenz umgesetzt. Ergebnisfelder
index/input/groups und vollständige Iteratoridentität sind nicht implementiert.
Kein dynamischer RegExp-Konstruktor, keine weiteren Flags, Lookarounds, Backreferences
oder quantifizierten erfassenden/nullable Gruppen. Nicht unterstützte Literalformen
werden beim Konvertieren diagnostiziert. Die Laufzeit begrenzt die Arbeit auf eine
Million Knotenschritte pro Suche; das ist kein vollständiger ECMAScript-RegExp-Motor.

BigInt dient dem begrenzten festen Ganzzahlvertrag: signed i128, geprüfte
+/-/*/Division/Rest, Vergleiche zweier BigInts, Negation/Komplement, BigInt-Konversion,
Number/String/typeof und BigInt.asIntN mit 0..128 Bit. Überlauf und Nullteiler werden
abgewiesen; keine beliebige Präzision, gemischte BigInt-Arithmetik oder vollständige
BigInt-Bibliothek. Damit lassen sich beispielsweise signed32-Produkte mit anschließender
Division und asIntN(32) ohne vorzeitigen Number-Präzisionsverlust berechnen.

### WeakMap und Lebensdauer

new WeakMap() mit set/get/has/delete unterstützt registrierte Referenzwerte als
Schlüssel, einschließlich vorbereiteter Instanzen und verfolgter Closures. Keine
Konstruktor-Iterable, primitiven set-Schlüssel, RegExp-Schlüssel oder undurchsichtigen
nativen Funktionsschlüssel. Der Collector behandelt Werte als Ephemeronen: nur eine
lebende Map zusammen mit einem erreichbaren Schlüssel hält den Wert fest. Ein
Wert-zu-Schlüssel-Zyklus allein hält beide nicht am Leben. Lebende native Aliase und
WASM-Handles bleiben Wurzeln. Aktive Hostausleihen verschieben die Sammlung.

Der Host ruft collect_cycles bzw. mu_collect_cycles an geeigneten Lebenszyklusgrenzen
auf. Ephemeronen benötigen gegebenenfalls mehrere Markierungsdurchläufe bis zum
Fixpunkt; eine generell lineare Laufzeit wird nicht zugesagt. Speicher- und
Pausenbudgets sind im Browser anhand wirklicher Spielsitzungen zu messen.

verify:rust-data vergleicht 48 Datenfälle und zehn ungültige Laufzeitfälle mit
JavaScript in nativem Rust und echtem WASM; zusätzlich prüft es einen JSON-Fehler
und einen folgenden Erfolg in derselben WASM-Instanz. verify:rust-cycles ergänzt
vier WeakMap-Szenarien mit Rückreferenzen, lebenden Werten, Ephemeronketten und
Hostausleihen, jeweils 1000-mal pro Ziel. Diese Nachweise erweitern die elf Gates
von verify:rust-all; sie sind keine vollständige Browser-Spielabnahme.

## Standardargumente für die Array-Suche ab 1.5.0

```js
import { ConvertMethodSource } from "gulp-mu-js2xxl";
const source = "function(){const o={items:[1,2]};return o.items?.includes(2);}";
for (const target of ["rust", "wasm"]) {
    console.log(ConvertMethodSource("Probe", source, {
        target, rustCompatibility: true, rustClosures: true, rustDynamicValues: true
    }));
}
```

Der Aufruf liefert nach der Kompilierung auf beiden Zielen `true`. Bei
`includes` und `indexOf` beginnt die Suche ohne Startposition am Anfang.
`at()` liest das erste Element. Bei einem fehlenden Suchwert wird nach
`undefined` gesucht. Die optionale Kette überspringt bei einem Empfänger mit dem Wert
`null` oder `undefined` auch die Auswertung der Argumente.

Für `const a = [, 5, undefined]` gilt `a.includes() === true` und
`a.indexOf() === 2`. Die erste Methode behandelt die Lücke wie `undefined`,
die zweite überspringt sie. Nur `includes` findet auch `NaN`.
Negative Positionen zählen vom Ende, nachdem der Bruchteil abgeschnitten
wurde. Die Suche liest das vorhandene Array ohne eine vollständige Kopie.

Generierten Rust-Code und `RustRuntimeSource` aus derselben Paketversion
gemeinsam neu kompilieren. Vorhandene Ergänzungen wie `includes(x, 0)` bleiben
gültig. Beim Entfernen solcher Anpassungen den direkten Quelltext erneut gegen
JavaScript prüfen. `npm run verify:rust-corrections` führt die Regressionen in
nativem Rust und in WebAssembly aus.
