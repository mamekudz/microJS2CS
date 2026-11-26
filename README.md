# µJS2CS

<p align="center"><a href="https://microgulp.dev/en/ready/"><img src="https://microgulp.dev/assets/media/microgulp-ready.png" alt="µGulp Ready" width="110"></a></p>

µJS2CS 0.1.0 generates C# from annotated JavaScript functions. Install with Node.js 20 or later:

```sh
npm install --save-dev gulp-mu-js2cs@0.1.0
```

µJS2CS is a general JS-to-C# converter; Unity is one application. Version 0.1.0 exports individual methods with a limited shared language subset.

`ConvertMethod(name, fn)` returns a public C# instance method. Pass an ordinary function before minification. Annotate each parameter as in `/*#int*/_value`. Place the return type after the parameter list (default `void`). Supply valid C# identifiers and types. Simple names, qualified types and arrays are supported.

Example `game/Meter.mjs`

```javascript
export function Meter() {}

Meter.prototype.Scale = function (/*#int*/_value)/*#int*/ {
    const /*#int*/factor = 2;
    return _value * factor;
};
```

Use this exported task in a `gulpfile.mjs` with µGulp.

```javascript
import { writeFile } from "node:fs/promises";
import { ConvertMethod } from "gulp-mu-js2cs";
import { Meter } from "./game/Meter.mjs";

export async function ExportMeter() {
    const method = ConvertMethod("Scale", Meter.prototype.Scale);
    await writeFile("Meter.cs", "public class Meter {\n" + method + "\n}\n");
}
```

In a local declaration such as `const /*#int*/factor = 2;`, the comment sets the C# type and emits `int factor = 2;`. Simple returns using known names, nonnegative decimal numbers and `+`, `-` and `*` share one body. Use one statement per line. The converter does not perform C# type checking; compile the output in the target project.

Alternatively, put metadata on separate lines at the beginning of the function body:

```javascript
function Scale(_value) {
    //@CS:{types:{_value:"double",factor:"double"},returnType:"double"}
    const factor = 2;
    return _value * factor;
}
```

```csharp
public double Scale(double _value) {
    double factor = 2;
    return _value * factor;
}
```

`//@UCS:` is an equivalent alias for `//@CS:`. Supported keys are `types` and `returnType`, scoped to the current method. Metadata overrides inline type markers; the last entry wins. Use JSON or bare identifier keys with JSON values. Expressions are not executed.

Automatic class export, constructors, static members, default parameters, cast markers, generic types and historical `casts` rewrites are not part of 0.1.0. Consumers can export a prototype extended by multiple modules using individual `ConvertMethod` calls and a handwritten class wrapper. Basic examples need no build filter. Chapter 9 of the manual describes the optional combination with `gulp-mu-build-filter`.

## Manual and demo

[Manual (PDF)](docs/microJS2CS-en.pdf) · [Manual (Word)](docs/microJS2CS-en.docx)

In the cloned repository, run `npm ci` and `npm run demo` for the demo conversion. `npm test` checks the API. `npm run verify:examples` generates the C# validation examples; `dotnet run --project build/verification` compiles and executes them using the .NET SDK. For the optional filter check, set `MU_BUILD_FILTER` to the absolute path of the locally installed filter entry module.

Run `npm run docs:manual` to rebuild both editions with LibreOffice.

Edit the manual in `dev/docs/handbook/de-DE.src.docx`. The build refreshes contents on working copies. For translation, compare the German source with `de-DE.docx`, update `en-US.docx`, then refresh the German baseline.

---

## Deutsch

µJS2CS 0.1.0 erzeugt C# aus annotierten JavaScript-Funktionen. Installiere das Paket mit Node.js ab Version 20:

```sh
npm install --save-dev gulp-mu-js2cs@0.1.0
```

µJS2CS ist ein allgemeiner JS-nach-C#-Konverter; Unity ist ein Anwendungsfall. Version 0.1.0 exportiert einzelne Methoden mit einem begrenzten gemeinsamen Sprachumfang.

`ConvertMethod(name, funktion)` liefert den C#-Quelltext einer öffentlichen Instanzmethode. Übergib eine gewöhnliche Funktion vor der Minifizierung. Parameter benötigen einen Typmarker wie `/*#int*/_value`. Der Rückgabetyp steht hinter der Parameterliste und ist standardmäßig `void`. Verwende für C# gültige Namen und Typen. Einfache Typnamen, qualifizierte Typen und Arrays werden unterstützt.

Beispiel für `game/Meter.mjs`

```javascript
export function Meter() {}

Meter.prototype.Scale = function (/*#int*/_value)/*#int*/ {
    const /*#int*/factor = 2;
    return _value * factor;
};
```

Im `gulpfile.mjs` kann µGulp diesen exportierten Task aufrufen.

```javascript
import { writeFile } from "node:fs/promises";
import { ConvertMethod } from "gulp-mu-js2cs";
import { Meter } from "./game/Meter.mjs";

export async function ExportMeter() {
    const method = ConvertMethod("Scale", Meter.prototype.Scale);
    await writeFile("Meter.cs", "public class Meter {\n" + method + "\n}\n");
}
```

Bei einer lokalen Deklaration wie `const /*#int*/factor = 2;` gibt der Kommentar den C#-Typ an. Daraus wird `int factor = 2;`. Einfache Rückgaben mit bekannten Namen, nichtnegativen Dezimalzahlen und `+`, `-` und `*` teilen denselben Methodenrumpf. Verwende eine Anweisung pro Zeile. Der Konverter führt keine C#-Typprüfung durch; kompiliere die Ausgabe im Zielprojekt.

Metadaten stehen alternativ auf eigenen Zeilen am Anfang des Funktionsrumpfs:

```javascript
function Scale(_value) {
    //@CS:{types:{_value:"double",factor:"double"},returnType:"double"}
    const factor = 2;
    return _value * factor;
}
```

```csharp
public double Scale(double _value) {
    double factor = 2;
    return _value * factor;
}
```

`//@UCS:` ist ein gleichwertiger Alias für `//@CS:`. Unterstützt sind `types` und `returnType` für die jeweilige Methode. Metadaten überschreiben Inline-Typmarker; bei mehreren Angaben gewinnt die letzte. Verwende JSON oder unquotierte Bezeichner als Objektschlüssel mit JSON-Werten. Ausdrücke werden nicht ausgeführt.

Automatischer Klassenexport, Konstruktoren, statische Mitglieder, Standardparameter, Castmarker, generische Typen und historische `casts`-Umschreibungen sind nicht Teil von 0.1.0. Eine aus mehreren Modulen ergänzte Prototypklasse kann der Anwender mit einzelnen `ConvertMethod`-Aufrufen und einer eigenen Klassenhülle ausgeben. Die Grundbeispiele benötigen keinen Build-Filter. Kapitel 9 im Handbuch zeigt die optionale Kombination mit `gulp-mu-build-filter`.

## Handbuch und Demo

[Handbuch (PDF)](docs/microJS2CS-de.pdf) · [Handbuch (Word)](docs/microJS2CS-de.docx)

Im geklonten Repository starten `npm ci` und `npm run demo` die Beispielkonvertierung. `npm test` prüft die API. `npm run verify:examples` erzeugt die C#-Prüfbeispiele; `dotnet run --project build/verification` kompiliert und führt sie mit dem .NET SDK aus. Für die optionale Filterprüfung setze `MU_BUILD_FILTER` auf den absoluten Pfad des lokal installierten Filter-Einstiegsmoduls.

`npm run docs:manual` baut beide Handbuchsprachen mit LibreOffice.

Die bearbeitbare Handbuchquelle liegt in `dev/docs/handbook/de-DE.src.docx`. Inhalt und Formatvorlagen dort in Word oder LibreOffice pflegen. Der Handbuch-Build aktualisiert die Verzeichnisse auf Arbeitskopien. Beim Übersetzen den letzten deutschen Vergleichsstand (`de-DE.docx`) mit der Quelle vergleichen, die Änderungen in `en-US.docx` übernehmen und danach den Vergleichsstand erneuern.
