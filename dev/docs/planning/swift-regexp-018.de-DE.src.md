# Direkte Swift RegExp und String-Fallbacks – 0.18.0

Implementierter Umfang von Version 0.18.0. Die Engine verarbeitet rohe UTF-16-Codeeinheiten direkt in Swift. Keine Übersetzung nach ICU/Foundation-RegExp, kein JavaScript-Spielkern und keine Rust-Abhängigkeit. Konverter-, Hostanbindungs- und Verschlüsselungs-APIs bleiben getrennt.

## Öffentliche API und Ergebnis

```js
import { ConvertMethodSource, SwiftRuntimeSource } from 'gulp-mu-js2xxl';
const source = `function()/*#value*/ {
    const /*#value*/r = /(a+)(b)?/g;
    const /*#value*/m = r.exec("zaaa");
    return [m[0], m[1], m[2], m.index, r.lastIndex];
}`;
const code = ConvertMethodSource('Probe', source, { target: 'swift' });
// code zusammen mit SwiftRuntimeSource kompilieren.
// mu_Probe(): ["aaa", "aaa", undefined, 1, 4]
```

Literale, new RegExp(pattern, flags) und RegExp(pattern, flags) sind verfügbar. Die erzeugte Swift-Ausgabe verwendet MuScalar.regexp und die gemeinsame MuScalar-Laufzeit. RegExp(existing) erhält ohne neue Flags die Identität; new RegExp(existing) erzeugt eine Kopie mit lastIndex=0. RegExp-artige Objekte mit wahrheitswertigem Symbol.match liefern source/flags für den Konstruktor. Dynamische Muster werden bei der Erzeugung geprüft. Literal-Flags außerhalb des Vertrags werden bereits vom Konverter oder Parser abgewiesen; nicht unterstützte Musterformen werden von der Swift-Engine abgewiesen.

exec/test, source, flags, global, sticky, multiline, dotAll, ignoreCase, unicode=false, unicodeSets=false, hasIndices=false sowie toString sind enthalten. Treffer sind Referenzarrays mit Captures und eigenen aufzählbaren Eigenschaften index, input und groups=undefined. Nicht beteiligte Captures bleiben undefined. Benannte Arrayeigenschaften können gelesen, geschrieben und gelöscht werden; Object.keys enthält sie hinter den Indizes. RegExp.lastIndex ist schreibbar und nicht aufzählbar. Seine Auswertung unterstützt primitive Werte einschließlich String, NaN, -0 und Infinity; Objektkonvertierung an dieser Stelle wird ausdrücklich abgewiesen.

## Muster und Flags

Unterstützt: Literale, Punkt, ^/$, Alternativen, Capture- und (?:)-Gruppen, positive/negative Zeichenklassen und Bereiche, leere Klassen, d/D/s/S/w/W-Zeichenklassenescapes, Wortgrenzen b/B, Steuerzeichenescapes, xHH/uHHHH sowie maskierte Satzzeichen. Greedy und lazy: *, +, ?, {n}, {n,}, {n,m}. Captures innerhalb wiederholter Gruppen werden vor dem nächsten Durchlauf zurückgesetzt. Die Engine verwendet geordnete Alternativen und Backtracking.

Flags g, i, m, s und y sind enthalten; Flags werden kanonisch als gimsy ausgegeben. Ohne Unicode-Flag ist eine Position eine UTF-16-Codeeinheit: astrale Zeichen können zwei Punkt-Treffer liefern, einzelne Surrogates bleiben unverändert. m berücksichtigt LF, CR, U+2028 und U+2029. s lässt den Punkt auch Zeilentrenner treffen. i ist ausdrücklich auf ASCII-Muster und ASCII-Eingaben begrenzt; andere Eingaben werden abgewiesen.

Offen und ausdrücklich nicht nachgebildet: u/v/d, Unicode-Fallfaltung, Unicode-Property-Escapes, Lookahead/Lookbehind, Rückreferenzen, benannte Gruppen, Legacy-Oktal-/Buchstaben-Identity-Escapes und weitere Annex-B-Formen. Keine vollständige ECMAScript-RegExp-Kompatibilität.

## Zustände und String-Operationen

exec/test berücksichtigen lastIndex bei g/y; Erfolg setzt es auf das Trefferende, Misserfolg auf 0. Ohne g/y wird an Position 0 gesucht und lastIndex erhalten. Ein leerer exec-Treffer erhöht lastIndex nicht automatisch. match/replace/matchAll erhöhen nach leeren globalen Treffern um eine UTF-16-Einheit und terminieren auch am Stringende.

String.match und search erzeugen bei fehlendem/nullischem Symbol-Hook ein RegExp aus dem Argument. matchAll erzeugt im Fallback ein globales RegExp; vorhandene RegExp-Argumente benötigen g. matchAll klont den Matcher und den normalisierten Startindex, liefert einen lazy konsumierbaren synchronen Iterator und verändert den ursprünglichen Matcher nicht. search sucht ab 0 und stellt den ursprünglichen lastIndex einschließlich -0 wieder her.

replace verwendet weiterhin einen eigenen Symbol.replace-Hook vor jedem Fallback. Ohne Hook wird das Suchargument als wörtlicher String verwendet und nur das erste Vorkommen ersetzt. Der Ersatz wird auch bei fehlendem Treffer vorher in einen String konvertiert, sofern er keine Funktion ist. Bei RegExp-Ersetzung werden zunächst alle Treffer gesammelt und danach die Callbacks ausgeführt, damit deren lastIndex-Änderungen die Trefferauswahl nicht verändern.

Ersetzungsmuster: $$, $&, $`, $' und $1 bis $99 einschließlich zweistelliger Rückfallregel; nicht vorhandene Capture-Nummern bleiben wörtlich, nicht beteiligte vorhandene Captures ergeben den leeren String. Funktionsersatz erhält beim Literalpfad (Treffer, Position, Originalstring), beim RegExp-Pfad zusätzlich die Captures vor Position/Originalstring; this ist undefined. Das Callbackresultat wird in einen String konvertiert. replaceAll bleibt offen.

String.split nutzt den eingebauten Symbol.split-Hook für RegExp. Dieser arbeitet mit einer separaten sticky-Kopie, erhält den Original-lastIndex, nimmt Captures ins Ergebnis auf und berücksichtigt Limit sowie leere Treffer. Eigene Symbol-Hooks aus 0.17 bleiben vorrangig und ihre Ergebnisse unverändert.

## Grenzen und Abnahme

Musterlänge maximal 256 UTF-16-Einheiten, 32 Captures, 32 verschachtelte Gruppen und explizite Quantifiziererwerte maximal 256. Pro einzelner Suche gelten 100000 Arbeitsschritte/Zwischenergebnisse und 256 Auswertungsebenen. Auch gültige, aber teure oder lange wiederholte Muster können deshalb ausdrücklich abgebrochen werden. Die Grenzen sind keine Laufzeitgarantie für eine ganze Anwendung. Ausgabearrays/-strings behalten die bestehenden Collectiongrenzen; split begrenzt die Ausgabe auf dieses bestehende Limit.

Die Engine besitzt keinen allgemeinen RegExp-Prototyp-/Species-/Subclassvertrag. Eigene exec-Overrides oder Symbolüberschreibungen auf eingebauten RegExp-Objekten sind nicht unterstützt; entsprechende Schreibversuche werden abgewiesen. Eigene normale Objekte mit Symbol-Hooks bleiben möglich. Nichtprimitive lastIndex-Konvertierung und fremde Stringreceiver sind nicht Bestandteil dieses Schritts. Fehler sind Swift-Traps; keine catchbaren JS-SyntaxError-/TypeError-Ausnahmen. Bestehende Thread-/Ownership-Grenzen bleiben erhalten.

Dauerhafte Fixtures: test/fixtures/swift-regexp-cases.mjs. npm run verify:swift-inheritance führt die tatsächliche generierte Swift-Ausgabe gegen JavaScript aus, einschließlich einer Pattern-/Text-Matrix, Flags, Zuständen, Capture-Metadaten, Callbackeffekten, Surrogates, String-Fallbacks und gezielten Abweisungen. npm test und die vorhandenen Swift-Objekt-/Collection-/Skalargates ergänzen die Regression. Kompilierung allein ist keine Abnahme. Keine Apple-, Browser- oder vollständige Spielabnahme.
