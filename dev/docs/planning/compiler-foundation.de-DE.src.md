# Compilergrundlage und Entwicklungsstand

Stand: Entwicklung 1.1.0, **nicht veröffentlicht und nicht vollständig abgenommen**.
Die Paketversion bezeichnet den begonnenen Entwicklungszyklus. Sie ist keine
Freigabe der nachfolgend noch offenen Sprachverträge.

## Direkte PHP-Ausgabe

`CompileSource` mit `targets: ['php']` erzeugt typisierte Funktionsfragmente mit
dem Präfix `mu_`. Die Datei aus `PortableRuntimeSources.php` enthält bereits
`<?php` und `declare(strict_types=1)`. Sie einmal vor alle Fragmente setzen.
PHP-Funktionsnamen unterscheiden keine Groß- und Kleinschreibung. Der Compiler
weist entsprechende Kollisionen innerhalb einer Einheit zurück.

Zahlen verwenden float und fdiv. Strings erwarten gültiges UTF-8 und length zählt
UTF-16-Codeeinheiten. Ausdrucksclosures teilen veränderliche lokale Bindungen.
Dichte Arrays verwenden MuArray als gemeinsame Referenz. Indexzugriffe,
Änderungen und Anhängen am Ende, length, push, pop, shift, unshift, reverse,
slice, concat mit Arrays, includes und indexOf sind im unterstützten Typbereich
verfügbar. Sparse-Schreibzugriffe scheitern. Die Klasse MuOrdered stellt Map und
Set bereit. Typisierte Schlüssel unterscheiden 1, "1" und true. NaN ist als
Schlüssel wiederauffindbar. Iteration folgt der Einfügereihenfolge und sieht
Änderungen bis zur Erschöpfung. Übergabe an PHP über MuArray und MuOrdered.

Für ein einzelnes Klassenfragment mit `targets: ['php']` verarbeitet CompileSource
eine annotierte ES-Klasse oder eine geprüfte TypeScript-Klasse. Instanzfelder
werden vor dem Konstruktor pro Objekt neu ausgewertet. Konstruktoren dürfen
lokale Werte, Berechnungen, Verzweigungen und Methodenaufrufe verwenden.
Unterstützt sind nachgestellte skalare Literaldefaults und öffentliche
TypeScript-Parameterfelder. Statische Felder und Initialisierungsblöcke laufen
beim Laden einmal in Quellreihenfolge. Statische Methoden und Accessors können
auf die eigene Klasse zugreifen.

Das PHP-Ziel benennt Klassen `MuClass_Name` und Methoden `mu_Name`.
Instanz-Accessors erscheinen in PHP 8.4 als Property Hooks, etwa
`$basket->mu_total`. Statische Accessors verwenden `mu_get_name()` und
`mu_set_name($value)`. Bei gleichnamigen Instanzmethoden erhalten statische
Gegenstücke das Präfix `mu_static_`. Für JavaScript-Klassen mit statischen
Mitgliedern oder Settern bei der Vorbereitung `target: 'php'` angeben.
Der PHP-Klassenpfad unterstützt bis zu 16 Ebenen einfacher Vererbung. Für
JavaScript mit `PrepareClassArtifact` die Basisklassen in `bases` angeben.
Alternativ die Klassen gemeinsam in Quellreihenfolge an CompileSource geben.
Ein expliziter abgeleiteter Konstruktor beginnt mit `super(...)`. Die eigenen
Feldinitialisierer laufen danach, vor den übrigen Konstruktoranweisungen.
Ohne eigenen Konstruktor werden die Argumente an die Basis weitergeleitet.
Überschreibungen erfordern kompatible Signaturen. `super` adressiert die
Basismethode oder den Basis-Accessor, während `this` dynamisch auflöst.

Private Instanz- und statische Felder mit `#` sowie TypeScript-Felder und
Parameterfelder mit `private` werden als private PHP-Eigenschaften ausgegeben.
Gleichnamige private Felder unterschiedlicher Deklarationsklassen bleiben
getrennt. Der Zugriff auf ein statisches #feld über this verlangt die
deklarierende Klasse. Private Instanz- und Klassenmethoden mit `#` oder
TypeScript-`private` sowie private Getter und Setter bleiben in PHP privat.
Für unterstützte Callback-Signaturen liefert `const f = this.#twice` einen
stabilen Funktionswert ohne Empfänger. Ein Zugriff auf `this.x` beim
freien Aufruf scheitert. `this.#plus.bind(this)` bindet die aktuelle Instanz.
Bei `this.#plus.bind(other, 2)` werden der Empfänger und das erste Argument
einmalig beim Binden ausgewertet. Das funktioniert auch mit extrahierten
Methoden und typisierten freien Funktionen. Erneutes Binden behält den
ursprünglichen Empfänger. Öffentliche Daten können von anderen Instanzen
oder Datenobjekten stammen. Ein privates Instanzfeld erfordert beim Zugriff
weiterhin eine Instanz der deklarierenden Klasse oder ihrer Unterklassen.
Die verbleibende Signatur muss zum Callback-Profil passen. Bei `fn.bind(null, ...args)` werden die Argumente beim Binden kopiert.
Die Anzahl muss zur geprüften Callback-Signatur passen. Entnommene
Methoden mit `super` bleiben ausgeschlossen.

CompileTypeScriptProject verknüpft relative benannte, Default- und
Namespace-Importe. Das README-Beispiel zeigt zwei virtuelle Dateien.
Der Linker trennt Modulbindungen anhand der geprüften TypeScript-Symbole
und vergibt bei Kollisionen interne Namen im gemeinsamen PHP-Code.
Das erzeugt keine öffentlichen PHP-Namespaces. Ein Namespace kann über
`catalog.Price` oder `catalog["Price"]` gelesen werden. Auch `catalog[key]` ist für bis zu 128
geprüfte Stringliterale möglich, etwa mit `key: "min" | "max"` oder
`keyof typeof catalog`. Die möglichen Exporte benötigen kompatible Typen
oder Callback-Signaturen. Der Schlüssel wird einmal ausgewertet und nur
der gewählte Export gelesen. Ungültige Schlüssel am PHP-Einstieg führen
zu TypeError. Die Weitergabe des Namespace-Objekts bleibt ausgeschlossen.
Benannte Bindungen bleiben aktuell, ein Default-Ausdruck wie
`export default count` übernimmt den Wert beim Initialisieren.
Klassen vor ihrer ersten Verwendung bereitstellen. Zyklische Basisketten
bleiben ausgeschlossen.

Für PHP kann eine asynchrone TypeScript-Funktion im virtuellen Projekt ein
Modul verzögert initialisieren, etwa mit folgendem Einstieg.

```ts
export async function Read(): Promise<number> {
    const prices = await import("./prices");
    return prices.Minimum();
}
```

Der generierte PHP-Aufruf `mu_Read()` liefert jetzt ein `MuPromise`.
Im CLI-Programm liefert `MuPromise::await(mu_Read())` das Ergebnis oder
wirft bei einer Ablehnung eine Ausnahme. Mit `MuPromise::drain()` lassen
sich anstehende Aufgaben ohne Rückgabewert abarbeiten. Ein ungelöstes
Promise ohne ausführbare Aufgabe führt bei einem wartenden PHP-Aufrufer
zu einer LogicException. Die Warteschlange verwendet PHP-Fibers und
verarbeitet Reaktionen in Einfügereihenfolge. `MuPromise::await` wartet
bei Bedarf auch auf registrierte Timer und Streams. `MuEventLoop::run()`
arbeitet bis zur letzten Registrierung, `MuEventLoop::tick(false)` prüft
ohne Wartezeit. Für die Einbettung in eine andere Schleife zusätzlich
`MuPromise::drain()` aufrufen.

`setTimeout`, `setInterval`, `clearTimeout`, `clearInterval` und
`queueMicrotask` sind verfügbar. Die Zeitbasis ist monoton. Ein Intervall
bleibt bis zum Abbruch aktiv. Timer garantieren keine exakte Ausführungszeit.
Ein PHP-Host kann lesbare oder beschreibbare Streams über
`MuEventLoop::readable($stream)` und `MuEventLoop::writable($stream)`
als Promise beobachten. Für eine abbrechbare einmalige Registrierung
liefert `MuEventLoop::watch` eine ID für `MuEventLoop::cancel`.
Das folgende Beispiel setzt einen geöffneten, nicht blockierenden Stream voraus.

```php
$target = new MuEventTarget();
$id = MuEventLoop::watch($stream, static function ($ready) use ($target) {
    $target->emit('data', fread($ready, 4096));
});
```

Der Host übergibt das Ziel an generierte Funktionen mit
`addEventListener`. Er verwaltet die Lebensdauer des Streams und meldet
ihn vor dem Schließen ab. Nur Streams, die das lokale PHP mit
`stream_select` überwachen kann, sind geeignet. Die Ereignisbrücke bildet einen lokalen Baum aus EventTargets.
Die Zustellung berücksichtigt Capture, Zielphase, Bubbling, Abbruch,
passive und einmalige Listener, AbortSignal, handleEvent und on-Handler.
dispatchEvent liefert bei wirksamer Standardverhinderung false.
Für die Fehlermeldung aus Listenern kann der PHP-Host
`MuEventTarget::$reportError` mit einer Closure belegen.
Das folgende Beispiel liefert erst 1 und dann 3 als Phasennummern.

```ts
export function Phases() {
    const parent = document.createElement("section");
    const button = document.createElement("button");
    parent.appendChild(button);
    let phases = "";
    const record = (event: Event) => { phases += event.eventPhase; };
    parent.addEventListener("ready", record, true);
    parent.addEventListener("ready", record);
    button.dispatchEvent(new CustomEvent("ready", { bubbles: true }));
    return phases;
}
```

Der lokale Baum unterstützt offene und geschlossene Shadow Roots, einfache
Slot-Zuordnung und die Anpassung von target und relatedTarget an der Grenze.
Er simuliert synthetische Ereignisse und ausgewählte Eigenschaften von
Maus-, Tastatur- und Eingabeereignissen.

### Eingabe und Formularaktionen in PHP

Die CLI liest nur dann eine UTF-8-Zeile, wenn der Host ausdrücklich
`MuInput::readLine($feld, STDIN)` aufruft. `MuInput::key($feld, "Enter")`
und `MuInput::pointer($button, 12, 7)` übernehmen einzelne Eingaben vom Host.
Bei pointer bestimmt der Host das Zielelement. Die erzeugten Ereignisse haben
`isTrusted === false`. Die einfache Textbearbeitung unterstützt Anhängen
und Rückschritt. Die Laufzeit wertet Fokus, Tastaturereignisse, beforeinput,
input und change aus. preventDefault kann die jeweilige Aktion abbrechen.

```ts
export function Search() {
    const form = document.createElement("form");
    const field = document.createElement("input");
    form.action = "/search";
    field.name = "q";
    field.required = true;
    form.appendChild(field);
    document.body.appendChild(form);
    return field;
}
```

Nach der Konvertierung kann ein PHP-Host die Funktion so verwenden.
Die Eingabe einer Zeile mit Enter löst die implizite Übermittlung aus.

```php
MuNavigation::configure("https://demo.invalid/start");
$field = mu_Search();
if (MuInput::readLine($field, STDIN)) {
    echo MuNavigation::location()->get("href");
}
```

Die Navigation verwaltet eine lokale URL und einen Verlauf mit assign,
replace, pushState, replaceState, back, forward, go, popstate und hashchange.
Die URL-Auflösung unterstützt einfache HTTP(S)-Adressen und relative Ziele.
Ein optionaler zweiter Parameter von configure ist eine PHP-Closure.
Sie erhält url, method, body, contentType, target und replace als Array.
Eine Rückgabe von false verhindert die Navigation vor dem Versand.
configure deaktiviert den Transport und hält die Navigation lokal.

Unterstützt werden Links, Schaltflächen, Checkboxen und Radiogruppen,
einfache Text- und Auswahlfelder, Standardwerte und Reset. requestSubmit
prüft unter anderem required und benutzerdefinierte Gültigkeitsmeldungen.
submit überspringt Gültigkeitsprüfung und submit-Ereignis. FormData enthält
benannte, aktive Felder und gegebenenfalls den auslösenden Button. Wiederholte
Namen bleiben erhalten. GET und POST verwenden standardmäßig URL-Kodierung.
Bei POST mit multipart/form-data überträgt das Formular auch Dateiinhalte.
GET enthält nur die Dateinamen.

### Zielerkennung und HTTP im PHP-Host

Das Beispiel setzt ein Formular mit Dateifeld und Submit-Button im Dokument
sowie einen vom Host geöffneten Binärstream voraus. Der Host legt den
erlaubten Ursprung fest. Ein Klick bei (40, 30) löst die Formularaktion aus,
wenn der Button dort das oberste aktive Element ist.

```php
MuNavigation::connect('http://127.0.0.1:8080/');
MuEventTarget::viewport(800, 600);
$button->setBounds(20, 20, 100, 40);
$field->selectFiles(MuUpload::fromStream($stream, 'sample.bin'));
MuInput::pointerAt(40, 30);
$status = MuNavigation::lastResponse()?->status;
```

elementFromPoint und elementsFromPoint verwenden Pixelrechtecke, zIndex,
Baumreihenfolge, Sichtbarkeit, pointerEvents und Überlaufgrenzen. Alternativ
zu setBounds dienen einfache Inline-Positionen und Größen in Pixeln. Eine
optionale Maske als fünftes Argument von setBounds erhält lokale Koordinaten.
pointerAt akzeptiert nach x und y die Maustaste und den Skalierungsfaktor.
Mit GD liefert das Dokument über renderPng() die aktuelle Ansicht als PNG.
Unterstützt werden einfache Element-, Klassen- und ID-Selektoren in style-Elementen,
Inline-Stile, Pixel- und Prozentgrößen, einfache vertikale Anordnung, einheitliche
Abstände und durchgehende Rahmen. Der Renderer zeichnet auf weißem Grund mit
Hexfarben, rgb() und ausgewählten Farbnamen. Text nutzt eine feste GD-Schrift.
Die Fläche ist auf 16.777.216 Pixel und maximal 16.384 Pixel je Achse begrenzt.
Im GD-Modus fehlen Flexbox, Grid und komplexer Textsatz.
Die optionale Treffermaske beeinflusst nur Zeigerereignisse.

```php
MuEventTarget::viewport(320, 180);
$doc = MuEventTarget::document();
$panel = $doc->createElement('section');
$panel->setAttribute('style', 'width:50%;height:60px;background:#046;border:2px solid blue');
$doc->get('body')->appendChild($panel);
$png = $doc->renderPng();
```

### Flexbox, Grid und Textsatz mit Chromium

Für das Browserlayout ruft der PHP-Host einmal useChromium auf. Er übergibt
absolute Pfade zu Node.js, Chromium und dem mitgelieferten Helfer render.mjs.
Der Helfer liegt im npm-Paket neben MuScalar.php. Die URL ergibt sich in Node.js
aus `new URL('render.mjs', PortableRuntimeSources.php)`. Wird die PHP-Laufzeit
in eine andere Datei eingebettet, bleibt der explizite Helferpfad erforderlich.
PHP benötigt proc_open. Für diese PNG-Ausgabe ist GD entbehrlich.

```php
MuEventTarget::useChromium($argv[1], $argv[2], $argv[3]);
MuEventTarget::viewport(480, 220);
$doc = MuEventTarget::document();
$grid = $doc->createElement('section');
$grid->setAttribute('style', 'display:grid;grid-template-columns:1fr 2fr;gap:12px');
$label = $doc->createElement('div');
$label->setAttribute('style', 'display:flex;align-items:center;justify-content:center');
$label->put('textContent', 'Kapitel 1');
$text = $doc->createElement('p');
$text->setAttribute('style', 'font:18px/1.5 sans-serif;overflow-wrap:anywhere');
$text->put('textContent', 'Grüße aus Düsseldorf — العربية — 日本語');
$grid->append($label, $text);
$doc->get('body')->appendChild($grid);
$png = $doc->renderPng();
$fragments = $text->textFragments();
MuEventTarget::useGd();
```

Der Helfer überträgt den unterstützten DOM-Baum in ein temporäres lokales
Chromium-Profil. Der Browser übernimmt Flexbox und Grid, Schriftwahl, Ligaturen,
bidirektionalen Text, Wort- und Zeilenumbruch sowie die Rasterung. Schriftabdeckung
und Silbentrennung hängen von lokalen Fonts, Sprache und Browser ab. Ohne
eigene Farbwahl startet das Dokument mit schwarzem Text auf weißem Grund.
getBoundingClientRect, getClientRects, clientWidth, clientHeight, scrollWidth,
scrollHeight und die Zielerkennung verwenden die Browsergeometrie.
textFragments() liefert dem PHP-Host Rechtecke der direkten Textabschnitte.
Eine Zeile kann mehrere Fragmente enthalten.

Die Anwendung läuft weiterhin in PHP. Der Helfer setzt Text über Textknoten
und übernimmt ausgewählte Tags, Attribute und lokale CSS-Regeln. Unbekannte
Tags erscheinen als div. useChromium eignet sich für einzelne Ansichten.
Für wiederholte Aufrufe hält useLiveChromium dieselbe Browserinstanz offen.
Bei gleichbleibender Baumstruktur aktualisiert der Helfer geänderte Knoten.
Ein Strukturwechsel baut die Ansicht neu auf. useGd beendet die Sitzung.

### Ressourcen, Shadow DOM und laufende Bilder

Der PHP-Host lädt jede Datei ausdrücklich mit loadResource über den
freigegebenen HTTP-Ursprung. Auch CSS-Abhängigkeiten müssen einzeln angegeben
werden. Unterstützt sind UTF-8-CSS, PNG, JPEG, GIF, WebP, WOFF und WOFF2.
Der Typ ist eine Vorgabe des Hosts. Für die Dateien gelten das HTTP-Limit und
insgesamt 32 MiB nach Base64-Kodierung der Binärdaten. clearResources und ein
neuer Aufruf von configure oder connect leeren den Bestand. Chromium erhält
die freigegebenen Inhalte über die lokale Pipe und ruft keine Dokument-URLs ab.
Einfache CSS-url()-Verweise werden relativ zur CSS-Datei aufgelöst.
Skripte, rekursive CSS-Importe und beliebige Netzwerkzugriffe sind ausgeschlossen.

Offene und geschlossene Shadow-Bäume unterstützen eigene Stile und benannte
Slots. Ein Zeigerereignis erreicht den inneren Knoten. Außerhalb des Shadow-Baums
erscheint dessen Host als Ziel. Schriftdefinitionen aus einem Shadow-Baum
stehen dem gesamten gerenderten Dokument zur Verfügung.

Das Beispiel erwartet ein freigegebenes Bild unter /tile.png. Der Host ruft
für jedes gewünschte Bild renderPng auf und kann die Bytes direkt weitergeben.

```php
MuEventTarget::useLiveChromium($argv[1], $argv[2], $argv[3]);
try {
    MuNavigation::connectAsync($argv[4]);
    MuPromise::await(MuEventTarget::loadResource('/tile.png', 'image/png'));
    $doc = MuEventTarget::document();
    $host = $doc->createElement('section');
    $doc->get('body')->appendChild($host);
    $shadow = $host->attachShadow(['mode' => 'open']);
    $tile = $doc->createElement('img');
    $tile->put('src', '/tile.png');
    $shadow->appendChild($tile);
    $index = 0;
    $draw = static function ($time) use (&$draw, &$index, $tile, $doc) {
        $tile->get('style')->put('transform', 'translateX(' . ($index * 5) . 'px)');
        $png = $doc->renderPng();
        echo strlen($png), PHP_EOL;
        if (++$index < 3) MuEventLoop::requestAnimationFrame($draw);
    };
    MuEventLoop::requestAnimationFrame($draw);
    MuEventLoop::run();
} finally {
    MuEventTarget::useGd();
}
```

requestAnimationFrame und cancelAnimationFrame arbeiten mit der PHP-Ereignisschleife.
Callbacks einer Runde teilen einen monotonen Zeitstempel in Millisekunden.
Das Zielintervall beträgt rund 16,7 ms. Der Aufruf von renderPng wartet auf die
Browserantwort und kann andere Ereignisse verzögern. Bildgröße, Dokument und
Rechner bestimmen die erreichbare Bildrate. Es gibt keine feste Echtzeitgarantie.

### HTTP-Transport

connect aktiviert GET und POST für denselben Ursprung einschließlich Port.
PHP benötigt allow_url_fopen und für HTTPS OpenSSL mit gültigem Vertrauen
in das Serverzertifikat. Weiterleitungen werden nicht verfolgt. Standardmäßig
gelten fünf Sekunden Stream-Timeout und je 8 MiB für Anfrage- und Antwortdaten.
connect überträgt synchron. Beide Modi puffern die Daten im Speicher. fetch liefert
ein Promise mit status, ok, url, bodyUsed und einmaligem text() oder json().
Als Body eignen sich Text, File, Blob oder FormData. Der Host gibt Dateien
über selectFiles frei. Ein Dateiname in File öffnet keinen lokalen Pfad.
Vollständige HTML-Validierung und der Austausch des Dokuments bleiben offen.

### Parallele HTTP-Anfragen

connectAsync setzt PHP-cURL mit asynchronem DNS voraus und meldet fehlende
Unterstützung sofort. Der Ursprung bleibt fest, Weiterleitungen sind gesperrt.
Der Timeout gilt hier für die gesamte Übertragung. Die Ereignisschleife bearbeitet
Anfragen, Timer und registrierte Streams gemeinsam. MuPromise::await treibt sie
bis zur Antwort an. MuEventLoop::run verarbeitet alle verbleibenden Aufgaben.

```php
MuNavigation::connectAsync('http://127.0.0.1:8080/');
$first = MuNavigation::fetch('/first');
$second = MuNavigation::fetch('/second');
$a = MuPromise::await($first);
$b = MuPromise::await($second);
```

Nach einer ausgelösten Formularnavigation liefert pendingResponse() das Promise
der letzten gestarteten Navigation. lastResponse() enthält erst nach erfolgreichem
Abschluss deren Antwort. Fehler und Zeitüberschreitungen lehnen das Promise ab.
Die lokale URL wechselt bereits beim Start der Navigation.

Unterstützt werden asynchrone Funktionen auf Modulebene, await, der
Promise-Konstruktor, resolve und reject, then, catch und finally sowie
all, allSettled, race und any. Die PHP-Ausgabe unterstützt dafür einen
begrenzten Ausdrucks- und Anweisungsumfang einschließlich Closures und
try/catch/finally. Asynchrone Instanz- und Klassenmethoden sowie private Methoden sind verfügbar.
Asynchrone Generatoren liefern MuAsyncIterator mit next, return und throw.
Mehrere Anforderungen werden der Reihe nach bedient. yield, yield* und
for await...of sind im unterstützten Anweisungsumfang verfügbar. Bei einem
vorzeitigen Abbruch schließt die Schleife den Iterator und wartet auf finally.
Eigene Objekte und Klassen können `[Symbol.asyncIterator]()` implementieren.
Die Schleife ruft die Fabrik einmal auf und speichert next. Sie prüft
die Ergebnisse und ruft bei vorzeitigem Abbruch ein vorhandenes return auf.
Bei Delegation mit yield* werden auch throw und return weitergereicht.
Der Symbolschlüssel ist unabhängig von der Stringeigenschaft asyncIterator.
Das PHP-Beispiel in der README verwendet einen asynchronen Generator als Fabrik.

Bei `const mod = await import(path)` kann der Pfad zur Laufzeit entstehen.
CompileTypeScriptProject bündelt bei freien Pfaden alle mitgelieferten
Projektmodule. Ein relativer Pfad wird vom importierenden Modul aus
aufgelöst. Die Auflösung akzeptiert .ts, .js, endungslose Pfade und
index.ts in Unterordnern. Unbekannte Pfade, absolute Pfade und Ausbrüche
aus dem Projekt führen zur Ablehnung. PHP liest dafür keine Dateien.
Erst beim Import startet die Initialisierung einschließlich der statischen
Abhängigkeiten. Wiederholte Importe teilen Namespace, Zustand und Fehler.

Für PHP unterstützt CompileSource initialisierte let- und const-Bindungen vor
oder nach Funktionsdeklarationen. In JavaScript den Typ vor dem Bezeichner
annotieren, etwa `const /*#double*/ seed = next();`. Bei einfachen skalaren
Literalen reicht der Wert. CompileTypeScriptProject verknüpft relative benannte
Importe und Nebenwirkungsimporte. Typimporte lösen keine Initialisierung aus.
Die Initialisierung läuft einmal pro Graph. Zugriffe vor der Initialisierung
scheitern auch in Zyklen. Alle Fragmente in Ausgabereihenfolge einbinden.
Ein Graph benötigt mindestens eine Funktion oder Klasse. Beliebige Top-Level-Anweisungen, Schleifenclosures,
Bitoperationen und allgemeine Parameterdefaults bleiben offen. `npm run verify:php` verwendet MU_PHP
(Pfad zur CLI), die lokale Windows-Testinstallation oder php aus PATH. Geprüft mit
PHP 8.4.29. Netzwerk- und Pixeltests verwenden cURL und GD. Für die
Browserprüfungen MU_CHROMIUM setzen oder einen erkannten Browser verwenden.
Bei fehlendem Browser meldet der Prüflauf die Auslassung. Beispiel in der README.

## Bestandsaufnahme

Die Historie von µJS2CS bleibt im Repository erhalten. `ConvertMethod` ist der
ältere kommentargesteuerte C#-Einstieg. `ConvertMethodSource` und `ConvertClass`
ergänzen C#, C++, Rust/WASM, Java und direkte Swift-Ausgabe. Deren unterschiedliche,
begrenzte Verträge stehen in `TARGETS.json` und den jeweiligen Fachleitfäden.

Die bisherigen Kotlin-/Python-/Go-Angebote unter `/bindings` sind Hostanbindungen,
keine direkten Generatoren. TypeScript-API-Deklarationen sind kein Eingabe-Frontend.
Diese Unterscheidung ist für den Ausbau verbindlich. Die früheren Releaseeinträge
beschreiben historische Stände, keine vollständige aktuelle Konvertierungsmatrix.

Belege: `src/index.mjs`, `src/source.mjs`, `src/class.mjs`,
`src/backends`, `src/ir/pure.mjs`, `src/bindings.mjs`, `src/index.d.mts`,
`TARGETS.json`, `RELEASES.json`, Git-Historie und die bisherigen Release-PRs.
Weitere früher verbindlich zugesagte Eingabesprachen neben JavaScript/TypeScript
sind in der bisherigen Bestandsaufnahme nicht belegt. Ausgabesprachen bleiben
C#, C++, Rust, Java, Swift, Kotlin, Python, Go, PHP sowie die noch zu konkretisierende
direkte TypeScript-Ausgabe. WASM ist ein Artefaktziel mit Rust als Zwischensprache.

## Neue, tatsächlich implementierte Grundlage

`gulp-mu-js2xxl/compiler` bietet `CompileSource` und `CompileBatch`. Der neue
Einstieg liefert deklarierte Methodenfragmente, keine heimlich ausgeführten
Eingabeprogramme. Batch-Einheiten sind unabhängig; dies ist noch kein Modullinker.
Die bisherigen Root-Exports, Klassen- und Binding-APIs bleiben erhalten.

`CompileTypeScriptProject('source.ts', files, options)` löst zusätzlich explizite
`import type`-Abhängigkeiten aus einem übergebenen virtuellen Dateibestand auf und
prüft sie zusammen mit dem Einstieg. Der Einstieg muss derzeit `source.ts` heißen.
Fehlende oder ungültige Importe werden diagnostiziert. Benannte Wertimporte von
skalaren Funktionen sind in einem begrenzten, deklarationsbasierten Modulgraphen
für Python, Kotlin, Go und PHP verbunden. PHP unterstützt zudem initialisierte const- und let-Bindungen. Umbenannte
Funktionsimporte sind mit expliziten `number`-/`boolean`-Typen, `number[]`, `boolean[]`,
den unten beschriebenen Map/Set- und Iterator-Typen sowie
numerischen Callback-Signaturen mit bis zu drei Parametern und `() => boolean`
unterstützt. In Graphen
mit Wertimporten können nichtgenerische Typ-Aliase und Interfaces als Typimport
ebenfalls umbenannt werden. Für Python, Kotlin und Go gelten weitere Grenzen. Andere
Aliasformen, zyklische Importe, Initialisierungscode sowie Default- und Namespaceimporte werden
abgewiesen. Namenskollisionen dürfen nicht still zusammenfallen. Quellpositionen
der gebündelten Analyse beziehen sich auf den zusammengefügten Text und tragen
`analysis.locationBasis: 'linked-source'`. Allgemeine Laufzeitverknüpfung bleibt offen.
Die Dateinamen sind relative
`.ts`-Pfade ohne `..`, und es werden keine Projektdateien vom Datenträger geladen.

Das TypeScript-Frontend verwendet die gepinnte TypeScript-Compiler-API. Es prüft
den vollständigen Eingabetext, liest Parameter-, lokale und inferierte Rückgabetypen
vor dem JavaScript-Emit aus und bewahrt Typangaben sowie Quellpositionen im Ergebnis.
Diese Typen steuern die anschließende Konvertierung. Syntaxentfernung allein wäre
kein Ersatz dafür. Primitive Zahlen und Booleans werden auf Number64/Boolean
abgebildet. Typaliase und Interfaces bleiben als Analyseinformationen erhalten;
das bedeutet noch keine allgemeine Unterstützung ihrer Verwendung in Zielcode.
Homogene numerische und boolesche Literal-Unionen sowie Generics mit entsprechend
skalaren Grenzen werden geprüft und auf diesen Vertrag abgebildet. Gemischte,
nullbare oder unbeschränkte Typen bleiben ausgeschlossen.

Die neue direkte Python-/Kotlin-/Go-Ausgabe verwendet dieselbe gebundene skalare IR
wie der bestehende erste C#/C++-Migrationspfad. Sie benötigt weder Rust-FFI noch
einen JavaScript-Interpreter. Kleine, mitgelieferte Zielsprachenhelfer erhalten
IEEE-754-Teilung, NaN, Unendlichkeiten, negative Null, min/max und JS-Rundung.
Go-Konstanten und Zwischenergebnisse dürfen keine beliebig genaue Konstantenrechnung
oder abweichende zusammengezogene Gleitkommaoperationen einschleusen.

Implementiert sind begrenzte Number64-/Boolean-Funktionen, dichte numerische Arrays,
initialisierte lokale Variablen, Blockbindungen, if/else, return, arithmetische und logische
Ausdrücke, bedingte Ausdrücke und die geprüften Math-Intrinsics. Andere Formen
werden ausdrücklich diagnostiziert. Insbesondere fehlen in diesen drei neuen
Generatoren noch allgemeine Mutation, Schleifen, Strings, allgemeine Arrays/Collections,
allgemeine Klassen und allgemeine Closures. Es gibt keinen Interpreter-Fallback.

### String-, Objekt- und gemischte Schlüssel; Iteratorverbraucher

`Map<string, number>`, `Map<unknown, number>`, entsprechende primitive
Schlüsselunionen sowie `Set<string>`/`Set<unknown>` verwenden den gemeinsamen
Schlüsseltyp `MuKey`. JavaScript-Annotationen: `geniter` für entries/gemischte Iteratoren, `keymap`, `keyset`, `key`,
`key[]`, `keyiter`, `keystep`. TypeScript unterstützt die passenden
MapIterator-/SetIterator-/IteratorResult-Typen und geprüfte Modul-Aliase.
Zahlen, Boolean, String, null und undefined bleiben getrennte Schlüsselarten;
1, true und "1" sind drei Schlüssel. SameValueZero gilt für die Zahlenart;
strikte Vergleiche behalten dagegen das JavaScript-Verhalten von NaN bei.

Objektliterale mit eigenen Datenfeldern und unterstützte Collection-/Iterator-/Schrittobjekte
können als Identitätsschlüssel dienen. Aliase bleiben identisch, neue Objekte sind
verschieden; Feldänderungen ändern die Schlüsselidentität nicht. Geschachtelte Datenobjekte,
Referenzzyklen und ausdrücklich als `key`/`unknown` geführte dichte Arrayobjekte sind
unterstützt. Gewöhnliche statisch typisierte Zahlenarrays behalten ihren bisherigen
Vertrag. Symbole und beliebige native Klassen als Schlüssel bleiben offen. Neben Binary64-Zahlen unterstützt MuKeyValueMap unter anderem Strings, boolesche Werte und Objektreferenzen. Host-Fabriken: `MuKeyFromNumber`, `MuKeyFromBoolean`,
`MuKeyFromString`, `MuKeyNull`, `MuKeyUndefined`, `MuKeyFromObject`;
letztere nimmt `MuKeyObject`, `MuObject` oder `MuArrayObject` entgegen.
`MuObjectFromEntries` und `MuArrayFromValues` bauen passende Hostwerte aus `MuKey`-Werten.

Strings sind unveränderliche `MuString`-Werte aus UTF-16-Codeeinheiten.
Astrale Zeichen, explizite Surrogatpaare, einzelne Surrogate, NUL und getrennte
Unicode-Normalformen bleiben erhalten. Literale, Übergabe/Rückgabe, Gleichheit
und UTF-16-`length` sind unterstützt; allgemeine Stringmethoden bleiben offen.
Python/Kotlin-Hosts verwenden `MuString.FromText`, Go `MuStringFromText` oder
`MuStringFromUnits`. Go-UTF-8-Strings nicht direkt als Laufzeitwerte übergeben.
Codeeinheiten aus Host-Arrays werden defensiv kopiert. Gemischte Schlüsselarrays
verwenden `MuKey`; bei nativen typisierten Schrittergebnissen bleibt nacktes
`step.value` ausgeschlossen, während
`step.value ?? fallback` auch tatsächliche null-/undefined-Schlüssel berücksichtigt.

Native Iteratoren liefern über `[Symbol.iterator]()` sich selbst zurück, Sets
einen neuen Werteiterator. `Array.from` und ein einzelner Spread (`[...it]`,
`[...set]`) konsumieren den Rest; Array-Spread erzeugt eine flache Kopie.
`for (const key of setOrIterator)` und `let`-Bindungen unterstützen break,
continue, frühes return und lebende Mutationen. Die Quelle wird einmal ausgewertet.
Closures und Objektmethoden im Schleifenrumpf halten getrennte
Bindungen pro Iteration; veränderliche `let`-Bindungen bleiben zwischen Closures
derselben Iteration geteilt. Python bindet dafür freie Werte bzw. Zellreferenzen
bei der Closure-Erzeugung. Verschachtelte Iterator-Schleifen propagieren frühe Returns.

`entries()` ist für alle sechs Map/Set-Verträge lebend unterstützt und erzeugt
frische Paararrays; Set-Paare enthalten zweimal denselben Schlüssel. Standard-Map-
Iteration verwendet entries. Zweierdestrukturierung (`for (const [k,v] of map)`)
ist möglich. Ein Abbruch beendet einen weiter referenzierten nativen entries-
Iterator nicht; der nächste Aufruf setzt seinen Cursor fort. Momentaufnahmen
halten referenzierte Schlüssel am Leben, verändern aber die Collection nicht.

Eigene synchrone Iteratoren aus Datenobjekten unterstützen `[Symbol.iterator]`,
`next()` und optionales `return()`. Objektmethoden, anonyme Function-Properties und unmittelbar als Eigenschaft
definierte Arrow-Funktionen akzeptieren bis zu acht geprüfte number-/boolean-/string-/key-Parameter; Methoden erhalten den tatsächlichen
Empfänger als `this`, Arrows erhalten ein vorhandenes lexikalisches `this`.
Eigene Felder unterstützen Lesen, Zuweisung und `??`; berechnete Namen
sind Strings bzw. geprüfte dichte numerische Indizes unter 1e9. Statische numerische
Namen werden beim Konvertieren normalisiert. Arrayobjekte erlauben Lesen und
Schreiben bestehender dichter Elemente, kein Wachstum und keine Längenänderung.
Spread-Eigenschaften und allgemeine Koerzionsregeln bleiben ausgeschlossen. Beim Lesen in skalare Kontexte müssen die tatsächlichen
Werte dem geprüften Zahlen-/Boolean-/Stringvertrag entsprechen; fehlende Werte
über `??` behandeln. Fehlende Returns und return ohne Wert liefern bei Objektmethoden undefined.

Der Iteratorvertrag prüft Iterator- und Schrittergebnisse als Datenobjekte, speichert
`next` bei Beginn und liest `return` erst beim Schließen. Normaler Abschluss und
ein Fehler aus `next` schließen nicht zusätzlich. `break`, frühes `return` und
Schleifenrumpffehler führen das optionale `return` aus. Bei einem Rumpffehler bleibt
dieser auch dann maßgeblich, wenn das Schließen ebenfalls fehlschlägt. Eingabewerte
für `next`, Iterator-Helper, beliebige iterable Destrukturierung statt Paararrays,
Generatoren und Async bleiben weitere Arbeit. Dies ist ein geprüfter synchroner
Teilumfang, keine vollständige ECMAScript-Laufzeit.

```ts
export function Sum(): number {
    const source = {
        n: 0,
        next() { this.n = this.n + 1; return {value: this.n, done: this.n > 3}; },
        [Symbol.iterator]() { return this; }
    };
    let sum = 0;
    for (const value of source) sum += value;
    return sum; // 6
}
```

`verify-portable-object-iterators.mjs` prüft die tatsächliche Python-/Kotlin-/Go-
Ausführung einschließlich Objektmutation, entries, getrennten Captures, lexikalischem
this, Abbruch, verschachteltem Return, Fehlerpriorität und Modul-Aliasaufrufen.

### Prototypketten, Accessors und Methodenparameter

Datenobjekte unterstützen `Object.create(proto)`, `Object.getPrototypeOf`,
`Object.setPrototypeOf`, Literal-`__proto__` und den geerbten `__proto__`-Accessor.
Nullprototypen sind möglich. `Object.hasOwn` und `hasOwnProperty` unterscheiden
eigene von geerbten Feldern. Die intrinsische Object.prototype-Wurzel ist
identifizierbar und kann keinen neuen Prototyp erhalten. Zyklen werden vor einer
Mutation abgewiesen. Prototypänderungen an Arrayobjekten und fremden nativen
Klassen sowie weitere intrinsische Object.prototype-Methoden bleiben weitere Arbeit.

Getter-/Setter-Literale werden als Accessor-Eigenschaften gespeichert. Geerbte
Accessors und Methoden erhalten den ursprünglichen Empfänger. Eine Datenzuweisung
legt bei einem geerbten Datenfeld ein eigenes Feld an; ein geerbter Setter wird
hingegen aufgerufen. Objektliterale definieren eigene Felder und umgehen solche
Setter. Getter ohne Setter weisen Schreibzugriffe gemäß dem strikten Modulvertrag
ab; reine Setter liefern beim Lesen undefined. Numerische `+=`, `-=`, `*=`, `/=`,
Präfix-/Postfix-Inkrement und -Dekrement lesen den Wert vor der rechten Seite genau
einmal und schreiben über den Setter zurück. Die Methode selbst wird vor ihren
Argumenten ermittelt; ein Getterfehler verhindert deren Auswertung. Parameterzellen
und daraus zurückgegebene Datenobjektmethoden sind je Aufruf getrennt.

Fehlende key-Argumente bleiben undefined. Zusätzliche Argumente werden vollständig
in Reihenfolge ausgewertet und danach gegebenenfalls ignoriert. Fehlende oder
falsch typisierte skalare Parameter schlagen an der geprüften Hostgrenze fehl.
Methoden mit acht Parametern sind tatsächlich nativ geprüft, nicht nur als Ausgabe
akzeptiert. Der folgende Ausbau ergänzt Default-/Restparameter und super für
Datenobjektmethoden. Die folgende Erweiterung umfasst auch destrukturierte Parameter;
beliebige Signaturen bleiben weitere Arbeit.

TypeScript leitet Prototypvererbung aus Laufzeitmutation nicht automatisch ab.
Eine passende Strukturdeklaration bzw. ein bewusst gesetzter Strukturvertrag wird
für geerbte Felder benötigt. Die Runtime-Repräsentation darf durch Assertions
weiterhin nicht geändert werden; allgemeines any bleibt ausgeschlossen.

```ts
export function Run(): number {
    const prototype = {
        n: 1,
        get value() { return this.n; },
        set value(x: number) { this.n = x; },
        add(x: number) { return this.n + x; }
    };
    const child: typeof prototype = Object.create(prototype);
    child.value = 3;
    return child.add(2); // 5; prototype.n remains 1
}
```

`verify-portable-prototypes.mjs` prüft JavaScript, TypeScript und Modul-Aliase in
Python, Kotlin und Go gegen eine strikte JavaScript-Referenz. Abgedeckt sind
geerbte Accessors/Iteratoren, eigene Schattenfelder, einmalige Referenzauswertung,
Getter-/Argument-/Setterreihenfolge, gemischte Parameter, Parametercapturen,
Zyklus-/Immutable-Fehler, fehlende/zusätzliche Argumente und Lebensdauerproben.

Zurückgegebene sowie bedingt gewählte Closures lassen sich im bestehenden
begrenzten Signaturumfang direkt aufrufen. Callable und Argumente werden in
JavaScript-Reihenfolge genau einmal ausgewertet, auch bei veränderlichen Captures.

```ts
export function Mixed(): number {
    const map = new Map<unknown, number>();
    map.set(1, 2).set(true, 3).set("1", 4).set({}, 5);
    let total = 0;
    for (const key of map.keys()) total += map.get(key) ?? 0;
    return total; // 14
}
```

`verify-portable-mixed-keys.mjs` führt JavaScript, TypeScript und verknüpfte
TypeScript-Module in Python, Kotlin und Go aus. Es vergleicht Schlüsselarten,
UTF-16, Referenzidentität, Reihenfolge, lebende Mutation, Schleifen, Captures und
Host-Adapter mit der JavaScript-Referenz und prüft Iterator-Lebensdauer separat.


### Deskriptoren, Reflect und HomeObject

Für gewöhnliche Datenobjekte sind Object.defineProperty/defineProperties,
Object.create mit Deskriptoren, getOwnPropertyDescriptor(s), keys,
getOwnPropertyNames/Symbols sowie preventExtensions/isExtensible,
seal/isSealed und freeze/isFrozen enthalten. Datenfelder tragen writable,
enumerable und configurable; neue API-Definitionen haben standardmäßig false,
Literaldefinitionen true. Nicht konfigurierbare Felder werden vor der Mutation
geprüft, einschließlich SameValue mit NaN und unterscheidbarem +0/-0.
Deskriptorfelder werden auch geerbt und in JavaScript-Reihenfolge gelesen.
Bei defineProperties werden zunächst alle Deskriptoren konvertiert: Fehler dabei
ändern kein Feld. Ein Fehler während der anschließenden Anwendung kann bereits
definierte Felder stehen lassen. Die Tests prüfen beide Fälle.

Reflect unterstützt get/set mit explizitem Receiver, has, deleteProperty,
defineProperty, getOwnPropertyDescriptor, ownKeys, get/setPrototypeOf und
preventExtensions/isExtensible. Verweigerte Mutationen liefern false; ungültige
Zieltypen oder Deskriptoren werfen weiterhin Fehler. Normale Schreibzugriffe sind
strikt und werfen bei verweigerter Mutation. Reflect.apply ruft MuMethod-Werte
mit einem geboxten Argumentarray auf. Allgemeine native Funktionswerte und
ungeboxte skalare Arrayvariablen sind damit nicht überbrückt.

OwnKeys ordnet Arrayindex-Namen numerisch, danach übrige Strings in Einfügereihenfolge,
danach Symbole. keys filtert auf eigene enumerable Stringfelder, Names und Symbols
trennen die Schlüsselarten. Als Symbolschlüssel ist derzeit Symbol.iterator
unterstützt, keine allgemeine Symbolerzeugung. Array-Exotic-Deskriptoren,
Reflect.construct, Proxy und vollständige intrinsische Prototypen bleiben offen.

Objektmethoden behalten ihr ursprüngliches HomeObject auch bei Weitergabe.
super liest dessen aktuellen Prototyp und verwendet das tatsächliche this als
Receiver; ein geborgter Aufruf ändert HomeObject nicht. Getter werden vor den
Aufrufargumenten ermittelt. Schreibzugriffe und numerische Updates erhalten
Auswertungsreihenfolge und strikte Fehler. Arrow-Eigenschaften übernehmen
lexikalisches this/super, gewöhnliche Function-Eigenschaften kein eigenes super.
Dies erweitert Datenobjekte, keine super-Konstruktoren oder allgemeine
Interoperabilität mit dem getrennten vorbereiteten Klassenprofil.

### Default-, Rest- und destrukturierte Parameter

Getypte Methoden sowie Function-/Arrow-Eigenschaften initialisieren Parameter
geordnet pro Aufruf. Defaultausdrücke laufen ausschließlich bei undefined,
nicht bei null, false oder 0. Noch nicht initialisierte Parameter werfen bei
wirklichem Zugriff einen TDZ-Fehler; ein übersprungener Default darf auf spätere
Parameter verweisen. Mutationen früherer Parameter bleiben für den Methodenrumpf
sichtbar. Rest erhält jedes Mal ein frisches Array und kopiert zusätzliche Werte
in Reihenfolge. Getypte Annotationen und die vorhandene Hostgrenze gelten weiter.

Objekt- und Arraymuster können verschachtelt werden. Unterstützt sind umbenannte
Bindungen, berechnete Schlüssel, Defaultwerte auf beliebigen Musterebenen, ausgelassene
Arrayelemente sowie Objekt-/Arrayrest. Auch eine leere Objektbindung prüft auf null
und undefined. Computed Keys werden je Auftreten einmal vor dem zugehörigen Lesen
ausgewertet. Objektrest kopiert verbleibende eigene enumerable String-/Symbolfelder
als frische Datenfelder, liest Getter einmal und übernimmt keinen fremden Prototyp.
Arraymuster verwenden das synchrone Iteratorprotokoll, cachen next und überspringen
bei Löchern das Lesen von value. Vorzeitiger Abschluss oder ein Fehler beim Binden
schließt den Iterator; ein ursprünglicher Fehler hat Vorrang vor einem Close-Fehler.
Ein Fehler in next wird nicht durch einen zusätzlichen return-Aufruf verdeckt.
Stringiteration liefert Unicode-Codepoints, Objektindexfelder weiterhin UTF-16-Codeunits.

Eigenständige Funktionen mit Default-, Rest- oder Musterparametern verwenden jetzt
MuKey-Argumente mit variadischer Signatur: Python *muArguments, Kotlin vararg MuKey,
Go ...MuKey. Ihre Rückgabe behält den bisherigen Typ. Funktionen mit einfachen
Parametern behalten die bestehende feste native Signatur. Die neue Grenze erhält
fehlende Argumente/undefined; skalare Hostwerte müssen ausdrücklich geboxt werden.
Getypte Blätter unterstützen number, boolean, string und key/Datenobjekte; Restarrays
sind geboxt. Typisierte Arrays, Maps/Sets, Iteratoren, Schritte und die vorhandenen
skalaren Funktionssignaturen lassen sich nun ohne semantisch stille Kopien über
die komplexe Grenze weiterreichen. Zahl-/Bool-/Key-Arrays und skalare Funktionswerte
besitzen intern eigene Referenzträger. Arrayansichten greifen auf denselben Speicher
zu; getrennte leere Arrays bleiben auch in Go unterschiedliche Identitäten.
Maps/Sets/Iteratoren behalten ihre bestehenden Referenzen. Boxen und Entboxen
bewahren den ursprünglichen Key, einschließlich Ansichten auf geboxte Datenarrays.
Kompatible Array- und Funktionssignaturen erhalten Ansichten mit unveränderter
kanonischer Identität, etwa number[] als unknown[] oder ein parameterloser Callback
als Ein-Parameter-Callback. Schreibzugriffe behalten die Typprüfungen des ursprünglichen
nativen Speichers; es gibt keine stillen Wertkoerzionen. Konkrete Map-/Set-Schlüssel-
und Wertrepräsentationen werden weiterhin geprüft, keine allgemeinen generischen
Collection-Varianzadapter zugesagt. Indizierte Zugriffe werten das ganze Literal
und dessen Seiteneffekte aus.

CompileSource verbindet geprüfte TS- bzw. annotierte JS-Funktionsaufrufe und rekursive
Aufrufe. Bei Spread wird jedes Argument vor dem folgenden Argument konsumiert.
Named TypeScript-Aliase reichen optionale/Restargumente zum Original weiter, ohne
dessen Defaults erneut auszuwerten. Optionale TS-Parameter behalten undefined.
Der Modulvertrag erlaubt zyklische benannte Importe zwischen Funktionsdeklarationen,
auch mit Alias. Der Linker erfasst jedes Modul einmal. CompileTypeScriptProject unterstützt für Python, Kotlin und Go zusätzlich
initialisierte const- und let-Bindungen. Relative Wert- und Nebenwirkungsimporte
laufen in Abhängigkeitsreihenfolge, reine Typimporte lösen keine Ausführung aus.
Aliase teilen ihre Bindung. Ein Zugriff vor der Initialisierung scheitert.
Alle Fragmente in Ausgabereihenfolge zusammen mit der Runtime verwenden.
Freie Anweisungen auf Modulebene und Top-Level-Await bleiben ausgeschlossen.
Unäre Callbacks unterstützen alle Kombinationen von number, string und boolean.
Beispielsweise bildet /*#strboolfn*/ einen String auf einen Wahrheitswert ab. TypeScript kann spätere
Parameterreferenzen bereits diagnostisch ablehnen, obwohl JavaScript einen bei
übersprungenem Initialisierer gültigen Aufruf erlaubt; Diagnostik bleibt aktiviert.

Closures und Objektmethoden in Defaultinitialisierern sind ergänzt. Parameterumgebungen
werden als gemeinsame Scope-Objekte mit TDZ-Slots gespeichert; Initialisierer und
Funktionsrumpf lesen und schreiben dieselben Bindungen. Eine Closure darf vor einer
späteren Parameterinitialisierung entstehen und nach dieser deren Wert lesen.
Ein vorzeitiger Aufruf oder Schreibzugriff wirft weiterhin einen TDZ-Fehler.
Getrennte Funktionsaufrufe besitzen getrennte Umgebungen. Eine gemeinsame Umgebung
kann andere Parameter bis zur Freigabe der letzten Closure mit halten; eine optimierte
Aufteilung nach freien Variablen ist noch nicht enthalten. Die native Prüfung umfasst
auch zyklische Umgebungen und Freigabe nach Verlassen der letzten Closure.
Unterstützt sind die vorhandenen Number-Closures mit null bis drei Numberparametern
und Boolean-Closures ohne Parameter; Arrow-Ausdrücke und anonyme Funktionen mit
einem einzelnen return sind möglich. Breitere Signaturen, benannte lokale
Funktionsausdrücke, Async und Generatoren bleiben weitere Arbeit.

Interne generierte Aufrufe verwenden Referenzträger über private mu_impl_-Funktionen.
Öffentliche einfache native Signaturen und Rückgabetypen bleiben durch Adapter
kompatibel. Ein roher Hostparameter wird dabei je Übergabe als Referenz übernommen;
Identität mehrerer separat importierter Hostwerte wird nicht über Funktionsadressen
oder globale Retentionstabellen geraten. Für explizit geteilte Hostidentität einmal
MuKeyFromNumberArray/BooleanArray/KeyArray bzw. MuKeyFromNumberFunction0/NumberFunction/
NumberFunction2/NumberFunction3/BooleanFunction0 erzeugen und denselben Key an die
komplexe Entry-Signatur weiterreichen. Der native Array-Speicher wird nicht kopiert.

Native-backed Arrays liefern beim Export denselben rohen Speicher zurück. Eine auf
ein geboxes Datenarray gerichtete Key-Arrayansicht kann dessen Key-Speicher direkt
zurückgeben. Eine solche Zahlen-/Boolansicht kann dagegen nicht als roher nativer
Container exportiert werden, ohne zu kopieren: Raw weist diesen Grenzfall ausdrücklich
ab. Innerhalb generierten Codes und über Key-APIs bleibt die gemeinsame Ansicht nutzbar.
Arraykopien, concat und Iterator-Momentaufnahmen kopieren weiterhin dort, wo JavaScript
eine Kopie verlangt. Geschlossene oder erschöpfte Ansichtsiteratoren geben ihren
Eigentümer frei.

Passende deklarierte Funktionen besitzen stabile Referenzen; Named Importaliases
verwenden dieselbe Referenz wie ihr Original. Funktionswerte sind auch in
Objekteigenschaften, Reflect.apply und Descriptor-Accessors aufrufbar. Allgemeine
arguments-/this-Semantik eigenständiger Funktionen sowie beliebige native Signaturen
bleiben offen. Dies ist keine vollständige ECMAScript-Freigabe.

```ts
export function Counter(
    n: number = 0,
    next: () => number = () => ++n
): () => number {
    return next;
}
export function Run(): number {
    const first = Counter();
    const second = Counter();
    return first() + first() * 10 + second() * 100; // 121
}
```

```ts
export function Sum(
    { start = 2 }: { start?: number } = {},
    [first = 3, ...tail]: number[] = []
): number {
    return start + first + tail.length;
}
export function Run(): number {
    return Sum() + Sum({ start: 4 }, [5, 6]); // 5 + 10 = 15
}
```

Für die komplexe Go-Signatur wird beispielsweise Mu_Basic() ohne Argumente oder
Mu_Basic(MuKeyUndefined(), MuKeyFromNumber(4)) aufgerufen. Ein bestehendes einfaches
Mu_Plain(x float64) bleibt unverändert. Eine generierte Funktion wird zusammen mit
der aktuellen passenden MuScalar-Runtime eingebunden.

```ts
export function Run(): number {
    const base = { n: 4, add(x: number) { return this.n + x; } };
    const child = {
        __proto__: base,
        n: 7,
        add(x: number = 2, ...rest: number[]) {
            return super.add(x) + rest.length;
        }
    };
    Object.defineProperty(child, "extra", { value: 3 });
    return child.add(undefined, 3) + Reflect.get(child, "extra"); // 13
}
```

### Map/Set und lebende Iteratoren

Der portable Vertrag umfasst `Map<number, number>`, `Map<boolean, number>`,
`Set<number>` und `Set<boolean>` (JavaScript: `nummap`, `boolmap`, `numset`, `boolset`).
Daneben unterstützen `keymap`/`keyset` gemischte Schlüsseltypen. Die spezialisierten
numerischen und booleschen Verträge bleiben erhalten.
`new Map()` erstellt eine leere Map; `new Set()` und `new Set(array)` erstellen ein
Set des jeweils deklarierten Typs. Unterstützt sind
`set`, `add`, `has`, `delete`, `clear`, `size`, Verkettung von `set`/`add`,
Referenzidentität durch `===`/`!==` und Referenzübergabe/-rückgabe. Numerische
Ausdrucksclosures dürfen diese Objekte einfangen und später verändern. Typisierte
Fabriken und Callback-Fabriken können über benannte Modul-Aliase verbunden werden.

Getaggte Zahlenwerte in Feldern und Argumenten erhalten negative Null. Erst beim
Speichern von Map-/Set-Schlüsseln wird Null normalisiert.
Schlüssel verwenden SameValueZero: alle NaN-Schlüssel sind gleich, und negative
Null wird zu positiver Null normalisiert. Aktualisieren erhält die Reihenfolge;
Löschen und erneutes Einfügen hängt hinten an. `keys()` und `values()` liefern
lebende Iteratoren: spätere Einfügungen werden gesehen, noch nicht besuchte gelöschte
Einträge übersprungen und Werte beim Besuch gelesen. `clear()` beendet einen Iterator
nicht vorzeitig; ein nach Ende abgeschlossener Iterator bleibt dagegen dauerhaft
beendet. Getrennte Iteratoren haben getrennte Cursor, Aliase teilen denselben Cursor.
`Array.from(iterator)` konsumiert den Rest und liefert eine unabhängige Momentaufnahme.
Boolesche Schlüssel ergeben `boolean[]`, numerische Werte ergeben `number[]`.
Boolesche Arrays unterstützen im begrenzten Vertrag Literale, Referenzübergabe,
Rückgabe und `length`; weitere Arrayoperationen bleiben ausgeschlossen.

`next()` liefert ein Schrittergebnis. `step.done === true` prüft das Ende;
`step.value ?? ersatz` liest den Wert mit einmaliger Schrittauswertung und verzögertem
Ersatz. `false` und `0` sind Werte und lösen den Ersatz nicht aus. Nacktes `value`
bleibt wegen des fehlenden allgemeinen undefined-Modells ausgeschlossen.
Annotationen: `numiter`/`booliter`, `numstep`/`boolstep`, `bool[]`; im TypeScript-
Frontend `MapIterator<number>`, `MapIterator<boolean>`, `SetIterator<number>` bzw.
`SetIterator<boolean>` und die passenden `IteratorResult`-Ergebnisse.
Iteratoren halten ihre Collection bis zum Ende am Leben und geben diese Referenz
beim Abschluss frei. Einfügesequenzen werden monoton gezählt; Kotlin und Go weisen
Zählerüberlauf ausdrücklich ab. Es werden keine gelöschten Einträge festgehalten.

`m.get(k) ?? ersatz` ist mit einmaliger Schlüsselauswertung und verzögerter
Auswertung von `ersatz` unterstützt. Gespeicherte Null und NaN bleiben Werte;
fehlende Einträge, null und undefined verwenden den Ersatz. Direktes `get` ohne Ersatz
ist für /*#valuemap*/ möglich. Für numerische Maps bleibt der Ersatz erforderlich.
Map-Konstruktoren aus Eintragspaaren, Reassignment der Collectionbindung,
`forEach`, breitere native Prototypen/Deskriptoren und Async bleiben offen.
Der Host verwendet die mitgelieferten `MuNumberMap`-/`MuNumberSet`- bzw.
`MuBooleanMap`-/`MuBooleanSet`-Laufzeitwerte,
liefert Zahlen als Binary64 und serialisiert parallele Zustandszugriffe.
Die geordnete lineare Implementierung dient der Semantik; Suchoperationen sind O(n).

```ts
export function Record(m: Map<number, number>, key: number): number {
    m.set(key, (m.get(key) ?? 0) + 1);
    return m.get(key) ?? 0;
}
```

Der erzeugte Zielcode benötigt weiterhin `PortableRuntimeSources[target]`.
`verify-portable-mapset.mjs` prüft die tatsächliche Python-/Kotlin-/Go-Ausführung
für JavaScript, TypeScript und den begrenzten TypeScript-Modulgraphen gegen JS.
`verify-portable-iterators.mjs` ergänzt boolesche Schlüssel, lebende Iteratoren,
geteilte Cursor, Abschluss, boolesche Closures und Fabriken über Modulgrenzen.

```ts
export function MakeDone(m: Map<number, number>): () => boolean {
    const iterator = m.keys();
    return () => iterator.next().done === true;
}
```

Prädikate mit null bis drei Zahlenparametern (boolfn0 bis boolfn3) können
gespeichert, zurückgegeben, übergeben und aufgerufen werden. Weitere Parametertypen für
Callbacks, Generatoren und Async bleiben offen.

ReadonlyMap<K, number>, ReadonlySet<K>, ReadonlyArray<T> und readonly T[] verwenden
für die unterstützten Typen dieselben Referenzen wie ihre veränderlichen Gegenstücke.
TypeScript prüft Schreibzugriffe vor der Ausgabe. Andere Aliase bleiben veränderlich.
Die Übergabe erzeugt keine eingefrorene Kopie. Beispielsweise unterscheidet der
Test CycleRun in test/fixtures/portable-native-bridges.mjs die Schlüssel 1 und "1",
übergibt dasselbe Array mit beiden Schreibweisen und ruft gegenseitig rekursive
Prädikate über zwei Module auf. Das Ergebnis ist 117.

Vorbereitete JavaScript-Klassen können über `PrepareClassArtifact` und
`ConvertClass` direkt nach Python, Kotlin/JVM und Go ausgegeben werden. Der
begrenzte Vertrag umfasst numerische und boolesche Konstruktorparameter sowie
unbedingte Zuweisungen dieser Parameter an eigene Felder. Methoden dürfen solche
Felder lesen und numerische Felder mit `=`, `+=`, `-=`, `*=`, `/=`, `++` und `--`
verändern. Auch explizit mit `bases` vorbereitete, azyklische Basisketten bis
höchstens 16 Klassen und Überschreibungen mit übereinstimmenden skalaren
Signaturen werden unterstützt. Jeder abgeleitete Konstruktor muss mit `super(...)`
und passenden skalaren Parametern beginnen. Direkte `super`-Methodenaufrufe mit
numerischem Ergebnis und bis zu drei numerischen Argumenten werden lexikalisch
an die Basis gebunden, auch über verschachtelte Aufrufe. Dynamische
Methodenzugriffe bleiben ausgeschlossen. Python und Kotlin verwenden native
Vererbung, Go bettet Basiszeiger ein und leitet überschriebene Methoden auch bei
Aufruf über den Basiszeiger weiter. Allgemeine Polymorphie und JavaScript-
Prototypsemantik sind damit nicht zugesagt.
Die Ausgabe der abgeleiteten Klasse enthält die Basis bereits; dieselbe generierte
Basis darf in derselben Zieleinheit nicht nochmals eingebunden werden.
Zugriffsmethoden,
statische, berechnete und private Mitglieder, dynamische Deskriptoren und
TypeScript-Klassen bleiben ausgeschlossen. Die API weist nicht unterstützte Formen ab.
Der Host stellt vollständig typisierte Parameter bereit und serialisiert parallele
Zugriffe. Wie beim skalaren Vertrag müssen die zugehörigen Laufzeithelfer eingebunden sein.

```js
import { PrepareClassArtifact } from 'gulp-mu-js2xxl/class';
import { ConvertClass } from 'gulp-mu-js2xxl';
const prepared = PrepareClassArtifact(
  'class Point { constructor(/*#double*/x){this.x=x;} Read()/*#double*/{return this.x;} }',
  { types: { x: 'double' } }
);
const python = ConvertClass(prepared, { target: 'python' });
```

Der erzeugte Typ heißt `MuClass_Point`, die Methode `mu_Read` (Go: `Mu_Read`).
Felder heißen in der Reihenfolge ihrer Konstruktorzuweisung `muField0`, `muField1`
usw. (Go: `MuField0`, `MuField1`); Go erzeugt Instanzen über `NewMuClass_Point`.
Das sind native Objekte; ihre Felder können vom Host zwischen Aufrufen geändert werden.
Diese Abbildung ist kein allgemeines JavaScript-Objektmodell.

Dichte `number[]`/`double[]` können erzeugt, unverändert referenziert, an Funktionen
übergeben, zurückgegeben, mit `.length` gelesen, mit argumentlosem `.slice()`
kopiert und mit `.concat()` mit genau einem weiteren dichten Zahlenarray zu einer
unabhängigen Kopie verbunden werden. Hosts müssen dichte
Zahlenarrays mit bereits als IEEE-754-Binär64 dargestellten Werten bereitstellen;
insbesondere erwartet Python `list[float]`. Löcher, dynamischer Indexzugriff, Schreiboperationen und
Arrayidentitätsvergleiche sind noch nicht Teil des Vertrags. Python verwendet Listen,
Kotlin veränderbare Listen und Go Slices; Rückgabe und Übergabe behalten den Bezug
auf denselben Inhalt. Hosts dürfen deren Länge während der Nutzung nicht verändern;
Go-Slice-Header modellieren keine allgemeine JavaScript-Arrayidentität. Sofort
aufgerufene synchrone Pfeilfunktionen mit typisierten Parametern und Ausdrucksrumpf
dürfen äußere Bindungen verwenden; Argumente werden einmal ausgewertet.
Numerische Pfeilfunktionen mit null bis drei numerischen Parametern
und numerischem Ausdrucksrumpf können zusätzlich gespeichert, zurückgegeben,
später aufgerufen und als Parameter übergeben werden. Für initialisierte numerische
`let`-Bindungen und numerische Parameter einschließlich eingefangener Bindungen
werden `++`, `--`, `=`, `+=`, `-=`, `*=` und `/=` unterstützt. `const` bleibt
unveränderlich; Boolean-, Objekt- und Arrayzuweisungen, `var`, weitere Operatoren,
Async und weitere Closure-Signaturen bleiben ausgeschlossen.

Mehrere Closures können denselben numerischen Zustand teilen; getrennte Aufrufe der
erzeugenden Funktion erhalten getrennten Zustand. Python nutzt interne Zellen,
Kotlin und Go nutzen ihre nativen Capture-Mechanismen. Zusammengesetzte Zuweisungen
lesen ihren linken Wert vor dem rechten Ausdruck, auch bei wiedereintretenden
Callbacks. Seiteneffektbehaftete Go-Ausdrücke erhalten explizit geordnete
Zwischenschritte. Die Prüfungen vergleichen Präfix/Postfix, Argumentreihenfolge,
Kurzschluss, `NaN`, Unendlichkeit und negative Null mit JavaScript. Der Host muss
gleichzeitige Zugriffe auf denselben Zustand serialisieren; synchroner Wiedereintritt
ist im geprüften Profil enthalten.

Im TypeScript-Profil können geprüfte skalare Funktionen derselben Datei einander
direkt aufrufen; Parameter und Rückgabewerte werden gegen die gebundenen Signaturen
geprüft. Alle ausgegebenen Methodenfragmente müssen gemeinsam in die Zielanwendung
eingebunden werden. Der oben beschriebene Modulpfad unterstützt zusätzlich benannte
Funktionsimporte zwischen Dateien.

Ein begrenzter Sonderfall ist der konstante Zugriff auf ein reines Arrayliteral,
etwa `[x + 1, x * 2][1]`. Alle Elemente werden semantisch geprüft; nur im
seiteneffektfreien IR-Profil darf die temporäre Arrayerzeugung entfallen.
Dynamische und ungültige Indizes sowie Seiteneffekte oder Funktionsaufrufe in Elementen werden dort
abgewiesen. Dieser Fall ist keine allgemeine Array- oder Collection-Unterstützung.

## Konvertierungsmatrix dieser Entwicklungsphase

| Eingabe | Ausgabe | Implementierung | Ausführungsnachweis |
|---|---|---|---|
| Annotiertes JS | C#, C++, Rust/WASM, Java, Swift | Bestehende unterschiedliche Verträge | Bestehende native Gates; kein Gleichstand aller Funktionen behauptet |
| JS | Python, Kotlin/JVM, Go | Direkter reiner Skalarvertrag mit dichten Zahlenarrays und begrenzten Closures | `verify:portable-scalar` gegen JS |
| Vorbereitete JS-Klasse | Python, Kotlin/JVM, Go | Typisierte Felder, numerische Feldmutation, eingeschränkte Basisketten und Überschreibungen | `verify:portable-scalar` führt native Klassen gegen JS aus |
| TS | Python, Kotlin/JVM, Go | Geprüftes Frontend + derselbe direkte Vertrag | `verify:portable-scalar` gegen dieselbe JS-Referenz |
| TS | C#, C++, Rust/WASM, Java, Swift | Neuer Frontendpfad an vorhandene Methoden-Emitter angeschlossen | Eigener vollständiger TS-Ausführungsnachweis noch offen |
| JS/TS | TypeScript | Direkter Emitter offen | Offen |
| JS/TS mit allgemeinen Klassen/Modulen/Generics usw. | Neue Ziele | Offen | Offen |

Kotlin wird hier als Kotlin-Quellcode mit Kotlin/JVM ausgeführt, nicht als Wrapper
um erzeugten Java-Code. Kotlin/Native und zusätzliche Betriebssysteme sind damit
nicht abgenommen. Die bestehenden Swift-Prüfungen unter Linux ersetzen keine
Apple-Geräteabnahme. Erfolgreiche Konvertertests sind keine Spielabnahme.

## Verwendung

```js
import { CompileSource } from 'gulp-mu-js2xxl/compiler';

const result = CompileSource(`
export function Add(a: number, b: number) {
    const sum = a + b;
    return sum;
}`, { language: 'typescript', targets: ['python', 'kotlin', 'go'] });

for (const output of result.outputs) {
    console.log(output.target, output.methods[0].source);
}
```

Die Fragmente enthalten `mu_Add` (Python/Kotlin) beziehungsweise `Mu_Add` (Go).
Parameter-/lokale Namen werden aus Bindungs-IDs erzeugt, damit Shadowing und
zielsprachliche Schlüsselwörter nicht kollidieren. `PortableRuntimeSources` liefert
URLs der drei Helperdateien. Python und Kotlin: Runtime und Methoden in einer
Datei zusammenfügen. Go: Runtime als Datei im Package `generated`, Methoden in
weiteren Dateien mit derselben Package-Zeile. Der Verifier zeigt komplette Hosts.
Importe und Modulverknüpfungen werden derzeit nicht automatisch erzeugt.

```sh
mu-js2xxl --input arithmetic.ts --targets python,kotlin,go --output generated.json
```

Die CLI schreibt ein neues JSON-Artefakt und überschreibt keine vorhandene Datei.
Quelltext wird nicht evaluiert. Fehlerhafte oder nicht unterstützte Eingaben
liefern einen Fehlercode. Konverterdiagnosen stehen getrennt von Zielcompilerfehlern.

Bestehende `//@CS`, `//@UCS`, Inline-Typmarker und Variantenblöcke bleiben in den
alten APIs erhalten. Im neuen TS-Profil werden konfligierende Typdirektiven nicht
stillschweigend bevorzugt: deren explizite Zusammenführung ist noch offen und wird
diagnostiziert. Dateiweite Direktiven im neuen Batch-/Dateieinstieg sind ebenfalls
noch offen; methodeninterne Direktiven folgen dem bisherigen Zielvertrag.

## Allgemeine Sprach-IDs und Build-Filter

`gulp-mu-js2xxl/languages` enthält ein unveränderliches Sprachverzeichnis und
`ResolveLanguage`/`LanguageVariants`. IDs sind kleingeschrieben und unabhängig von
Dateiendung, Zielplattform und Buildprofil. Das Verzeichnis behauptet keine
Compilerfähigkeit. Ein Filter darf beliebige eigene Tags weiterhin exakt behandeln.

| Sprache | Kanonische ID | Bisheriges Tag |
|---|---|---|
| JavaScript | `javascript` | `JS` |
| TypeScript | `typescript` | `TS` |
| C# | `csharp` | `CS` |
| C++ | `cpp` | `CPP` |
| Rust | `rust` | `RUST` |
| Java | `java` | `JAVA` |
| Swift | `swift` | `SWIFT` |
| Kotlin | `kotlin` | `KOTLIN` |
| Python | `python` | `PYTHON` |
| Go | `go` | `GO` |

Bekannte Kurzformen (`js`, `ts`, `cs`, `c#`, `c++`, `kt`, `py`, `golang`) werden
explizit aufgelöst. Die bestehenden Konverter-Targetwerte wie `cs` bleiben gültig.
`UCS` und `WJS` sind historische Profiltags, keine weiteren Programmiersprachen.
`WASM` bezeichnet das Artefaktformat. Dessen Wahl allein bestätigt keine vorhandene
Kompilierbarkeit einer Sprache nach WebAssembly.

```js
import { LanguageVariants } from 'gulp-mu-js2xxl/languages';

const variants = LanguageVariants({
    language: 'rust', artifact: 'webassembly', tags: ['Production']
}); // ['RUST', 'WASM', 'Production']

// Für die vorhandene generische Build-Filter-Schnittstelle:
const filterOptions = { variants: variants.join(',') };
// Für SelectSource / ConvertMethodSource:
const converterOptions = { target: 'wasm', variants };
```

Das Profil `browser` zu `javascript` ergänzt `WJS`; `unity` zu `csharp` ergänzt
`UCS`. Dies erfolgt ausdrücklich, nicht durch stilles Erweitern alter Taglisten.
`verify:language-filter` prüft die vorhandene generische ANY/ALL-/ONLY/NEVER-Auswahl
von gulp-mu-build-filter mit allen zehn IDs. Der Filter wird dabei nur gelesen.
Eine eigene direkte `language`-Option im Filter und eine unabhängig installierbare
gemeinsame µFamily-Registry sind noch nicht implementiert. Die Sprach-ID-Konvention
soll vor deren Einführung mit den anderen Paketen übernommen werden; kein zweites
abweichendes Verzeichnis anlegen.

Auch µVary akzeptiert das Array aus `LanguageVariants` als `variants` bei
`ComposeModels` und `GenerateClass`. Für `ONLY_ALL_OF`/`NEVER_ALL_OF` verwendet
µVary historisch die umgekehrte Mengenrichtung. Der lokale µVary-Entwicklungsstand
0.3.4 ergänzt daher `GenerateClass(models, {variants, targetAllMode: 'declared'})`:
Damit müssen alle deklarierten Tags aktiv sein, wie bei µJS2XXL; zusätzliche aktive
Tags bleiben erlaubt. Ohne Option bleibt das historische Verhalten erhalten.
`verify-language-vary.mjs` prüft beide Verträge und 600 Kombinationen gegen die
lokale µVary-Implementierung. **npm 0.3.3 enthält die neue Option noch nicht.**

```js
import { LanguageVariants } from 'gulp-mu-js2xxl/languages';
import { GenerateClass } from 'gulp-mu-vary/class-generator';

const variants = LanguageVariants({ language: 'javascript', profile: 'browser', tags: ['Custom'] });
const artifact = GenerateClass(models, { variants, targetAllMode: 'declared' });
```

## Integration und Zuständigkeiten

µVary liefert komponierte Quellen und Metadaten; Build-Filter erhalten die
annotierten Quellen, Cleanup folgt erst danach. µGulp ruft die APIs als Tasks auf.
Die vorhandenen Dashboardänderungen sind unabhängig und gehören nicht in diesen
Compileränderungssatz. Produktive Spielprojekte wurden nicht geändert.

Konvertierung und Datei-/WASM-Paketverschlüsselung bleiben getrennte APIs.
Sprach-IDs und Compilerziele ändern weder das Paketformat noch Rechte oder Lizenzen
verpackter Inhalte. Die MIT-Lizenz dieses Projekts bleibt erhalten.

## Weiterer verbindlicher Ausbau

1. Frontends/gebundene Typ-IR für Module, Imports, Klassen und den vereinbarten
   TS-Typumfang erweitern; Kommentare, Diagnosen und Quellpositionen durchgängig halten.
2. Gemeinsame Semantik für Mutation, Kontrollfluss, Strings/UTF-16, Collections,
   Identität, Closures, Klassen und Fehler auf alle vorgesehenen direkten Ziele
   übertragen. Keine bloßen Bindings als Erfüllung zählen.
3. TypeScript-Ausgabe, eigenständige Modul-/Projektartefakte und mehrfache Ziele
   vollständig implementieren; CLI, API und µFamily-Integration zusammen prüfen.
4. Jede tatsächlich vereinbarte Eingabe-/Ausgabekombination kompilieren und ausführen;
   Negativfälle, Seiteneffekte, Lebensdauer und alte µJS2CS-Verträge beibehalten.
5. README/Handbücher/Beispiele in acht Sprachen an den dann tatsächlich geprüften
   Umfang anpassen. Deutsche Quellen und Differenzübersetzung bleiben maßgeblich.
6. Gesamtabnahme einschließlich frischem Paket und verfügbarer Toolchains, danach
   ausdrückliche Releasefreigabe. Kein npm-Publish und kein Release-Tag vorher.

Dies sind offene Abnahmearbeiten, keine Absenkung des vereinbarten 1.0.0-Ziels.
Das zusätzliche µGulp-ready-Logo kann später ergänzt werden.

## Reproduzierbare Prüfungen

`npm test`, `npm run verify:types`, `npm run verify:portable-scalar` und
`npm run verify:targets`. Fehlende Compiler gelten als Fehler, nicht als bestandene
oder übersprungene Abnahme. Für Kotlin `MU_JAVA_HOME` (JDK 17+) und `MU_KOTLIN_HOME`
setzen; für Go ggf. `MU_NATIVE_WSL`/`MU_GO`, für Python ggf. `MU_PYTHON`.
Für die lokale neue Kotlin-Abnahme wurde das offizielle Compilerarchiv 2.5.0
verwendet, SHA256 `eed3e0c994d7588d27f74e80c5623a97118006d78ed2c5bb756af97903815a27`.
Toolchains und generierte Prüfprogramme gehören weiterhin unter `build`, nicht ins
Repository oder die NAS-Spiegelung. Die Erweiterung des Init-Manifests um Kotlin
bleibt als Integrationsarbeit offen.

## Praxisbeispiel für neun Ziele

In examples/shipping/rates.mjs berechnet ShippingCents die Versandkosten in Cent.
Die gemeinsame annotierte JavaScript-Funktion prüft Gewicht, Bestellwert und Expressversand.
Die elf Testfälle prüfen auch Grenzwerte und ungültige Bestellungen.

Mit npm run example:shipping erzeugt das Projekt unter build/shipping ausführbare
Quelltexte für C#, C++20, Rust, Java, Swift, Python, Kotlin und Go sowie die
Rust-Quelle für WebAssembly. npm run verify:shipping baut und startet die Programme,
instanziiert das WASM-Modul und vergleicht alle 99 Ergebnisse mit JavaScript und
festen Sollwerten. Die Werkzeuganforderungen stehen in examples/shipping/README.md.
Das Beispiel prüft den gemeinsamen skalaren Sprachumfang. Modulspezifische
Funktionen haben eigene Tests.
