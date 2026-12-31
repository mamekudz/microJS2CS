# Direkte Swift-Klassen und Closures – 0.17.0

Implementierter Ausbau in 0.17.0. Die direkte Swift-Ausgabe verwendet weiterhin ausschließlich Swift und MuScalar.swift. Sie braucht weder einen Rust-Kern noch einen JavaScript-Interpreter. Die Swift-/Go-Hostanbindungen über Rust und die allgemeine Dateiverschlüsselung bleiben getrennte APIs.

## Klassen über die öffentliche API

```js
import { ConvertClass, ConvertMethodSource, SwiftRuntimeSource } from 'gulp-mu-js2xxl';
import { PrepareClassArtifact } from 'gulp-mu-js2xxl/class';

const source = `class Counter {
    constructor(/*#double*/n) { this.n = n; }
    Add(/*#double*/value)/*#double*/ { this.n += value; return this.n; }
    Reader()/*#value*/ { return () => this.n; }
}`;
const artifact = PrepareClassArtifact(source, { types: { n: 'double' } });
const classCode = ConvertClass(artifact, { target: 'swift' });
const methodCode = ConvertMethodSource('Probe', `function()/*#value*/ {
    const /*#Counter*/counter = new Counter(3);
    const /*#value*/reader = counter.Reader();
    counter.Add(4);
    return [reader(), counter.n];
}`, { target: 'swift', swiftInstanceTypes: ['Counter'] });
// classCode + methodCode zusammen mit SwiftRuntimeSource kompilieren.
// Die native Ausführung von mu_Probe() ergibt die Werte [7, 7].
```

ConvertClass erzeugt eine Swift-Fabrik `Mu_Counter.New([MuScalar.number(3)])` und Swift-Methodenfunktionen. Instanzen sind MuScalar-Referenzwerte auf MuStore, keine kopierten Swift-Structs. Methoden liegen in einer gemeinsamen, nicht aufzählbaren Methodentabelle. Eigene Felder entstehen bei der tatsächlichen Zuweisung; bedingte Eigenschaften werden nicht vorab angelegt. Kopierte Referenzen bleiben identisch, verschiedene Instanzen verschieden. instanceof prüft die bekannte vorbereitete Klasse; nullable Klassenreferenzen sind erlaubt. Eigene Methodenüberschreibungen und Löschung eigener Eigenschaften bleiben möglich. `Object.keys` und `Object.hasOwn` sehen Instanzfelder, nicht die Methodentabelle.

`swiftInstanceTypes` benennt die im Modul bekannten Klassenfabriken und erlaubt entsprechende Typannotation sowie new-Aufrufe. Alle genannten Klassen müssen mitgeliefert werden. Parameter und Rückgaben bleiben annotiert; unbekannte Klassen oder unvollständige Quellmodule werden nicht automatisch nachgeladen. Feldtypen aus `types` werden bei Speicherung geprüft. Bestehende skalare Double/Int32/UInt32/Bool-Signaturen bleiben erhalten; Klassen, Collections und Closures verwenden MuScalar.

Der erste Klassenvertrag umfasst vorbereitete Instanzklassen mit explizitem Konstruktor und Methoden. Der erweiterte Swift-Vorbereitungsweg unterstützt zusätzlich einfache Vererbung, statische Mitglieder und Getter (siehe unten). µVary-Kompositionspläne und beliebige Prototype-Manipulation werden noch nicht unterstützt. Fehlende Methoden und ungültige Receiver führen zu einem Laufzeitfehler. Eine ausgelesene Methode ist wie in JavaScript nicht automatisch gebunden: `method.call(other, value)` verwendet den angegebenen Receiver. `bind` fixiert Receiver und führende Argumente.

## Closures und gemeinsame Variablen

```js
const code = ConvertMethodSource('CreateCounter', `function()/*#value*/ {
    let count = 0;
    return () => ++count;
}`, { target: 'swift' });
// Swift: let counter = mu_CreateCounter()
// counter.call().number == 1; counter.call().number == 2
```

Arrow-Funktionen und anonyme FunctionExpressions können zurückgegeben, weitergereicht und in azyklischen Arrays/Objekten gespeichert werden. Sie erfassen nur tatsächlich verwendete äußere Bindungen. Mutable Bindungen bleiben gemeinsame Zellen: spätere Änderungen sind für alle betroffenen Closures sichtbar. Lokale Schattenvariablen und unabhängige Fabrikaufrufe erhalten eigene Zellen. Forward-Captures sind möglich; ein Zugriff vor Initialisierung einer lexikalischen Bindung wird zur Laufzeit abgewiesen. var wird mit undefined initialisiert.

Arrow-Funktionen übernehmen `this` aus einem Klassenmethoden- oder FunctionExpression-Kontext. Anonyme FunctionExpressions bekommen den expliziten dynamischen Receiver. Ungebundene Funktionen erhalten undefined; eine automatische globale-this-Ersetzung wie im nicht-strikten JavaScript ist kein Bestandteil dieses Vertrags. Lexikalisches this in einer freien Top-Level-Arrow ohne Receiverkontext wird vor Ausgabe abgewiesen.

Bei for-of mit let/const und bei for(let …) erhält jede Iteration ihre eigene Bindung. var-Schleifen teilen eine Bindung. break/continue und die Reihenfolge von Empfänger, Argumenten und Zuweisungen bleiben im ausführbaren Vergleich abgedeckt. Async/Generatoren, FunctionDeclarations, benannte rekursive FunctionExpressions, Parameterdefaults, Rest- und Destrukturierungsparameter von Closures bleiben abgewiesen.

Arrays unterstützen nun direkte some/every/find/findIndex/map/filter/forEach-Aufrufe mit Callbacks und optionalem thisArg. Länge wird vor der Iteration festgehalten; Werte werden unmittelbar vor dem Callback gelesen. map erhält Lücken; find besucht auch Lücken, die übrigen Prädikate überspringen sie. Das ist keine allgemeine Array-like-/Prototype-borrowing-Zusage und keine neue Unterstützung optionaler Swift-Zugriffsketten.

## Lebensdauer und Grenzen

Die Runtime verwendet ARC und prüft vor jeder relevanten Speicherung den Referenzgraphen einschließlich Container, Klassenobjekte, Closure-Umgebungen, Bindungszellen und Iteratoren. Sie entwickelt keine eigene Garbage Collection. Direkte und indirekte Zyklen werden vor Mutation abgewiesen. Dazu zählen rekursive Closure-Zellen und beispielsweise `object.reader = object.Reader()`, wenn reader seinen Besitzer erfasst. Eine aus einem Objekt zurückgegebene Closure darf dessen Lebensdauer dagegen verlängern, solange keine Rückkante gespeichert wird.

Die erzeugten Swift-Callbackkörper greifen ausschließlich auf explizit übergebene Umgebungen zu. Native Hostcallbacks mit versteckten starken Swift-Captures sind kein geprüfter Ownership-Vertrag. Die Werte sind weiterhin threadgebunden und nicht Sendable. Runtime-Vertragsverletzungen beenden den Swift-Prozess; keine catchbare JavaScript-Exception-Semantik und kein -Ounchecked. Speichergrenzen, lineare Map-/Set-Suche sowie libm-Toleranzen aus 0.16.0 bleiben erhalten.

## Ausführbare Abnahme

`npm run verify:swift-objects` kompiliert tatsächliche ConvertClass-/ConvertMethodSource-Ausgaben mit Swift 6 und vergleicht sie mit den ursprünglichen JavaScript-Funktionen. Erfasst werden Klassenidentität, eigene Eigenschaften, Methodenbindung, gemeinsame und entkommende Captures, this, Schleifenbindungen, Callbackmutation, rohe UTF-16-Werte und Referenzen. 1000 Weak-Referenz-Prüfungen prüfen die Freigabe nach Rückgabe und Nutzung einer objektbesitzenden Closure. Erwartete Fehler werden in isolierten Debug-Prozessen zusätzlich anhand ihrer Ursache geprüft; die positiven Vergleiche laufen optimiert.

`npm run verify:targets -- --only=swift-scalar,swift-collections,swift-objects,types` prüft die bisherigen Verträge mit. Die vorhandene Linux/WSL-Toolchain ist der lokale Nachweis. Keine Apple-/iOS-/Spielabnahme oder plattformübergreifende Replaygarantie daraus ableiten. Beispiele und Regressionen sind eigenständig; Spiele bleiben unverändert.

## Vererbung, statische Mitglieder und Getter

Für den vollständigen Swift-Klassenvertrag die native Definition ausdrücklich erhalten:

```js
const bases = {
    Base: `class Base {
        static count = 2;
        static Inc()/*#value*/ { return ++this.count; }
        constructor(/*#double*/n) { this.n = n; }
        get value() { return this.n; }
    }`
};
const child = `class Child extends Base {
    get value() { return super.value + 1; }
}`;
const baseCode = ConvertClass(PrepareClassArtifact(bases.Base, {
    target: 'swift', types: { n: 'double' }
}), { target: 'swift' });
const childCode = ConvertClass(PrepareClassArtifact(child, {
    target: 'swift', bases
}), { target: 'swift' });
const probeCode = ConvertMethodSource('Derived', `function()/*#value*/ {
    const /*#Base*/object = new Child(3);
    return [object.value, Child.Inc(), Base.count];
}`, { target: 'swift', swiftInstanceTypes: ['Base', 'Child'] });
// Alle Ausgaben zusammen mit SwiftRuntimeSource kompilieren.
// mu_Derived() liefert [4, 3, 2]. Child.count entsteht beim Schreiben separat.
```

Jede verwendete Basisklasse muss als eigene ConvertClass-Ausgabe mitkompiliert werden; `bases` liefert die Quellen zur Prüfung des Vererbungsgraphen. Fehlende, falsch benannte oder zyklische Basisketten werden abgewiesen. Einfache, auch mehrstufige Vererbung behält die ursprüngliche Klassenidentität: instanceof und annotierte Basisklassenparameter akzeptieren abgeleitete Instanzen. Konstruktorzuweisungen erzeugen weiterhin nur tatsächlich ausgeführte eigene Felder. Feldtypverträge werden aus der Basiskette übernommen.

Ein abgeleiteter expliziter Konstruktor benötigt genau einen unbedingten super-Aufruf als eigene Anweisung. Reine Vorbereitung davor ist erlaubt, this/return/super-Zugriffe davor nicht. Ein impliziter Konstruktor reicht seine Argumente automatisch an die direkte Basis weiter. Die ersten Typ-/Parametergrenzen bleiben bestehen; dies ist keine allgemeine Unterstützung beliebiger bedingter Konstruktoren oder zurückgegebener Ersatzobjekte.

Instanzmethoden und Getter liegen in getrennten Prototypobjekten mit Elternverweisen. Virtuelle Aufrufe über this erreichen die abgeleitete Implementierung; super liest ab der lexikalisch festgelegten Basis, verwendet aber weiterhin den ursprünglichen Receiver. Das gilt auch für Getter und lexikalische Arrow-Closures. Ein Getter wird bei einem Lesezugriff einmal ausgeführt, nicht vorab gespeichert. Getter-only-Eigenschaften weisen Zuweisungen ab; das reine Prüfen auf Getter führt ihn nicht aus. Getter und Methoden sind nicht aufzählbar und erscheinen bei einer Instanz nicht als eigene Eigenschaften.

Statische Methoden, Getter und öffentliche statische Datenfelder werden separat erzeugt. Gleichnamige statische und Instanzmitglieder bleiben unabhängig. Statische Datenfelder werden in Quellreihenfolge initialisiert; Methoden sind dafür bereits verfügbar. Eine Referenz auf die eigene Klasse während der Initialisierung sieht den bereits begonnenen Zustand, nicht eine zweite Initialisierung. Statische Datenfelder sind aufzählbar; Methoden/Getters nicht. Das Überschreiben einer eigenen statischen Methode erhält ihre Nichtaufzählbarkeit. Lesen erbt statische Eigenschaften, Schreiben eines geerbten Datenwerts legt einen eigenen Wert der Unterklasse an. super in einer statischen Methode beziehungsweise einem statischen Getter behält den abgeleiteten Receiver.

Die Swift-Fabrik initialisiert Statics beim ersten New-/Statics-Zugriff genau einmal. Für beobachtbare Initialisierung auf Modulebene ruft der Host `Mu_Base.Statics`, danach `Mu_Child.Statics` und die weiteren Klassen in der ursprünglichen JS-Deklarationsreihenfolge ab. Der Konverter wertet keine vollständigen ES-Module aus. Auch die native Abnahme stellt diese Reihenfolge ausdrücklich her. Diese Initialisierung bleibt threadgebunden.

Nicht enthalten: allgemeine Prototype-Manipulation, dynamische Basisklassenausdrücke, vollständige Constructor-Reflection sowie allgemeine Property-Descriptor-APIs. Doppelte Mitgliedsnamen innerhalb derselben statischen oder Instanzseite werden abgewiesen; ein Getter/Setter-Paar ist erlaubt. Zyklusprüfungen umfassen jetzt zusätzlich Elternverweise und Getter-Umgebungen. Eine Klasse in sich selbst zu speichern bleibt wegen des azyklischen Vertrags unzulässig.

Zusatzgate: `npm run verify:swift-inheritance` führt den generierten Swift-Code gegen JavaScript aus. Es prüft mehrstufige Vererbung, implizite und explizite Konstruktoren, virtuelle/super-Aufrufe, getterseitige Effekte, getrennte statische Werte, Initialisierungsreihenfolge, eigene Eigenschaften, Fehlerursachen und die Freigabe einer durch eine Closure gehaltenen abgeleiteten Instanz. Im Zielrunner die Gruppe swift-inheritance zusätzlich auswählen.


## Setter und statische Blöcke

Der Swift-Vorbereitungsweg `{target:'swift', bases}` unterstützt Instanz- und statische Setter. Parameter erhalten wie andere Methoden eine Typannotation, etwa `set value(/*#value*/v)`. Getter/Setter-Paare sind nicht aufzählbare Eigenschaften. Setter-only-Eigenschaften lesen sich als undefined und verdecken geerbte Getter. Getter-only-Eigenschaften verdecken entsprechend geerbte Setter und weisen Schreibzugriffe ab. Ein Schreibzugriff gibt den zugewiesenen Wert zurück, unabhängig vom Setter-Rückgabewert. Zusammengesetzte Zuweisungen und Inkremente werten Receiver und Schlüssel einmal aus. super liest und schreibt über die lexikalische Basis mit dem aktuellen Receiver.

```js
class Meter {
    static value = 1;
    static { let step = 2; this.value += step; }
    static { let step = 4; this.value += step; }
    get score() { return this.n; }
    set score(/*#value*/value) { this.n = value * 2; }
}
```

Nach Konvertierung mit PrepareClassArtifact und ConvertClass stellt `Mu_Meter.Statics` den Wert 7 bereit. `new Meter()` mit anschließender Zuweisung `meter.score = 3` liest über `meter.score` den Wert 6. Jede Basis wird separat konvertiert und mitkompiliert.

Statische Blöcke laufen einmal zwischen statischen Feldern in Quellreihenfolge. Jeder Block hat einen eigenen let-/const-/var-Gültigkeitsbereich; entkommende Closures verwenden weiterhin den azyklischen Capture-Vertrag. this bezeichnet die Klasse, super die Basis mit unverändertem Receiver. Initialisierung bleibt bedarfsgesteuert: Der Host muss Statics in ursprünglicher Klassendeklarationsreihenfolge abrufen, wenn die Modulreihenfolge beobachtbar ist. Kein vollständiger ESM-Evaluator oder wiederaufnehmbarer Initialisierungsfehlervertrag. Instanzfelder, private Namen und berechnete Klassenmitglieder sind im folgenden Abschnitt ergänzt.


## Instanzfelder und private und berechnete Mitglieder

`PrepareClassArtifact(source,{target:'swift',bases})` erhält jetzt öffentliche und private Instanzfelder. Basisklassen initialisieren sie vor dem Konstruktor; abgeleitete Klassen direkt nach erfolgreichem super-Aufruf, noch vor der nächsten Konstruktoranweisung. Ohne eigenen Konstruktor wird dieselbe Reihenfolge eingehalten. Initialisierer laufen pro Instanz und in Quellreihenfolge. Ein Feld ohne Initialisierer ist eine eigene Eigenschaft mit undefined. Öffentliche Felddefinitionen umgehen geerbte Setter; Arrays und Objekte werden pro Instanz neu erzeugt.

```js
class Counter {
    values = [];
    #count = 2;
    ["next"]()/*#value*/ { return ++this.#count; }
    get count() { return this.#count; }
}
```

ConvertClass erzeugt Mu_Counter.New und einen getrennten Fields-Schritt. `const a=new Counter(); return [a.next(),a.count,Object.keys(a)];` liefert `[3,3,["values"]]`. Die private Zahl erscheint weder in Object.keys noch als öffentliche Eigenschaft namens "#count".

Private Felder, Methoden und Getter/Setter sind lexikalisch an ihre deklarierende Klasse gebunden. Gleichnamige private Elemente der Basis und Unterklasse bleiben getrennt. Zugriffe prüfen den tatsächlichen Empfänger; statische private Elemente werden nicht an Unterklassen vererbt. `#name in object` prüft das Vorhandensein ohne Lesezugriff. Private Methoden und Accessoren sind vor den Feldinitialisierern verfügbar; private Felder erst nach ihrem eigenen Initialisierer. Falsche Empfänger, frühe Zugriffe, das Überschreiben privater Methoden und fehlende private Getter/Setter brechen ausdrücklich ab. Anders als öffentliche Setter-only-Eigenschaften erlaubt ein privater Setter-only-Accessor keinen Lesezugriff.

Berechnete öffentliche Schlüssel werden einmal und in Deklarationsreihenfolge ausgewertet, bevor statische Felder und Blöcke laufen. Instanzfelder verwenden danach denselben Schlüssel für jede neue Instanz. Unterstützt sind primitive Schlüsselwerte, einschließlich Zahlen und Zeichenketten, sowie Ausdrücke des bisherigen Swift-Methodenvertrags mit bekannten Klassen. Laufzeitkollisionen berechneter Methoden/Accessoren werden in Quellreihenfolge aufgelöst. Nichtberechnete doppelte Deklarationen bleiben außer Getter/Setter-Paaren abgewiesen.

Symbol-Schlüssel und benutzerdefinierte ToPropertyKey-Konvertierung werden im folgenden Abschnitt ergänzt. Grenzen: this, super, private Namen und die eigene noch nicht initialisierte Klasse sind in berechneten Schlüssel-Ausdrücken ausdrücklich ausgeschlossen; externe Modulvariablen/lexikalisches Außen-this benötigen weiterhin einen vollständigen Modulvertrag. Eine benannte Klasse wird einmal pro generiertem Modul vorbereitet, keine wiederholt ausgeführten lokalen Klassendefinitionen. Private Felder sind Laufzeitsprachsemantik, keine Verschlüsselung oder Geheimhaltungsgrenze. Azyklische Ownership gilt auch für private Werte; eigene this-Captures in gespeicherten Feld-Closures können daher als Zyklus abgewiesen werden. Kein Proxy-/Reflect-/allgemeiner Descriptorvertrag, keine zurückgegebenen Ersatzobjekte aus Konstruktoren. Initialisierung bleibt lazy/threadgebunden und benötigt bei beobachtbarer Modulreihenfolge den bisherigen Host-Aufruf von Statics.

Die native Gruppe swift-inheritance prüft Initialisierungsreihenfolge, eigene Eigenschaften, getrennte private Namen, Methodenidentität, private Zugriffsfehler, Schlüssel-Seiteneffekte und frische Instanzwerte gegen JavaScript. Keine Apple-Geräte- oder Spielabnahme.


## Symbol- und Objektschlüssel

Symbolwerte werden über `/*#value*/` verwendet. `Symbol(description)` erzeugt eine neue Identität, auch bei gleicher Beschreibung. Unterstützt sind `typeof`, strikte Identitätsvergleiche, `description`, `Symbol.for`, `Symbol.keyFor` und das bekannte Symbol `Symbol.toPrimitive`. Der Registry-Zustand gehört zur gemeinsamen Swift-Runtime und bleibt threadgebunden. `new Symbol()` ist ungültig. Implizite Zahlen-/Stringkonvertierung eines Symbols bricht ausdrücklich ab.

```js
class Keys {
    static id = Symbol("id");
}
class Item {
    [Keys.id] = 7;
}
```

Beide Klassen mit dem Swift-Vorbereitungsweg konvertieren. `const item=new Item(); return [item[Keys.id],Object.keys(item),Object.getOwnPropertySymbols(item)[0]===Keys.id];` ergibt `[7,[],true]`. Symbolschlüssel bleiben beim Lesen/Schreiben, bei Accessoren und super sowie beim Löschen erhalten. Object.keys/values/entries lassen sie aus. Object.getOwnPropertySymbols liefert eigene Symbole in Anlegereihenfolge, einschließlich nicht aufzählbarer statischer Methoden/Accessoren. Löschen und erneutes Anlegen verschiebt den Schlüssel ans Ende. Unterstützte Property-Receiver sind normale Objekte, Klasseninstanzen, Klassenstatik und Array-Symbolproperties. Map/Set verwenden Symbole weiterhin als Collection-Schlüssel, nicht als eigene Eigenschaften.

Für einen Objektschlüssel wird zuerst die Methode unter Symbol.toPrimitive gelesen. Ein vorhandener, nicht-nullischer Hook muss aufrufbar sein und erhält den Hint "string" sowie den Schlüssel als this. Sein Ergebnis muss primitiv sein; Symbolresultate behalten ihre Identität. Ohne Hook wird toString vor valueOf versucht. Nicht aufrufbare Fallback-Methoden werden übersprungen; ein ausschließlich nichtprimitives Ergebnis führt zum Fehler. Standard-Objekte und Arrays besitzen den vorhandenen begrenzten Standard-Stringpfad. Date-/Proxy-/Funktionsquelltextschlüssel und Symbol-Wrapper sind nicht abgedeckt.

Ein berechneter Klassenschlüssel wird weiterhin einmal bei der Klassendefinition konvertiert. Dagegen bewahrt ein normaler Eigenschaftszugriff zunächst den ausgewerteten Schlüssel: `obj[key]=rhs()` konvertiert nach rhs, `obj[key]+=rhs()` beim Lesen und erneut beim Schreiben. Der Schlüsselausdruck selbst läuft dabei nur einmal. Objektliteral-Schlüssel werden vor dem zugehörigen Wert konvertiert. Diese Reihenfolgen sind durch native Vergleiche mit beobachtbaren Seiteneffekten geprüft.

Die im folgenden Abschnitt beschriebenen synchronen Symbolprotokolle sind ergänzt. Object.defineProperty/Reflect, allgemeine Objektkonvertierung außerhalb des Schlüsselpfads und Symbol-Serialisierung sind nicht Bestandteil dieser Erweiterung. Die bisherigen Modul-/Außenbindungs- und azyklischen Ownership-Grenzen bleiben bestehen.


## Weitere synchrone Symbolprotokolle

Die direkte Swift-Ausgabe wertet zusätzlich `Symbol.iterator`, `Symbol.hasInstance`, `Symbol.toStringTag`, `Symbol.isConcatSpreadable` und `Symbol.split` aus. Die Symbole besitzen eigene, stabile Identität innerhalb der gemeinsamen Runtime; sie sind keine Symbol.for-Registryeinträge.

```js
class Sequence {
    [Symbol.iterator]()/*#value*/ {
        let n = 0;
        return {
            next: function() { return { done: n >= 3, value: ++n }; }
        };
    }
}
```

Mit PrepareClassArtifact(target:'swift') und ConvertClass erzeugen. `[...new Sequence()]` und `Array.from(new Sequence())` ergeben `[1,2,3]`. For-of und Funktionsargument-/Arrayspread verwenden dasselbe synchrone Iteratorprotokoll. Die Iteratormethode wird einmal gelesen/aufgerufen, next einmal gespeichert. Jedes Ergebnis muss ein Objekt sein; done wird vor value gelesen. Bei done=true wird value nicht gelesen. For-of schließt bei break und return über die dann gelesene return-Methode; deren Ergebnis muss ein Objekt sein. continue schließt nicht, normale Erschöpfung ruft return nicht auf. Nicht aufrufbare Hooks und primitive Iteratorergebnisse werden abgewiesen. Nicht behandelbare Runtime-Traps sind kein JavaScript-Exception-/IteratorClose-Vertrag.

Array.from verwendet bei fehlendem/nullischem Iterator die indizierten Eigenschaften und length des Objekts; Arrays mit deaktiviertem Iterator können so kopiert werden. Spread/for-of weisen dieselben deaktivierten Iteratoren ab. Die vorhandenen Bounds bleiben bestehen. Native Array-/String-/Map-/Set-Iteratoren unterstützen ihren Symbol.iterator-Selbstbezug sowie next. Die expliziten values/keys/entries-Methoden ignorieren einen eigenen Symbol.iterator-Override des Containers.

instanceof liest Symbol.hasInstance am rechten Operanden, bindet ihn als this und wandelt das Ergebnis in Boolean um. Geerbte Hooks und normale Objekte mit Hook sind möglich. Ohne Hook bleibt die Prüfung vorbereiteter Klassen erhalten; allgemeine native Funktionskonstruktoren/Prototypmanipulation sind nicht abgedeckt. Bei Object.prototype.toString.call(value) wird ein Stringwert unter Symbol.toStringTag verwendet, andere Werte werden ignoriert. Getter werden einmal ausgeführt; bekannte eingebaute Tags bleiben erhalten.

Array.concat berücksichtigt Symbol.isConcatSpreadable für den Receiver und jedes Argument. Nur undefined fällt auf den Array-Standard zurück; null/false verhindern das Aufspreizen. Arrayartige Objekte mit true werden anhand length/indizierter Eigenschaften gelesen, fehlende Eigenschaften bleiben Löcher. Ergebnisgröße und annotierte Elementtypen werden weiterhin geprüft; für heterogene Ergebnisse value-Arrays verwenden. Symbol.species und Array-Unterklassenkonstruktoren bleiben offen.

String.split liest Symbol.split vor dem normalen Separatorpfad, übergibt den String und den unveränderten Limitwert und verwendet den Separator als this. Das Hook-Ergebnis wird unverändert zurückgegeben. Nullische Hooks verwenden den bisherigen UTF16-Split mit String-Konvertierung des Separators. Auch bei Limit 0 erfolgt diese Konvertierung. Die RegExp-Hooks werden im folgenden Abschnitt beschrieben. asyncIterator, species, unscopables und Ressourcenfreigabeprotokolle bleiben offen. Keine vollständige RegExp-/Promise-/Generator-/Proxy-/Reflect-Unterstützung. Die vorhandenen Modul-, Thread- und Ownership-Grenzen gelten weiter.

## RegExp-Symbolprotokolle: match, matchAll, replace und search

Dieser Abschnitt dokumentiert 0.17.0. Der [0.18-Ausbau](swift-regexp-018.de-DE.md) ergänzt die Engine und Fallbacks mit ausdrücklich begrenztem Musterumfang.

Für direkte Swift-Stringreceiver sind die vier bekannten Symbole und ihre benutzerdefinierten Hooks unterstützt. Der jeweilige Hook wird einmal gelesen, mit dem Suchobjekt als this aufgerufen und sein Ergebnis unverändert zurückgegeben. match, matchAll und search übergeben den Originalstring; replace zusätzlich den unveränderten Ersatzwert, auch eine Callback-Referenz. Geerbte Methoden und Getter werden berücksichtigt. Ein nicht aufrufbarer, nicht nullischer Hook wird abgewiesen.

```js
function Probe()/*#value*/ {
    const /*#value*/ matcher = {
        [Symbol.match]: function(/*#value*/text) { return [text, 7]; }
    };
    return "abc".match(matcher);
}
```

ConvertMethodSource('Probe', source, {target:'swift'}) erzeugt den Aufruf über MuScalar.matchSymbol und stringMethod. Mit SwiftRuntimeSource ausgeführt ergibt das Beispiel ["abc",7]. Die Paket- und nativen Vergleichstests verwenden denselben öffentlichen Konverterpfad.

matchAll prüft zuerst Symbol.match. Bei wahrheitswertigem Marker muss flags vorhanden sein und nach Stringkonvertierung ein g enthalten. Erst danach wird Symbol.matchAll gelesen. Der Hook muss keinen Iterator liefern; sein unverändertes Resultat ist der Rückgabewert. Liefert er einen Iterator, kann Array.from ihn über das vorhandene Iteratorprotokoll konsumieren. Eigene Map-Einträge unter Symbolschlüsseln sind keine Objekt-Hooks.

Dieser Umfang implementiert Protokollaufrufe, keine RegExp-Engine. RegExp-Literale und new RegExp bleiben Konverterfehler. Fehlt bei einem der vier Stringaufrufe ein aufrufbarer Hook (einschließlich null/undefined), weist die Runtime den nicht unterstützten Fallback ausdrücklich ab. Auch der normale String-replace-Fallback ist noch nicht implementiert. Keine Aussage über Pattern-Syntax, Captures, lastIndex, Unicode-RegExp, native RegExp-Iteratoren oder Ersetzungsmuster wie $&. String.prototype-Methoden auf fremde Receiver auszuleihen bleibt außerhalb des Vertrags; Laufzeitabweisungen sind Swift-Traps, keine auffangbaren JavaScript-Exceptions.

Die Reihenfolge folgt den String-Protokollaufrufen in der ECMAScript-Spezifikation: https://tc39.es/ecma262/multipage/text-processing.html#sec-string.prototype.matchall .
