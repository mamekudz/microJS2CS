# Verschlüsselte Webausgabe und Service Worker

Ab 1.5.0 stellt `gulp-mu-js2xxl/site` den Node-Paketierer bereit.
`gulp-mu-js2xxl/service-worker` übernimmt die Auslieferung im Browser.
Der WASM-Build bleibt davon unabhängig. Die Eingabedateien müssen bereits
für die Veröffentlichung ausgewählt und vorbereitet sein.

## Öffentliche Ausgabe erstellen

```js
import { BuildWasm } from "gulp-mu-js2xxl/wasm";
import { PackageSite } from "gulp-mu-js2xxl/site";

const { bytes } = await BuildWasm({
    runtime: false, options: { rustCompatibility: false },
    methods: [{ name: "Twice", source: "function(/*#double*/x)/*#double*/{return 2*x;}" }],
    requiredExports: ["mu_Twice"]
});
const html = `<!doctype html><body><script type="module">
const {instance} = await WebAssembly.instantiateStreaming(fetch("./core.wasm"));
document.body.append(String(instance.exports.mu_Twice(3.5)));
</script>`;
const report = await PackageSite({
    project: "demo", version: "1.0.0", outputDir: "demo-release",
    access: "public-anonymous", cacheBytes: 4 * 1024 * 1024,
    files: [
        { name: "index.html", bytes: new TextEncoder().encode(html) },
        { name: "core.wasm", bytes }
    ]
});
console.log(report.release, report.files, report.cipherBytes);
```

Der Zielordner muss neu sein und sein Elternverzeichnis existieren. Das Beispiel
liefert im Browser 7. Zum Testen den erzeugten Ordner über localhost oder HTTPS
bereitstellen. Ein direkter Dateiabruf über `file:` genügt nicht. Der Server
muss `.mjs` als JavaScript ausliefern und für Startdateien, Manifest und Worker
eine erneute Versionsprüfung zulassen.

Alternativ kann ein Eintrag mit `{name:"audio/start.wav",path:"dist/start.wav"}`
eine lokale Datei übernehmen. Pro Eintrag genau eine Quelle angeben. Bei Bedarf
`contentType` festlegen. Unbekannte Typen erhalten `application/octet-stream`.
Der Paketierer führt keine automatische Verzeichnissuche oder Minifizierung
durch. Er prüft jeden verschlüsselten Inhalt durch erneutes Entschlüsseln.
Bild- und Tondaten bleiben bytegleich. Die Grenze pro Datei beträgt standardmäßig
128 MiB und ist mit `maxBytes` einstellbar. Das Manifest darf bis zu 8 MiB umfassen.

Jeder Build erhält eine eindeutige Release-ID. Das Manifest beschreibt die
Zuordnung von logischen Pfaden zu `packages/<sha256>.mux`. Der Worker prüft
den erwarteten Manifest-Hash, die Paketprüfsumme, Länge und authentifizierten
Metadaten. Die Startseite und die ausgelieferten Skripte müssen vertrauenswürdig
sein. Die Hashwerte sind keine unabhängige Signatur des Herausgebers.

## Verlustfreie Kompression und Abschnitte

`PackageSite` liest lokale Dateien über `path` abschnittsweise. Für bereits
vorhandene `bytes` bleibt die ursprüngliche Eingabe im Speicher des Aufrufers.
Jeder Abschnitt wird unabhängig verarbeitet. Die Standardeinstellung
`compression: "auto"` verwendet gzip nur bei einem kleineren Ergebnis.
Mit `"none"` entfällt der Kompressionsversuch. Die Einstellung am Dateieintrag
hat Vorrang vor der gemeinsamen Einstellung.

```js
import { PackageSite } from "gulp-mu-js2xxl/site";

const report = await PackageSite({
    project: "demo", version: "1.0.0", outputDir: "demo-media",
    access: "public-anonymous", compression: "auto",
    chunkBytes: 1024 * 1024,
    files: [
        { name: "core.wasm", path: "dist/core.wasm" },
        { name: "intro.m4a", path: "dist/intro.m4a", compression: "none" }
    ]
});
console.log(report.plainBytes, report.storedBytes, report.cipherBytes);
```

`chunkBytes` zählt die unkomprimierten Bytes je Abschnitt. Der Standard ist
1 MiB, erlaubt sind 64 KiB bis 16 MiB. Kleinere Abschnitte verringern den
Datenbedarf beim Springen in Medien. Sie erfordern mehr Anfragen, Pakete
und Manifest-Einträge. `maxBytes` bleibt die Grenze für die unkomprimierte
Gesamtdatei. `plainBytes`, `storedBytes` und `cipherBytes` bezeichnen die
Gesamtsummen vor Kompression, nach Kompression und nach Verschlüsselung ohne
Manifest und Startdateien. `chunks` zählt alle Pakete einschließlich einzelner
Dateien und `compressedChunks` die tatsächlich komprimierten Abschnitte.

Jeder Abschnitt erhält eine eigene authentifizierte Pakethülle. Der Kontext
bindet Release, Abschnittsnummer, Gesamtgröße, ursprüngliche Abschnittslänge
und Kodierung. Der Worker prüft erst Prüfsumme, Authentizität und Kontext.
Dann entpackt er gzip mit `DecompressionStream` und prüft die exakte Länge.
Transportkompression durch einen Webserver ist davon unabhängig. Die Option
`"none"` kann für bereits komprimierte Medien Rechenzeit sparen.

Der Worker liest weiterhin Manifest-Schema 1. Sobald eine Datei komprimiert
oder aufgeteilt wird, erzeugt der Build Schema 2 mit geordneten Abschnitten.
Worker, Startdateien, Manifest und Pakete einer Ausgabe gemeinsam ausliefern.
Das Paketformat einzelner `.mux`-Dateien bleibt unverändert.

## Schlüsselbereitstellung

- `public-anonymous` erzeugt ohne Vorgänger einen neuen öffentlichen Auslieferungsschlüssel
  im Manifest. Dies erschwert das direkte Übernehmen einzelner Dateien. Jeder
  Besucher kann die Inhalte zur Laufzeit verwenden. Private Schlüssel werden
  in diesem Modus als Eingabe abgelehnt.
- `external` erwartet zusätzlich `key` und `keyId`. Der Schlüssel bleibt
  außerhalb der Ausgabe. Der Betreiber muss im Ausgabeordner eine eigene
  `key-provider.mjs` mit dem benannten Export
  `resolveKey(keyId, {project, release, packageId})` bereitstellen. Sie liefert
  nach serverseitiger Berechtigungsprüfung das Schlüsselmaterial oder
  `undefined` bei fehlender Freigabe. Die Funktion läuft im Worker und wird
  für jede Anfrage aufgerufen. Ein Autorisierungsserver gehört nicht zum Paket.
  Keine Schlüssel in Modulquelltext, URLs, Logs oder dauerhaften Caches ablegen.
  Die Freigabe eines gemeinsamen Release-Schlüssels gilt technisch für alle
  damit verpackten Dateien. Eine spätere Sperre entfernt bereits ausgehändigte
  Daten nicht.

## Verhalten im Browser

Enthält die Dateiliste `index.html`, entstehen eine Startseite und
`boot.mjs`. Der Startcode registriert den Modul-Worker und wartet auf die
passende aktive Version. Eine eigene Startseite kann
`await RegisterSite(baseURL, report.release)` aufrufen und zur zurückgegebenen
URL navigieren. Der Basis-Pfad muss mit einem Schrägstrich enden. Der generierte
Worker nutzt `InstallSiteWorker`. Eigene Worker können mit
`CreateSiteHandler({...report, baseURL})` die Request-Verarbeitung integrieren.
Außerhalb von `game/<release>/` bleibt der übrige Webauftritt unberührt.
Veraltete Spielnavigationen führen zum lokalen Einstieg zurück. Veraltete
Ressourcenanfragen erhalten HTTP 409.

GET, HEAD und einzelne Bytebereiche einschließlich Suffix sind unterstützt.
HTTP 403 bedeutet fehlende Freigabe, 404 unbekannte Datei, 416 ungültiger
Bereich und 502 Lade- oder Integritätsfehler vor Beginn der Antwort. HEAD
und ungültige Bereiche benötigen keine Nutzdaten. Der Worker lädt für einen
gültigen Bereich nur betroffene Abschnitte. Bei mehreren Abschnitten prüft
er den ersten vor dem Versand der Header und liefert weitere nach Bedarf
über einen ReadableStream. Bei einem späteren Fehler bricht der Stream ab.
Der Empfänger muss das vollständige Lesen bzw. die erfolgreiche Kompilierung
abwarten und unvollständige Ergebnisse verwerfen. Ein Abbruch verhindert
weitere Abrufe, bereits laufende Anfragen können noch fertig werden.

Der Worker verwendet kein CacheStorage für Klartext. Öffentliche Anfragen
für denselben Abschnitt teilen einen laufenden Abruf. Ein optionaler RAM-Cache mit
Verdrängung der am längsten ungenutzten Einträge gilt nur im öffentlichen Modus.
`cacheBytes` ist standardmäßig 0. Das Budget umfasst aufbewahrte Klartextdaten,
nicht laufende Abrufe, Decoder oder den WASM-Speicher.

## Anwenderlevel getrennt laden

```js
import { LoadBytes } from "gulp-mu-js2xxl/browser";
const level = await LoadBytes(file, { policy: "allow-plaintext", maxBytes: 1024 * 1024 });
```

Diese Freigabe betrifft nur ausdrücklich gewählte Nutzerdateien. Das Spiel prüft
zusätzlich Format und Inhalt. Der Worker akzeptiert ausschließlich verschlüsselte
Pakete. Beschädigte Pakete werden niemals als Klartext nachgeladen.

Die lokalen Prüfungen laufen mit `npm test`, `npm run verify:site-browser`
und `npm run verify:package-browser`. Der Browsertest verwendet eine lokale
Testfreigabe und ein temporäres Chrome-Profil.

## Downloads begrenzen und wiederholen

Der Worker führt standardmäßig höchstens drei Paketabrufe gleichzeitig aus.
`concurrency` erlaubt 1 bis 16. Die Grenze gilt pro Handler bis zum Ende
der Prüfung und Dekompression. Meldet der Browser Datensparmodus oder
höchstens 2 GB Gerätespeicher, verarbeitet der Worker einen Abruf zur Zeit. Bei Netzfehlern und HTTP 408, 429, 500, 502,
503 oder 504 folgen standardmäßig zwei weitere Versuche. `retries` erlaubt
0 bis 5. `retryDelayMs` legt die erste Pause fest (standardmäßig 150 ms,
Verdopplung bis 5000 ms). Fehler bei der Authentifizierung einer neu
geladenen Datei führen zum Abbruch. Ein defekter Cacheeintrag wird verworfen.

`persistentBytes` erlaubt einen zusätzlichen Cache für verschlüsselte
Pakete in CacheStorage. Standardwert ist 0. Das Budget zählt Paketbytes
je Projekt und Basisadresse. Browser-Metadaten und Arbeitsspeicher kommen
hinzu. Der Worker entfernt bei Bedarf ältere Einträge. Der Cache enthält
weder Schlüssel noch Klartext. Bei gesperrtem Speicher lädt der Worker
direkt vom Server. Bei `external` gilt die Schlüsselfreigabe auch bei
Cachetreffern. Ein Manifestabruf und eine gültige Sitzung können weiterhin
erforderlich sein. Das ist keine Offline-Zusage.

## Folgeversion erstellen

```js
import { PackageSite } from "gulp-mu-js2xxl/site";

const common = {
    project: "demo", access: "public-anonymous", concurrency: 2,
    persistentBytes: 8 * 1024 * 1024, preload: ["core.wasm"],
    files: [
        { name: "index.html", path: "dist/index.html" },
        { name: "core.wasm", path: "dist/core.wasm" }
    ]
};
const first = await PackageSite({ ...common, outputDir: "out-a", version: "a" });
const next = await PackageSite({
    ...common, outputDir: "out-b", version: "b",
    previous: { outputDir: "out-a", manifestSha256: first.manifestSha256 }
});
console.log(next.reusedChunks, next.cipherBytes - next.reusedBytes, next.elapsedMs);
```

Der zweite Ausgabeordner ist vollständig. Der Paketierer prüft das alte
Manifest gegen den Digest aus dem vertrauenswürdigen Buildbericht und
vergleicht authentifizierte Inhalte. Unveränderte Abschnitte behalten ihre
Paketadresse. Das spart Übertragung bei Cachetreffern, kostet beim Bauen
aber zusätzliche Lesevorgänge. `reusedBytes` zählt verschlüsselte Bytes.
`storedBytes` und `plainBytes` zeigen die Größe nach und vor der Kompression.

Manifest-Schema 3 bindet wiederverwendete Abschnitte über `sourceRelease`
an den ursprünglichen Verschlüsselungskontext. Die aktuelle Ausgabe bleibt
durch ihren eigenen Manifest-Hash festgelegt. Bei geändertem Dateiumfang
werden alle Abschnitte der Datei neu erzeugt. Öffentliche Folgebuilds mit
`previous` übernehmen den öffentlichen Schlüssel. Für eine Schlüsselrotation
`previous` weglassen. Ältere Worker verstehen Schema 3 nicht.

## Vorladen und offene Tabs

`preload` ist eine geordnete Auswahl von Startdateien. Dafür sind index.html
und ein ausreichendes RAM- oder CacheStorage-Budget erforderlich. Bei
gemeldetem Datensparmodus entfällt das Vorladen. Für eigene Startseiten
nach RegisterSite und vor der Navigation kann die Anwendung stattdessen
PreloadSite aufrufen. Der Aufruf liest die Daten abschnittsweise.

```js
import { PreloadSite, RegisterSite } from "gulp-mu-js2xxl/service-worker";
const url = await RegisterSite(baseURL, report.release);
const stats = await PreloadSite(url, ["core.wasm"], {
    concurrency: 1,
    onProgress: ({ name, loaded, total }) => console.log(name, loaded, total)
});
console.log(stats.bytes, stats.elapsedMs, stats.skipped);
```

Im eigenen Worker erhält `onProgress` pro verarbeitetem Abschnitt Quelle,
Größen, Wiederholungen und Dauer einschließlich Wartezeit. RAM-Treffer
lösen keinen Download aus. `transferred` zählt die empfangenen Paketbytes
des erfolgreichen Abrufs ohne HTTP-Header und ohne Transportkompression.

```js
import { WatchSiteUpdates } from "gulp-mu-js2xxl/service-worker";
const stop = WatchSiteUpdates(location.href, ({ restart }) => {
    restartButton.onclick = async () => {
        await saveState();
        location.replace(restart);
    };
    restartButton.hidden = false;
});
```

Die Anwendung stellt restartButton und saveState bereit. Bei einer neuen
Worker-Version bleiben Anfrageparameter und Fragment beim Neustart erhalten.
Der alte Tab erhält für alte Ressourcen HTTP 409. Deshalb am sicheren
Speicherpunkt neu starten. `stop()` entfernt die Beobachtung.
