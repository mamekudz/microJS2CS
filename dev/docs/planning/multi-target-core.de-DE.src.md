# Mehrsprachen-Ausbau: gemeinsamer Kernvertrag

## Stand 0.12.0

Der erste Umsetzungsschritt des beschlossenen Ausbaus gleicht Java/JVM an den
begrenzten Rust-/WASM-Kernvertrag aus 0.11.0 an. C# und C++ behalten ihre bisherigen
statischen Typ- und Collectionverträge. Ein gemeinsames Testkorpus ist keine
Behauptung, dass jedes Ziel schon alle Sprachformen unterstützt.

| Ziel | Vorhanden | Gemeinsame neue Kernfälle | Weitere Abnahme |
| --- | --- | --- | --- |
| C# | Annotierte Methoden, Klassen, Collections nach bisherigem Vertrag | Noch nicht vollständig übertragen | Ausbau und native Parität |
| C++20 | Annotierte Methoden, Klassen, Referenzcollections | Noch nicht vollständig übertragen | Ausbau, Compiler-/Plattformmatrix |
| Rust | Referenzwert-Kompatibilitätspfad | Ja | Verbraucher und Plattformen |
| WASM über Rust | Passende Runtime und Handle-ABI | Ja | Browser-/Geräte-/Spielabnahme |
| Java/JVM | Referenzwert-Runtime, Java 17+ | Ja, neu in 0.12.0 | Kotlin-/Android-Verbraucher |

Die maschinenlesbare Bestandsaufnahme steht in TARGETS.json. Sie benennt
implementierte Ziele, Runtime, Prüfkommando und ausdrücklich geplante Ziele.
COMPATIBILITY.json bleibt historischer Nachweis konkreter Paketkombinationen.

## Beispiel: derselbe annotierte JS-Code

```javascript
import { ConvertMethodSource, JavaRuntimeSource } from 'gulp-mu-js2xxl';
const source = `function(/*#double[]*/items)/*#double*/ {
    const [first, second = 4] = items;
    const sum = (x) => x + second;
    return sum(first);
}`;
const java = ConvertMethodSource('Read', source, { target: 'java' });
// Generierte Mitglieder in eine Hostklasse schreiben, JavaRuntimeSource als
// MuJs.java daneben kopieren und mit javac --release 17 kompilieren.
// Der erzeugte Hostwrapper mu_Read(MuJs.sequence("double[]", MuJs.number(3)))
// liefert 7. Original-JavaScript liefert bei [3] ebenfalls 7.
```

Für Rust/WASM dieselbe Quelle mit target rust bzw. wasm und
rustCompatibility: true übersetzen. Die passende RustRuntimeSource einmal
mitkompilieren. JavaRuntimeSource ist ein Dateipfad/URL zur mitgelieferten
Laufzeit, kein Browsermodul und keine JavaScript-Emulation der JVM.

## Präziser zusätzlicher Java-Umfang

- var/let/const-Bindungsmuster: Array, Objekt, Verschachtelung, ausgelassene
  Positionen, Umbenennung und Defaults ausschließlich bei undefined.
- Lokale const-Arrow-Funktionen: synchron, direkte Aufrufe, lexikalische Captures,
  this, Schreibzugriffe und verschachtelte Aufrufe. Keine allgemeinen Closures.
- map: bekannte Ergebnis-Collection, anfängliche Länge, aktuelles Element,
  Referenzidentität und Typprüfung. Entstehende sparse Ergebnislöcher sind Fehler.
- push: null, ein oder mehrere Argumente, mehrere Spreads, auch Self-Spread.
  Empfänger und Argumente werden vor dem Anhängen in JS-Reihenfolge ausgewertet.
- includes: SameValueZero einschließlich NaN und begrenztes numerisches fromIndex.

Unannotierte Bindungen bleiben double; Referenzen und bool ausdrücklich
annotieren. Keine Rest-/computed-/Parameter-/Zuweisungsmuster, kein allgemeines
Iterable-Protokoll. Kein Entweichen, Aliasieren, Rekursion oder async lokaler
Funktionen. map benötigt eine bekannte Ergebnisannotation. Nicht unterstützte
Sequenzmethoden ergeben eine Diagnose. Das sind dieselben begrenzten Regeln wie
im [Rust-/WASM-Kernvertrag](rust-core-011.de-DE.md), keine allgemeine JS-Laufzeit.
Java-Diagnosen verwenden JAVA_ statt RUST_. Generierten Code und passende Runtime
immer gemeinsam neu erzeugen; keine Mischung verschiedener Paketstände.

## Gemeinsame Grundlage und Nachweise

src/backends/core-contract.mjs teilt Bindungsmuster- und lokale Funktionsprüfungen
zwischen Rust, Java und dem gemeinsamen C#/C++-Referenzwertemitter. Die Codeausgabe und Runtime bleiben zielspezifisch.
Die bestehende skalare IR wird nicht durch einen ungetesteten Gesamtumbau ersetzt.

Das gemeinsame test/fixtures/core-cases.mjs enthält 48 positive Beispiele,
neun Syntaxgrenzen, drei Laufzeitgrenzen und einen Klassen-/Identitätsfall.
Der historische Importpfad rust-core-cases.mjs bleibt als Weiterleitung erhalten.
C#, C++, Java und Rust/WASM verwenden dieselben Quellen und JS-Sollergebnisse. Weitere
Prüfungen betreffen vollständige RNG-Sequenzen, Numerik, Klassen und Collections.
Prüfkommandos: npm test, npm run verify:java, npm run verify:rust-all und npm run verify:native-core.
Nicht installierte Toolchains gelten als fehlende Abnahme, niemals als Erfolg.

## Umsetzung der Hostanbindungen in 0.13.0

Kotlin/JVM und Python sind als Anbindungen implementiert, API-Typdeklarationen für
TypeScript sind vorhanden. Details und Abnahmegrenzen im
[Hostvertrag](host-bindings-013.de-DE.md). Das erweitert nicht die Liste der
ConvertMethodSource-target-Werte. Die folgende Reihenfolge bleibt historischer
Plan und Orientierung für spätere direkte Emitter.

## Beschlossene weitere Reihenfolge

1. Gemeinsamen Vertrag schrittweise konsolidieren; C#/C++-Lücken anhand derselben
   Fälle schließen, dabei ihre öffentlichen Typ-/ABI-Verträge erhalten oder eine
   erforderliche Änderung ausdrücklich versionieren und dokumentieren.
2. Kotlin/JVM mit dem erzeugten Java integrieren, Python an native Kerne anbinden,
   API-Typdeklarationen für TypeScript ergänzen. Das sind zunächst Anbindungen,
   keine neuen Quelltextemitter. TypeScript als Eingabe wäre ein eigener Schritt.
3. Swift: zuerst Skalare/RNG, dann Collections/Klassen, danach Hostintegration
   und echte Apple-Abnahme. C++-Interop kann ein separater früher Integrationsweg sein.
4. Go bei konkretem Serververbraucher; Dart, Lua und weitere direkte Emitter
   bleiben bedarfsabhängig.

Jede Stufe benötigt echte Kompilierung/Ausführung, JS-Gegenvergleich, Fehlerfälle,
frische Paketinstallation und einen klar dokumentierten Restumfang. Spielprojekte,
DOM, Rendering, Geräteadapter und Netzwerkdienste bleiben getrennte Aufgaben.
Die allgemeinen Dateiverschlüsselungs-APIs bleiben unverändert und werden nicht
stillschweigend auf neue Zielsprachen übertragen. Keine Veröffentlichung durch
bloße Fertigstellung einer lokalen Stufe.

## C#/C++: zusätzlicher Referenzwertpfad

```javascript
import { ConvertMethodSource } from 'gulp-mu-js2xxl';
import { CsReferenceRuntimeSource, CppReferenceRuntimeHeader }
    from 'gulp-mu-js2xxl/reference';
const source = `function(/*#double[]*/items)/*#double*/ {
    const [first, second = 4] = items;
    const sum = (x) => x + second;
    return sum(first);
}`;
const cs = ConvertMethodSource('Read', source,
    { target: 'cs', referenceCompatibility: true });
const cpp = ConvertMethodSource('Read', source,
    { target: 'cpp', referenceCompatibility: true });
```

Die erzeugten statischen Mitglieder gehören in eine Hostklasse (C#) bzw. einen
Host-struct (C++20). Für C# MuJsCore.cs und die bestehende MuJsRuntime.cs gemeinsam
kompilieren; für C++ mu_js_core.hpp und mu_js_runtime.hpp bereitstellen. Die
bestehenden Rootexporte CsRuntimeSource/CppRuntimeHeader liefern die Basispfade,
der neue Einstieg /reference liefert die zusätzlichen Runtime-URLs.

Der C#-Aufruf `Host.mu_Read(MuJsCore.Sequence("double[]", new MuJsCore.Value[]
{MuJsCore.Number(3)}))` liefert 7. Der entsprechende C++-Aufruf lautet
`Host::mu_Read(mu_core::Sequence("double[]", {mu_core::Number(3)}))`. Generierte
Wrapper heißen mu_Name, interne geprüfte Wertfunktionen mu_Name_value.
Referenzparameter/-rückgaben verwenden MuJsCore.Value bzw. mu_core::Value;
Skalare besitzen native Wrapper. Bestehende double[]-/Collection-ABI-Werte müssen
an der Hostgrenze ausdrücklich adaptiert werden. Kein automatischer ABI-Wechsel.
ConvertClass unterstützt dieselbe Option für vorbereitete Klassenartefakte.

Zusätzlich geprüft: Auswertungsreihenfolge, Kurzschluss, optionale Zugriffe,
UTF-16-Codeeinheiten, negative Null, Schleifensteuerung, lebendes for-of,
Empfänger-Neubindung, Typ-/Indexfehler und Klassenidentität. Der native Gate
vergleicht 65 Fälle, 5847 Numerikfälle und 300000 sfc32-Ausgaben je Ziel direkt
mit JS; neun Syntax- und acht Laufzeitgrenzen müssen fehlschlagen. Ausführung
unter .NET, MSVC und GCC mit AddressSanitizer/UndefinedBehaviorSanitizer.

Der Umfang ist ausdrücklich begrenzt: keine allgemeinen Closures oder sparse Arrays. switch und for-in für
Dictionary<string,T> sind jetzt vorhanden; außerdem native Zielblöcke,
Inline-Castmarker und Object.assign auf bekannte Klassenfelder. Solche Formen
werden diagnostiziert. Diese Option behauptet keine vollständige Angleichung
aller früheren Java-/Rust-Funktionen. C# verwendet GC; C++ verwendet geteilte
Referenzen und schwache Rückverweise gebundener Methoden. Ein entnommener
Methodenwert hält seinen Empfänger bis zur Freigabe am Leben. Zyklische starke
Objekt-/Collectiongraphen werden in C++ bei Set/Push abgewiesen, nicht gesammelt.
Das Durchlaufen des Graphen kann bei großen vernetzten Zuständen Kosten erzeugen.
Unity, Apple-Compiler, Geräte und vollständige Spielzustände sind hier nicht
abgenommen. Dateiverschlüsselung und Browserloader ändern sich nicht.

## Erweiterte C#/C++-Abnahme unter derselben 0.12.0

switch wertet den Diskriminanten einmal und case-Ausdrücke bis zum ersten Treffer
aus. default kann in der Mitte stehen; Fall-through, verschachteltes break und
continue zur äußeren Schleife bleiben erhalten. Gemeinsame lexikalische Bindungen
haben Laufzeitprüfungen für übersprungene Initialisierungen. Lokale Arrow-Funktionen
müssen innerhalb eines eigenen Case-Blocks stehen; direkt im gemeinsamen
Case-Bereich werden sie mit CORE_SWITCH_LOCAL_FUNCTION diagnostiziert.

for-in unterstützt const/let/var und bestehende Zuweisungsziele bei
Dictionary<string,T>. Ganzzahlartige Schlüssel zuerst, sonst Einfügereihenfolge;
Schlüsselsnapshot, gelöschte Einträge überspringen, null/undefined ohne Iteration.
Neue Einträge werden in diesem begrenzten Vertrag nicht nachträglich besucht.
Keine Prototypketten, Proxyobjekte oder automatische Array-Schlüsselkonvertierung.
for-of liest das aktuelle Element vor seiteneffektbehafteten Zuweisungszielen.

Inline-Casts wie /*#(int)*/-3.9 bewirken ausdrücklich -3, während JS den Kommentar
ignoriert und -3.9 berechnet. Das ist eine gewählte Zielkonvertierung, keine
behauptete numerische JS-Parität. Metadaten-casts bleiben diagnostiziert.
Native CS/UCS-/CPP-Blöcke verwenden geprüfte Value-Werte für lokale Bindungen
und Rückgaben, beispielsweise return MuJsCore.Number(7) bzw.
return mu_core::Number(7). Hostcode muss den Referenzwertvertrag einhalten.
Object.assign benötigt bekannte referenceClassFields oder im Klassenkonverter
erfasste Felder; unbekannte Datenfelder und Typfehler werden abgewiesen.

## Hostanbindungen 0.13.0 und 0.14.0

Kotlin/JVM, Python und TypeScript-Deklarationen sind seit 0.13.0 vorhanden.
0.14.0 ergänzt Swift-/Go-Hostfassaden über dem nativen Rust-Kern;
keine eigenständigen Swift-/Go-Emitter. [APIs und Plattformgrenzen](swift-go-014.de-DE.md).
Die oben genannte frühere Reihenfolge ist historisch; direkte Emitter und
Apple-Geräteabnahme bleiben eigene zukünftige Schritte.
