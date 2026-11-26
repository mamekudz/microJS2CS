## Deutsch

µJS2CS erzeugt C# aus annotierten JavaScript-Funktionen. Das lokale Entwicklungspaket lässt sich im Anwenderprojekt mit `npm install --save-dev C:/Projects/microJS2CS` einbinden.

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

Bei einer lokalen Deklaration wie `const /*#int*/factor = 2;` gibt der Kommentar den C#-Typ an. Daraus wird `int factor = 2;`. Für einfache Rückgaben mit Zahlen und den Operatoren `+`, `-` und `*` genügt derselbe Methodenrumpf für beide Sprachen. Kapitel 5 im Handbuch zeigt die optionale Kombination mit `gulp-mu-build-filter`.

## Handbuch und Demo

[Handbuch (PDF)](docs/microJS2CS-de.pdf) · [Handbuch (Word)](docs/microJS2CS-de.docx)

Im Projekt startet `npm run demo` die Beispielkonvertierung. `npm run docs:manual` baut beide Handbuchsprachen mit LibreOffice.

Die bearbeitbare Handbuchquelle liegt in `dev/docs/handbook/de-DE.src.docx`. Inhalt und Formatvorlagen dort in Word oder LibreOffice pflegen. Der Handbuch-Build aktualisiert die Verzeichnisse auf Arbeitskopien. Beim Übersetzen den letzten deutschen Vergleichsstand (`de-DE.docx`) mit der Quelle vergleichen, die Änderungen in `en-US.docx` übernehmen und danach den Vergleichsstand erneuern.
