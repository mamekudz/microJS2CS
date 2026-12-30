# Allgemeine Dateipakete ab µJS2XXL 0.8.0

Die neue API verschlüsselt beliebige Bytes unabhängig von deren Inhalt. Sie ist von
der Konverter-API getrennt. Das Paket bleibt MIT-lizenziert. Die Verwendung des
Werkzeugs ändert keine Rechte an eingegebenen Dateien, Spielen oder Medien.
Die Paket-APIs sind ab Version 0.8.0 verfügbar.

## Einstiege und APIs

| Import | Funktionen |
| --- | --- |
| `gulp-mu-js2xxl` | Unveränderte sieben Konverter-/Runtime-Exporte |
| `gulp-mu-js2xxl/package` | GenerateKey, ImportKey, EncryptBytes, DecryptBytes, InspectPackage, IsEncryptedPackage; PackageError und Formatkonstanten |
| `gulp-mu-js2xxl/node` | EncryptFile und DecryptFile sowie Schlüssel-, Byte- und Inspektionsfunktionen |
| `gulp-mu-js2xxl/browser` | LoadBytes, ImportKey, DecryptBytes, InspectPackage, IsEncryptedPackage, PACKAGE_MIME_TYPE |

Die Browsermodule importieren weder den Konverter noch Acorn oder Node-Module.
Node ab 20 und Browser mit Web Crypto in sicherem Kontext (HTTPS oder localhost)
sind erforderlich. Die Funktionen sind asynchron, außer Erkennung und Inspektion.
ByteView und ByteLimit sind technische Hilfsexporte, keine zusätzliche Ladepolitik.

`GenerateKey()` liefert 32 zufällige geheime Bytes. Der Aufrufer verantwortet
Aufbewahrung, Zugriff, Weitergabe und Rotation. `ImportKey(bytes)` erzeugt einen
nicht exportierbaren HKDF-CryptoKey. EncryptBytes/DecryptBytes akzeptieren entweder
32 Schlüsselbytes oder diesen CryptoKey. Es gibt keinen eingebauten gemeinsamen
Schlüssel, keine Passwortableitung und keine automatische Schlüsselablage.

## Paket erzeugen

```javascript
import { GenerateKey, EncryptBytes, DecryptBytes } from 'gulp-mu-js2xxl/package';

const key = GenerateKey(); // Geheim halten; nicht protokollieren oder veröffentlichen.
const metadata = {
    keyId: 'release-key-1', packageId: 'textures',
    release: '1.0.0', contentType: 'application/octet-stream'
};
const original = new Uint8Array([0, 128, 255]);
const packed = await EncryptBytes(original, { key, metadata });
const restored = await DecryptBytes(packed, { key, expected: metadata });
console.assert(restored.bytes.every((value, i) => value === original[i]));
```

Alle vier Metadatenfelder sind erforderlich: nichtleere Zeichenketten mit höchstens
256 UTF-16-Codeeinheiten, ohne Steuerzeichen; unbekannte Felder werden abgelehnt.
Die Metadaten sind öffentlich lesbar. Keine vertraulichen Pfade oder Zugangsdaten
darin ablegen. `expected` ist ein optionaler Teilvergleich gegen vertrauenswürdige
Aufruferdaten. Für geschützte Auslieferungen mindestens Paket und Release binden:
Authentifizierung allein verhindert keinen Austausch durch ein anderes gültiges Paket.

`EncryptFile(input, output, options)` verwendet dieselben Optionen. `DecryptFile`
schreibt auf ausdrücklichen Aufruf Klartext. Beide erstellen die Zieldatei exklusiv
und überschreiben keine vorhandene Datei. Elternverzeichnisse müssen existieren.
Lesen und Kryptografie erfolgen vollständig im Speicher. Ein Schreibfehler kann
eine unvollständige neue Zieldatei hinterlassen; diese nicht als fertiges Artefakt
aktivieren. Builds sollten eine separate Staging-Ausgabe verwenden.

## Browser und Anwenderdateien

```javascript
import { LoadBytes } from 'gulp-mu-js2xxl/browser';

// releaseKey wurde zuvor vom eigenen berechtigungsprüfenden Dienst geliefert.
const module = await LoadBytes('/assets/core.mux', {
    policy: 'encrypted',
    expected: { packageId: 'core', release: '1.0.0' },
    resolveKey: async (keyId, info, { signal }) => {
        if (keyId !== 'release-key-1') throw Error('Unknown key');
        return releaseKey;
    }
});
const { instance } = await WebAssembly.instantiate(module.bytes, imports);

// userFile ist eine vom Anwender gewählte File-Instanz; levelKey ist optional.
const level = await LoadBytes(userFile, {
    policy: 'allow-plaintext', key: levelKey, maxBytes: 1024 * 1024
});
validateLevel(level.bytes); // Beide Wege verlangen dieselbe fachliche Validierung.
```

`LoadBytes` akzeptiert URL/String, Response, Blob/File oder ArrayBuffer/Views.
Das Ergebnis enthält `bytes`, `encrypted`, `authenticated`, `metadata`.
Klartext hat `encrypted: false`, `authenticated: false`, `metadata: null`.
`policy` ist standardmäßig `encrypted`. `allow-plaintext` ist eine ausdrückliche
Freigabe für z. B. Anwenderlevel, nicht für ausgelieferte geschützte Module.

Ein übergebener `key` hat Vorrang vor `resolveKey`. Der Resolver erhält ausdrücklich
unauthentifizierte Headerdaten: Kennungen erlaubnislistenbasiert behandeln, niemals
Headerwerte direkt in Ziel-URLs umsetzen oder daraus Berechtigungen ableiten.
Anmeldung, Sitzung und serverseitige Schlüsselfreigabe implementiert die Anwendung.
`fetchOptions` reicht Optionen wie credentials an fetch weiter; `signal` erlaubt
Abbruch. Bereits laufende Web-Crypto-Operationen lassen sich nicht abbrechen; ihre
Ergebnisse werden beim abgebrochenen LoadBytes nicht zurückgegeben.

Erkannte verschlüsselte Pakete fallen bei Fehlern niemals auf Klartext zurück.
Der zusätzliche experimentelle MIME-Type ist `application/vnd.mu-js2xxl.encrypted`
(keine Behauptung einer IANA-Registrierung). Die Kennung funktioniert auch ohne MIME.
Bei diesem MIME-Type wird auch unter allow-plaintext keine Datei ohne Kennung
angenommen. Ist die Kennung beschädigt und kein MIME vorhanden, kann ein allgemeiner
Loader sie nicht zuverlässig von Klartext unterscheiden: Der Fachparser muss die
Datei ablehnen; für geschützte Inhalte stets policy=encrypted verwenden.

## Drahtformat Version 1

Alle Ganzzahlen im Header sind unsigned und Big Endian. Offset ab Dateibeginn:

| Offset | Länge | Inhalt |
| --- | --- | --- |
| 0 | 8 | ASCII MUXXLPKG |
| 8 | 1 | Formatversion 1 |
| 9 | 1 | Algorithmus 1: HKDF-SHA-256 plus AES-256-GCM |
| 10 | 2 | Länge der UTF-8-JSON-Metadaten, höchstens 4096 |
| 12 | 4 | Klartextlänge |
| 16 | 32 | Zufälliges HKDF-Salt |
| 48 | 12 | Zufällige AES-GCM-Nonce |
| 60 | variabel | JSON mit den vier Metadatenfeldern |
| danach | Klartextlänge + 16 | Ciphertext und 128-Bit-Tag |

Der gesamte Header einschließlich Magic, Längen, Salt, Nonce und Metadaten wird
als AES-GCM additionalData authentifiziert. HKDF verwendet SHA-256 und als info
die UTF-8-Bytes `mu-js2xxl/package/v1/aes-256-gcm`. Aus dem 32-Byte-Masterschlüssel
und einem frisch erzeugten 256-Bit-Salt wird pro Paket ein AES-256-Schlüssel
abgeleitet. Salt und 96-Bit-Nonce erzeugt ausschließlich der kryptografische
Zufallsgenerator der Plattform. Es gibt keine Option für feste Salts/Nonces.
Das verhindert versehentliche Wiederverwendung durch vom Aufrufer gesetzte Werte;
Zufallskollisionen sind probabilistisch, nicht mathematisch ausgeschlossen.
Masterkeys trotzdem pro Release/Schutzbereich trennen und regelmäßig rotieren.

Es werden ausschließlich Web-Crypto-Standardverfahren verwendet. Das Dateiformat
ist ein Container, kein selbst entwickelter Verschlüsselungsalgorithmus.
InspectPackage liefert `authenticated: false`, Version, Algorithmus, Metadaten
und Klartextlänge. Erst DecryptBytes authentifiziert Header und Inhalt.

## Grenzen und Fehler

Standardlimit sind 64 MB Klartext (1024-basiert). `maxBytes` setzt ein explizites
Limit zwischen 0 und 4294967295. Ein hohes Limit ist keine Speicherzusage. Der
Loader begrenzt auch Antworten ohne Content-Length während des Einlesens.
Ab 0.11.0 berücksichtigt die frühe Content-Length-Prüfung HTTP-Content-Encoding: kodierte Übertragungsgrößen werden nicht mit dekodierten Bytegrenzen verglichen. Die laufende Begrenzung dekodierter Bytes bleibt bestehen.
Verschlüsselte Dateien werden vollständig geprüft und entschlüsselt, bevor ihre
Bytes verwendet werden. Keine direkte Netzwerk-Streaming-Kompilierung von WASM.

Ciphertext, Klartext, Compiler und dekodierte Assets benötigen zeitweise parallel
Speicher. Die API schreibt im Browser weder Schlüssel noch Klartext in dauerhafte
Caches. Blob-URLs und Medienressourcen erstellt und verwaltet die Anwendung.
Temporäre Bytekopien werden nach Möglichkeit überschrieben; Browser, Compiler,
GC und Betriebssystem erlauben keine Zusage vollständiger Speicherlöschung.

Stabile PackageError.code-Werte umfassen INVALID_BYTES, INVALID_LIMIT,
INVALID_METADATA, INVALID_KEY, WEB_CRYPTO_UNAVAILABLE, SIZE_LIMIT,
ENCRYPTED_PACKAGE_REQUIRED, INVALID_PACKAGE, UNSUPPORTED_VERSION,
UNSUPPORTED_ALGORITHM, AUTHENTICATION_FAILED, CONTEXT_MISMATCH, INVALID_POLICY,
HTTP_ERROR, KEY_REQUIRED und FILE_CHANGED. Netzwerk-, Abbruch-, Dateisystem- und
vom Resolver geworfene Fehler werden weitergereicht. Keine Klartextausgabe bei
Authentifizierungsfehlern. Web-Crypto-Fehler bei der Verschlüsselung können ebenfalls
weitergereicht werden. Anwendungen zeigen verständliche Meldungen ohne Geheimnisse.

Release-Manifeste, Signaturen, Berechtigungssysteme, automatische Updates und
Offline-Lizenzierung sind nicht implementiert. Die expected-Prüfung ist eine
Schnittstelle dafür, kein Ersatz. Onlinefreigabe kann künftige Schlüsselabgaben
sperren, bereits gelieferte Schlüssel/Inhalte aber nicht zurückholen.

WASM selbst ist keine Verschlüsselung. Lokal verwendeter Inhalt ist zur Laufzeit
entschlüsselt verfügbar. Ein nicht exportierbarer CryptoKey ist keine sichere
Geheimhaltungsgrenze gegenüber der ausführenden Umgebung. Die Paketierung bietet
keinen vollständigen Kopierschutz und verändert keine bestehenden Lizenzpflichten.

Fachreferenzen: [Web Crypto AES-GCM](https://developer.mozilla.org/en-US/docs/Web/API/AesGcmParams)
und [Web Crypto deriveKey](https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/deriveKey).
