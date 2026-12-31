# Rust-/WASM-Kernsprache und HTTP-Loader in 0.11.0

Implementiert in Version 0.11.0. Die neuen Sprachformen gelten für
`ConvertMethodSource(..., {target: 'rust'|'wasm', rustCompatibility: true})` und
`ConvertClass`. Beide Ziele liefern Rust-Quelltext; die passende `RustRuntimeSource`
einmal einbinden und kompilieren. C#, C++ und Java erhalten durch diese Version
keine zusätzliche Syntaxzusage. Die bestehenden APIs und Paketformate bleiben erhalten.

## Destrukturierung

```js
function Sum(/*#double[]*/items)/*#double*/ {
    const [x, y = 4] = items;
    return x + y;
}
function Size(/*#Dictionary<string,value>*/shape)/*#double*/ {
    const {radius: r, offset = 2} = shape;
    return r + offset;
}
```

`Sum([1])` ergibt 5, `Size({radius:6})` ergibt 8. Unterstützt sind var/let/const-
Deklarationen mit Array-/Objektmustern, auch verschachtelt, Array-Auslassungen,
Umbenennungen und Defaults. RHS und jeder gelesene Wert werden einmal in
Quellreihenfolge ausgewertet. Defaults greifen ausschließlich bei undefined,
nicht bei null; frühere Bindungen sind für spätere Defaults verfügbar.

Arrays müssen dichte typisierte Sequenzen sein, Objekte Daten-Dictionaries oder
Klassenobjekte. Fehlende Arrayelemente/Properties ergeben für das Muster undefined.
Ohne Default ist ein numerisches Ziel dann ungültig. Bindungstypen über die
bisherigen Typkommentare oder `types` angeben; unannotierte lokale Bindungen
behalten den bisherigen Default double. Referenz-/Bool-/gemischte Bindungen
benötigen passende Annotationen. Leere/mehrdeutige Literale und verschachtelte
Dictionary-Werte weiterhin explizit typisieren. Ein nicht typisierter Muster-RHS
bekommt lediglich den begrenzten Literal-Kontext double[] bzw. Dictionary<string,value>.

Keine Restmuster, berechneten Objektschlüssel, Destrukturierung von Parametern,
Zuweisungsmuster oder allgemeinen Iteratoren. Destrukturierung in for-of bleibt
außerhalb des Vertrags. Getter/Proxies werden nicht emuliert.

## Synchrone lokale Funktionen

```js
function Near(/*#double*/cx, /*#double*/radius,
              /*#double[]*/positions)/*#bool*/ {
    const overlaps = (left, right) => {
        const x = cx - Math.max(left, Math.min(cx, right));
        return x*x < radius*radius;
    };
    return positions.some(x => overlaps(x, x+1));
}
```

`Near(3,2,[8,1])` ergibt true. Unterstützt werden const-gebundene synchrone
Arrow-Funktionen mit einfachen Parametern, Ausdruck oder Blockkörper sowie
direkte benannte Aufrufe, auch aus some/filter/map. Lexikalische Captures und this,
Mutation äußerer Werte, Argumentreihenfolge, lokale Schattierung und verschachtelte
lokale Aufrufe bleiben erhalten. Argumente werden vor dem Funktionskörper ausgewertet.

Der Emitter expandiert diese Aufrufe hygienisch an der Aufrufstelle; er erzeugt
keine frei speicherbare Closure-Umgebung. Kein Entweichen, Rückgeben, Aliasieren,
Weiterreichen als Funktionswert, rekursiver Aufruf, async, var im lokalen
Funktionskörper, Parameterdefault/-rest/-muster oder Spread im lokalen Aufruf.
Rekursion wird als RUST_RECURSIVE_LOCAL_FUNCTION abgewiesen, entweichende Werte
als RUST_LOCAL_FUNCTION_ESCAPE. Der Körper benötigt dieselben Annotationen wie
andere konvertierte Methoden. Insbesondere Objekt-/Arrayliterale als lokale
Funktionsrückgabe explizit annotieren; kein allgemeiner Typinferenz-Compiler.

## map, includes und push

```js
function Next(/*#double[]*/shapes)/*#double[]*/ {
    return shapes.map(shape => shape + 1);
}
function Append(/*#double[]*/items, /*#double[]*/pieces)/*#double*/ {
    return items.push(...pieces, 9);
}
```

`Next([50,51,52])` ergibt [51,52,53]. `Append([1],[2,3])` gibt 4 zurück und
mutiert das Ziel zu [1,2,3,9]. push unterstützt Aufrufe ohne Argumente, mit einem oder mehreren Argumenten
und mehrere Array-/List-Spreads. Alle Argumente einschließlich der jeweiligen
Spread-Snapshots werden vor dem Anhängen ausgewertet. Ein Self-Spread wie
`items.push(...items)` ist endlich. Objektreferenzen werden nicht kopiert.

map akzeptiert dieselbe direkte synchrone Arrow-Form wie some/filter, einschließlich
Captures und `(element,index,array)`. Der Ergebnis-Array-/List-Typ muss aus Rückgabe,
Zuweisungsziel oder einer expliziten Annotation hervorgehen. Die Anfangslänge bleibt
fest; jedes aktuelle Element wird unmittelbar vor seinem Callback gelesen. Neue
Elemente hinter der Anfangslänge werden nicht besucht. Ergebniswerte werden gegen
den Elementtyp geprüft; Objektidentität und Aufrufreihenfolge bleiben erhalten.
Eine während map verkürzte Sequenz, die ein Loch im Ergebnis erfordern würde,
wird ausdrücklich abgewiesen: Die Laufzeit unterstützt keine sparse Arrays.

includes arbeitet auf Arrays/Listen mit Referenzidentität und SameValueZero für
Zahlen: NaN findet NaN und +0 entspricht -0. Optionaler fromIndex berücksichtigt
negative Werte, Bruchteile, NaN und Unendlichkeiten. Nicht unterstützte benannte
Sequenzmethoden ergeben RUST_UNSUPPORTED_SEQUENCE_METHOD statt eines dynamischen
Ersatzaufrufs. Optionale Calls der unterstützten Array-Intrinsics bleiben außerhalb
des Vertrags. some/filter erhalten ihre bisherigen Snapshot-/Mutationsregeln.

## HTTP-Inhaltskodierung

`LoadBytes` aus `gulp-mu-js2xxl/browser` liest Fetch-Response-Bodies, die vom
HTTP-Client bereits dekodiert wurden. Content-Length beschreibt bei gzip/br dagegen
die kodierten Übertragungsbytes. Die frühe Größenprüfung anhand dieses Headers
vergleicht deshalb nur unkodierte bzw. identity-Antworten mit dem Paketlimit.
Eine syntaktisch ungültige Content-Length bleibt ein Fehler.

Die laufende Begrenzung der gelesenen dekodierten Bytes und die anschließenden
Paket-/Klartextgrenzen bleiben unverändert. Keine zweite Dekompression, kein neues
Kryptoverfahren und keine allgemeine Limitvergrößerung. HTTPS-/Sitzungspolitik,
Metadatenbindung, Authentifizierung, Abbruch, HTTP-Fehler, verschlüsselter MIME-Type
und ausdrücklich erlaubte Klartext-Anwenderdateien behalten ihren Vertrag.
Ein künstlich erzeugtes Response-Objekt muss wie Fetch bereits dekodierte Bytes
liefern; Content-Encoding allein löst in LoadBytes keine Dekompression aus.

## Lokale Abnahme und Übergabe

`npm run verify:rust-core` kompiliert tatsächliche Rust-/WASM-Ausgabe und vergleicht
42 unabhängige positive Fälle plus einen Klassenfall mit JS, neun Syntaxgrenzen,
drei Laufzeitgrenzen, native Weak-Ownership und 1000 WASM-Klassenwiederholungen.
`npm run verify:rust-all` umfasst nun acht Gates. Die bisherigen Numerik-, RNG-,
Klassen-, Collection- und Sprachprüfungen bleiben enthalten.

Die Pakettests prüfen einen 16-MB-Gzip-Fall mit tatsächlich transparenter Fetch-
Dekompression über einen lokalen HTTP-Server sowie Grenzen für dekodierte Streams,
Klartext, falsche Metadaten, Authentifizierung, HTTP-Fehler und Abbruch.

Exakte npm-Installation: `npm install --save-dev --save-exact gulp-mu-js2xxl@0.11.0`.
Alternativ das passende Archiv isoliert testen. Vollständige Spielparität, sämtliche Räume/Steinwirkungen,
Hostbedienung, Replays, echte Browser und Geräteleistung bleiben separat abzunehmen.
