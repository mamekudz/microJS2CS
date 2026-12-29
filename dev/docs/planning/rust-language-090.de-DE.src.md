# Rust-/WASM-Erweiterungen 0.9.0

Version 0.9.0. Die frühere npm-Version 0.8.0 enthält diese Erweiterungen nicht. Die sieben Haupt-Exporte und die Dateiverschlüsselungs-APIs bleiben
unverändert. Neue Vorbereitungshilfe: `gulp-mu-js2xxl/class`.

## Gemeinsamer Methodenvertrag

Alle zusammengehörigen Methoden mit `{target: 'rust'}` beziehungsweise
`{target: 'wasm', rustCompatibility: true}` erzeugen; auch beim Rust-Ziel
`rustCompatibility: true` setzen. `ConvertClass` aktiviert diesen Pfad selbst.
Beide Ziele liefern Rust-Quelltext; `RustRuntimeSource` einmal pro Crate einbinden.
Die Erweiterungen gelten für diesen Referenzwertpfad, nicht automatisch für den
skalaren IR-Pfad oder die C#-/C++-Backends.

| Sprachform | Geprüfter Vertrag | Grenze |
| --- | --- | --- |
| `for (const x of a)` | Dichte annotierte `T[]`/`List<T>`, Empfänger einmal, live gelesene Länge und Elemente, `let`/`const`/`var` oder vorhandenes Zuweisungsziel, break/continue und Schachtelung | Keine beliebigen Iteratoren, Strings, async iteration oder Destrukturierung. Unannotierte Bindung übernimmt den Elementtyp. |
| `a?.x`, `a?.[key]`, `a?.Read()`, `a.Read?.()`, `f?.()` | Null/undefined kürzen die gesamte zusammenhängende Kette ab. Empfänger, Schlüssel und aufgerufener Wert einmal; übersprungene Schlüssel/Argumente ohne Seiteneffekt. Klassenmethoden behalten ihren Empfänger. | Keine optionalen Laufzeit-Intrinsics wie `array.push?.()` (`RUST_OPTIONAL_INTRINSIC`). Keine implizite Browserbindung. Nicht aufrufbare, nicht-nullige Werte führen zum Fehler. |
| `a ?? b` | RHS nur für Null/undefined, nicht für 0, false, leeren Text oder NaN | Für gemischte oder undefined-fähige lokale Werte `/*#value*/` verwenden. Numerische/boolesche Speichergrenzen bleiben typgeprüft. |
| `Object.assign` | Ziel einmal, alle Quellargumente vor dem Kopieren, Quellen nacheinander; Mutation und Rückgabe derselben Referenz; null/undefined-Quellen ignoriert | Typisierte Dictionaries oder explizit deklarierte Klassenfelder. Quellen sind Dictionaries mit eigenen Datenwerten; keine Klassenquellen, Getter, Setter, Proxies, Symbole oder primitive Boxing-Semantik. |
| `some`, `filter` | Ein direkt übergebenes synchrones Arrow-Prädikat, 0–3 einfache Parameter `(element,index,array)`; Ausdruck oder Block mit let/const/return; lexikalisches this, gelesene und geschriebene Captures; verschachtelte Prädikate | Keine frei gespeicherten/entweichenden Closures, async, Funktionsexpressionen, Default-/Rest-/Destrukturierungsparameter, zweites thisArg oder var im Prädikat. |
| `**`, `**=` und `Math.pow` | Number-Sonderfälle für NaN, Unendlichkeiten, ±0, negative Basis und nichtganzzahlige Exponenten; Auswertungsreihenfolge und zusammengesetzte Speicherung | Endliche transzendente Ergebnisse nutzen die Host-Mathbibliothek. Keine plattformweite Bitgleichheits- oder Ganzspiel-Determinismuszusage. |

`some`/`filter` halten die Anfangslänge fest, lesen aber das aktuelle Element
unmittelbar vor jedem Aufruf. Ein währenddessen entfernter Index wird
übersprungen, neue Elemente hinter der Anfangslänge werden nicht besucht.
`some` bricht beim ersten wahren Ergebnis ab. `filter` erhält Reihenfolge und
Referenzidentität und übernimmt den Elementwert vor dem Callback. Während
Callback-Aufrufen bleibt keine `RefCell`-Ausleihe offen. Die erzeugten Closures
werden synchron ausgeliehen, nicht als besitzende Umgebungen gespeichert.
Damit entstehen durch diese Prädikate keine Capture-Zyklen. Allgemeine durch
Anwendungsdaten erzeugte Referenzzyklen erfordern weiterhin explizite Auflösung.

String-Dictionary-Schlüssel folgen bei Enumeration dem Datenobjektvertrag:
kanonische Arrayindex-Namen zuerst numerisch (0 bis 4294967294), andere Namen in
Einfügereihenfolge. Andere Dictionary-Schlüsseltypen bleiben typisiert; keine
stille Umwandlung zwischen Zahl- und Textschlüsseln. Bei optionalem
Dictionary-Zugriff ergibt eine fehlende Eigenschaft `undefined`, sodass
`a?.missing ?? 9` den Ersatz liefert. Der bestehende direkte Dictionary-Zugriff
behält seinen typisierten Standardwert für fehlende Schlüssel.

Für `Object.assign` auf eine Klasse muss das Feldschema bekannt sein. Innerhalb
`ConvertClass` wird es automatisch aus den deklarierten Feldern gebildet. Bei
einer separaten Methode kann `rustClassFields: {Counter: {value:'double',
active:'bool'}}` übergeben werden. Unbekannte oder falsch typisierte Felder
führen zum Fehler, nicht zur dynamischen Erweiterung der Klasse. Dictionary-
Quellen für gemischte Klassenfelder verwenden `Dictionary<string,value>`.

## Ausführbare ES-Klassen vorbereiten

```js
import {PrepareClassArtifact} from 'gulp-mu-js2xxl/class';
import {ConvertClass, RustRuntimeSource} from 'gulp-mu-js2xxl';

const source = `export class Counter {
    constructor(/*#double*/start=2) {
        this.value=0;
        if(start>0) this.value=start;
    }
    Read(/*#double*/factor=1)/*#double*/ {
        return this.value*factor;
    }
}`;
const artifact = PrepareClassArtifact(source, {
    types: {value:'double', start:'double'}
});
const rust = ConvertClass(artifact, {target:'wasm'});
```

Die ursprüngliche ES-Klasse bleibt unmittelbar als JS ausführbar; die Hilfe
parst ausschließlich Text. Sie erwartet genau eine benannte Basisklasse
(optional export/export default), einfache Instanzmethoden und einen optionalen
Konstruktor. Vererbung, Klassenfeld-Syntax, private/computed/static Mitglieder,
Getter/Setter, async/generator Methoden und zusätzliche Moduldeklarationen
werden ausdrücklich abgewiesen. Anwendungsmodule selbst auswählen und
gegebenenfalls vorher mit einem Parser auftrennen; kein allgemeiner Modulgraph.

Feldtypen und Konstruktorparametertypen explizit in `types` oder als
Parameterkommentare bereitstellen. Typkommentare und Rückgabeannotationen der
Methoden bleiben erhalten. Mit `fields:['active']` zusätzliche Felder deklarieren,
die nur in einer Init-Methode oder durch `Object.assign` geschrieben werden;
deren Typ muss in `types` stehen. Keine automatische Ableitung des gesamten
Spielobjektmodells. Bestehende µVary-Artefakte können weiterhin direkt an
`ConvertClass` übergeben werden.

Konstruktoren unterstützen nun den normalen Rust-Kompatibilitäts-Kontrollfluss
(einschließlich if/else, Schleifen und Aufrufen gemeinsamer Init-Methoden).
Parameterdefaults werden einmal pro Konstruktion ausgewertet. Fehlende oder
explizit undefined-Argumente aktivieren Defaults; null tut dies nicht.
Felder aus Konstruktorzuweisungen beginnen als undefined und werden in
Quellreihenfolge geschrieben, nicht vorzeitig durch separate Initialisierer.
Feldtypen sind erforderlich. Ein wertlieferndes `return` im Konstruktor ist
nicht unterstützt. Für einen kleineren gemeinsamen Vertrag kann der Konstruktor
eine annotierte `Init`-Methode aufrufen; dieselbe Methode läuft dann in JS und Rust.

Native Convenience-Wrapper `mu_Counter_new(...)` und Wasm-Exports haben feste
Arity. Fehlende Argumente intern über `new Counter()` oder nativ über
`mu_Counter_new_value(vec![])` darstellen. Bei direktem Wasm-Hostaufruf vollständige
primitive Argumente liefern; JS-Wasm-Argumentkonvertierung ersetzt keine
JS-Defaultargumentsemantik. Der bestehende gebundene Methodenvertrag bleibt:
herausgegebene Klassen-Delegates behalten ihren Empfänger. Eine beliebige rohe
JS-Methodenextraktion ohne Bindung ist damit nicht automatisch gleichwertig.

## Getestete gemeinsame Umschreibungen

Einzelne Array-Intrinsics müssen nicht optional aufgerufen werden. Statt
`items?.push(value)` einen Nulltest mit normalem Aufruf verwenden; `value` erst
im ausgewählten Zweig auswerten. Ein gespeichertes Prädikat wie `const p=x=>...`
in den synchronen Aufruf einsetzen: `items.some(x=>x>limit)`. Das erhält in
dieser Untermenge die gemeinsam ausgeführte Capture-Logik. Für Klassenquellen
bei `Object.assign` explizite typisierte Feldzuweisungen in einer gemeinsamen
Init-Methode vorsehen. Keine separat von Hand geschriebene Rust-Spielimplementierung.

## Abnahme und Verwendung durch einen Verbraucher

`npm run verify:rust-language` prüft die eigenständigen Quellen in
`test/fixtures/rust-language-cases.mjs`. Abweisungen geforderter positiver Fälle
lassen die Prüfung fehlschlagen. JS ist die Referenz; beide erzeugten Ziele
werden mit rustc Edition 2024, `-Dwarnings -C opt-level=2` kompiliert und
ausgeführt. Wasm zusätzlich mit `--target wasm32-unknown-unknown --crate-type cdylib`.
Die Tests umfassen Schleifen-/Callback-Reihenfolge, Captures, Aliase, Nullwerte,
Konstruktoren, Modellwechsel vor dem Scoring und native Weak-Ownership-Prüfungen.
Potenzen: 272 Eingabepaare sowohl für `**` als auch `Math.pow`; Sonderwerte exakt
(einschließlich ±0), abweichende endliche Nichtnullwerte mit relativer Toleranz
von vier Maschinen-Epsilon. Diese Toleranz ist eine Testgrenze, kein allgemeines
Determinismusversprechen. Sieben zusätzliche Fehlergrenzen werden nativ und mit
jeweils frischer Wasm-Instanz geprüft.

`npm run verify:rust-all` ergänzt diese Prüfung zu den bestehenden sechs Gates
für skalare Werte, Collections, Klassen, Kompatibilität, Numerik und Interop.
`npm test` prüft Konvertierungsannahme und JS-Orakel, ersetzt aber nicht rustc.
Prüfprotokolle stehen unter `build/rust-language/acceptance.json`.

Ein Verbraucher der veröffentlichten 0.8.0 erhält diese Änderungen nicht durch
einen lokalen Quellstand. Für die Übernahme `npm install --save-dev --save-exact gulp-mu-js2xxl@0.9.0` verwenden. Für isolierte Archivtests alternativ
`gulp-mu-js2xxl-0.9.0.tgz` installieren; keinen Link auf den Arbeitsbaum verwenden.
Das Paket enthält den neuen Einstieg und das native/Wasm-Prüfskript samt Fixtures.
Vor einer produktiven Übernahme Versions-/Lockfileänderung im Verbraucher bewusst
vornehmen und die gesamte Spielakzeptanz wiederholen. Eine erfolgreiche Konverterabnahme ersetzt keine Spielabnahme.

Browsercallbacks benötigen weiterhin eine explizite Hostbindung. Spielphysik,
Replays, Spielzustände, reale Browser, Audio/Grafik und Performance bleiben
Verbraucherabnahmen. Sitzungen, Schlüsselserver, Release-Manifeste und
Auslieferung gehören zum Spielprojekt. Dateiverschlüsselung und MIT-Lizenz
werden durch diese Sprach-Erweiterung nicht verändert.
