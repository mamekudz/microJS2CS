# Java/JVM in µJS2XXL 0.10.0

Implementiert in Version 0.10.0. `target: 'java'` ergänzt einen eigenen AST-Emitter und `JavaRuntimeSource` als achten Hauptexport. Die Ausgabe ist Java-Quelltext für eine JVM ab Java 17. Die vorhandenen C#-, C++20-, Rust/WASM- und Dateiverschlüsselungs-APIs bleiben erhalten. JavaScript-`ConvertMethod` bleibt der bisherige C#-Einstieg; für Java `ConvertMethodSource` oder `ConvertClass` verwenden.

## Direktes npm-Anwenderbeispiel

Zuerst das lokale Archiv in einem isolierten Verbraucher installieren: `npm install --save-dev ./gulp-mu-js2xxl-0.10.0.tgz`. Alternativ exakt aus npm installieren: `npm install --save-dev --save-exact gulp-mu-js2xxl@0.10.0`.

```js
import {writeFile, copyFile} from 'node:fs/promises';
import {ConvertMethodSource, JavaRuntimeSource} from 'gulp-mu-js2xxl';

const source = 'function(/*#double*/x)/*#double*/{return x * 2;}';
const methods = ConvertMethodSource('Twice', source, {target: 'java'});
await copyFile(JavaRuntimeSource, 'MuJs.java');
await writeFile('Demo.java', `public final class Demo {
${methods}
public static void main(String[] args) {
    System.out.println(mu_Twice(3));
}
}`);
```

```sh
javac --release 17 -Xlint:all -Werror MuJs.java Demo.java
java Demo
```

Ergebnis: `6.0`. Methoden und Klassenfabriken werden als statische Mitglieder ausgegeben und gehören in eine vom Anwender gewählte umgebende Java-Klasse. `MuJs.java` einmal im gleichen Package bereitstellen; bei benannten Packages eine identische Package-Deklaration vor beide Dateien setzen und den üblichen Java-Verzeichnisbaum verwenden. Es werden weder ein JDK installiert noch `.class`- oder JAR-Dateien durch den Konverter erzeugt.

## Umfang und Semantik

- Annotierte Parameter, lokale Variablen und Rückgaben, Defaults, var/let/const, if, switch, for/while/do, break/continue, Zuweisungen und Updates, bedingte und kurzschließende Ausdrücke.
- Number64-Arithmetik, explizite 32-Bit-Bitoperationen und unsigned right shift, geprüfte Integerablage und explizite Casts. `Math` umfasst die bereits begrenzte Rust-Kompatibilitätsmenge; `**`, `**=` und `Math.pow` berücksichtigen Sonderwerte und Nullvorzeichen. Transzendente endliche Ergebnisse sind nicht plattformweit bitgleich zugesagt.
- UTF-16-Strings, dichte Arrays/Unterarrays und rechteckige Arrays, List, Dictionary, Queue und Stack. Parameter, Rückgaben, Felder, Filterresultate und lokale Aliase bewahren Referenzidentität. Dictionaryzugriffe behalten die bestehende typisierte Defaultregel; optionale fehlende Properties liefern `undefined`.
- Typisiertes for-of über Arrays/Listen, `?.`, optionale Calls und `??`, `Object.assign` auf Daten-Dictionaries oder deklarierte Klassenfelder. Synchrone direkte some/filter-Arrow-Prädikate dürfen lokale Werte lesen/schreiben und lexikalisches `this` nutzen. Snapshot-Länge, aktuelle Elemente, Short-Circuit und Reihenfolge entsprechen dem bestehenden Rust-Vertrag.
- µVary-Klassenartefakte einschließlich Komposition, statischen Mitgliedern, Dispatch und gebundenen Methoden. Alternativ `/class` mit `PrepareClassArtifact` für eine annotierte ES-Basisklasse; Konstruktor-Kontrollfluss, Feldreihenfolge und Defaults bleiben erhalten.

Der Umfang entspricht dem **begrenzten annotierten Rust/WASM-Kompatibilitätsvertrag**, nicht vollständigem ECMAScript. Keine allgemeinen/entweichenden Closures, async, Generatoren, dynamischen Prototypen, sparse Arrays, Getter/Proxies, allgemeinen Iteratoren, Browserdienste oder automatischen Java-Frameworkbindungen. Optionale Calls der eingebauten Array-Hilfsmethoden werden ausdrücklich abgewiesen. Die ES-Klassenvorbereitung akzeptiert weiterhin keine Vererbung, static/private/computed/accessor/class-field-Syntax; statische Mitglieder sind über das bestehende µVary-Artefakt möglich. Vorwärtsreferenzen in Parameterdefaults werden diagnostiziert.

## JVM-Schnittstellen und Lebensdauer

`mu_Name(...)` ist der typisierte, feste Hostwrapper. `double`, `float`, `int`, `uint`, `long`, `ulong`, `bool` werden nach `double`, `float`, `int`, `long`, `long`, `java.math.BigInteger`, `boolean` abgebildet. Strings, Collections und Objekte verwenden `MuJs.Value`. Intern bleibt auch long/ulong JS-Number; oberhalb 2^53 sind nicht alle Ganzzahlen exakt. Ein BigInteger-Wrapper stellt keine beliebige Ganzzahlpräzision im JS-Kern her. Typgrenzen werden beim Eintritt und Speichern geprüft.

`mu_Name_value(MuJs.Value receiver, MuJs.Value... args)` erlaubt weggelassene Argumente oder `MuJs.UNDEFINED`, damit Defaults ausgewertet werden. Klassen bieten `mu_Class_new(...)`, `mu_Class_new_value(...)`, `mu_Class_statics()` und `mu_Class_Method(...)`; Instanzwrapper erhalten zuerst den Empfänger. Gebundene Methoden erhält der Host mit `object.get(MuJs.text("Method"))` und ruft sie mit `.call(...)` auf. Objekte und Callbacks leben über normale JVM-Referenzen; GC übernimmt auch Zyklen. Keine Wasm-Handle-Nummern oder expliziten retain/release-Aufrufe auf der JVM. GC-Zeitpunkte sind nicht garantiert. Mutable Zustände sind für einen Ausführungsthread vorgesehen und brauchen bei geteilter Nutzung eigene Synchronisation. Statischer Klassenstand wird einmal pro generierter Klasse/ClassLoader initialisiert.

Hostwerte werden beispielsweise mit `MuJs.number(3)`, `MuJs.bool(true)`, `MuJs.text("text")`, `MuJs.sequence("int[]", MuJs.number(1))` oder `MuJs.dictionary("Dictionary<string,double>")` erstellt. `get`, `set`, `call`, `number`, `string` und `truth` dienen dem Hostadapter. Java-`null` ist kein JS-null: `MuJs.NULL` verwenden. Typverletzungen und übersetztes throw führen zu `IllegalArgumentException`; JS-Error-Prototypen/Stackform werden nicht emuliert.

## Explizite Hostbindungen

| Option | Vertrag |
| --- | --- |
| `javaGlobals` | JS-Name → vertrauenswürdiger Java-Ausdruck, der `MuJs.Value` liefert |
| `javaFunctions` | JS-Funktionsname → Java-Methode mit `(MuJs.Value receiver, MuJs.Value... args)` |
| `javaConstructors` | JS-Konstruktorname → Java-Fabrik mit `(MuJs.Value... args)` |
| `javaTypes` | Alias → unterstützter annotierter Typ |
| `javaClassFields` | Klassenname → Feldname/Typ für geprüftes Object.assign bei einzeln konvertierten Methoden; ConvertClass ergänzt seine Felder selbst |
| `javaValueName`, `javaExportName` | Benennung der internen Wertmethode bzw. des Hostwrappers |
| `javaInternal`, `javaReceiver` | Nur Wertmethode ausgeben bzw. Empfängerargument im Hostwrapper hinzufügen |

Diese Bindungen sind überprüfter Buildcode, keine Eingabe für untrusted Anwenderlevel. Unbekannte freie Werte werden abgewiesen. Ungebundene benannte Funktionsaufrufe verweisen auf eine gleichnamige generierte Wertmethode; fehlende Gegenstücke erkennt javac.

Native Java-Blöcke verwenden `/*@ONLY_ANY_OF:JAVA` bis `//@END*/`. Getrennte JS-Alternativen verwenden `//@ONLY_ANY_OF:JS`. Sichtbare lokale Namen werden als `MuJs.Value` bereitgestellt und nach dem Block geprüft zurückgeschrieben; reservierte Java-Namen werden nicht als Alias erzeugt. Native Returns liefern `MuJs.Value`, auch für numerische JS-Rückgaben. Ein vorhandener fremder nativer Block ohne Java-Alternative erzeugt `MISSING_JAVA_VARIANT` statt stillschweigend fehlender Funktionalität. Komplexe native Rücksprünge oder Änderungen von Aliasvariablen vor einem Return benötigen eigene Tests.

## Abnahme und verbleibende Grenzen

`npm run verify:java` verwendet `MU_JAVA_HOME`, alternativ `JAVA_HOME`, sonst `javac`/`java` im PATH. Abgenommen mit lokalem JDK 17.0.21.1, `--release 17 -Xlint:all -Werror`, echter JVM und JS-Referenzausführung. Das Gate prüft 150 Collection-/Sprach-/Klassenfälle, 5.847 Numerikfälle, 272 Potenzpaare mit je zwei Schreibweisen, sieben Sprachfehlergrenzen und neun Numerikgrenzen, µVary-Dispatch/gebundene Callbacks und sechs Millionen vollständige sfc32-Ausgaben in skalarer und geteilter Array-Zustandsform. Zusätzlich werden nach jeweils einer Million Schritten alle vier Zustandswörter und die letzte Ausgabe verglichen. Endliche Power-Abweichungen dürfen höchstens relativ `4 * Number.EPSILON` betragen; Sonderwerte und Nullvorzeichen müssen exakt passen.

Die wertbasierte Kompatibilitätslaufzeit erzeugt Boxen und temporäre Objekte. JIT/GC können dies teilweise optimieren; Startup, Speicher und Spielgeschwindigkeit müssen am echten Verbraucher gemessen werden. Keine Performance-, Android-, Browser-, UI-, Audio- oder Gesamtspielabnahme. Die allgemeine Dateiverschlüsselung bleibt eine separate JS-/Browser-/Node-API; dieses Java-Ziel fügt keine JVM-Kryptografie hinzu.
