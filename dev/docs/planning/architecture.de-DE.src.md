# Gemeinsame Compiler-Architektur

**Aktueller Stand in 0.6.0:** Methoden, Klassen, Collections und Wasm-Handle-ABI sind implementiert und nativ geprüft. [Verbindlicher aktueller Umfang und Abnahme](rust-compatibility.de-DE.md). Die folgenden datierten Abschnitte beschreiben frühere Implementierungs- bzw. Planungsstände; deren Einschränkung auf Skalare gilt nicht mehr für den lokalen Stand.

Stand: 21.12.2026. Die Gesamtarchitektur bleibt ein **Entwurf**. Auf den anschließenden Nutzerauftrag ist jetzt ein erster interner IR-Schritt für reine skalare Methoden implementiert, ohne Änderung der öffentlichen API. Der genaue Teilumfang und seine Grenzen stehen in [Gemeinsame IR, Schritt 1](ir.de-DE.md). Andere Methoden behalten den bestehenden Konvertierungspfad; eine vollständige Migration wird hier nicht behauptet.

## Verarbeitungskette und Verantwortlichkeiten

```mermaid
flowchart TD
  S[JavaScript mit Annotationen und Quellen] --> P[Parser und Zielblock-Inventar]
  P --> B[Binder und Semantikanalyse]
  B --> T[Typconstraints und Datenfluss]
  T --> I[Geprüfte semantische IR]
  V[µVary-Kompositionsplan] --> B
  I --> C[C# Lowering und Printer]
  I --> X[C++20 Lowering und Printer]
  I --> R[Rust Lowering und Printer: geplant]
  C --> N[.NET und Unity-Adapter]
  X --> Q[Native und Unreal-Adapter]
  R --> U[Native und Bevy-Adapter]
  Q --> W[WebAssembly-Toolchain]
  U --> W
  J[Unveränderte JS-Referenzausführung] --> K[Conformance-Vergleich]
  N --> K
  Q --> K
  U --> K
```

Parser bewahrt Kommentare, Literale, Quellspannen und native Bereiche. Er entscheidet nicht über C#-Typen. Binder erzeugt Symbol-IDs, Scopes, Module und aufgelöste Referenzen. Semantikanalyse bestimmt Operationen und Effekte; Typinferenz löst Constraints bis zu einem stabilen Ergebnis. Nur geprüfte IR erreicht ein Backend. Target-Lowering wählt native Repräsentationen, Runtime-Calls und ABI, Printer formatiert ausschließlich Zielsyntax. Toolchain-Adapter kompilieren, linken und führen Prüfprogramme aus.

JavaScript bleibt gleichwertige Referenzplattform: Der Test führt die ursprüngliche Quelle aus, nicht eine aus derselben IR erzeugte JS-Fassung als alleinige Referenz. Eine spätere IR-JS-Ausgabe kann zusätzliche Tests liefern.

## IR-Vertrag, Version 0 als Entwurf

| Information | Geplante Darstellung | Invariante |
| --- | --- | --- |
| Typen | IDs für `Number64`, `Boolean`, `String16`, `Undefined`, `Null`, `ObjectRef`, `Function`, `Array`, `Map`, `Union`, explizite ABI-Skalare | Sprachsemantik getrennt von `double`, `std::vector` oder `Rc` |
| Zahlen | Operation plus numerische Domäne, Rundungs-/Overflowvertrag und bekannte Wertebereiche | Kein stilles Umschreiben von Number64 zu Int32 |
| Funktionen | Parameter, Default-Ausdrücke, Rückgabemenge, Receiver, Captures, Effects, Calling Convention | Auslassung eines Arguments unterscheidet sich von explizitem `undefined` und `null` |
| Klassen / Modelle | Nominale Typ-ID, Feldslots, Methoden-IDs, Modellherkunft, Dispatchtabellen | µVary legt Komposition fest; Backend berechnet keine neue Basisklassenreihenfolge |
| Kontrollfluss | Blöcke, bedingte Kanten, Schleifen, abrupt completion (`return`, `throw`, `break`, `continue`) | `finally` und Kurzschluss dürfen nicht durch normale Rückgabe ersetzt werden |
| Arrays / Collections | Elementtyp, Länge, Löcher, Reihenfolge, Mutations- und Indexoperationen | Array, Dictionary, JS-Map und Engine-Collection sind verschiedene Verträge |
| Referenzen | Objekt-ID, Aliasmenge, mögliche Ziele, Escape-Kategorie | Referenzgleichheit ist nicht Wertgleichheit |
| Lebensdauer | Erzeugungsort, Lifetime-Region, Escape, Besitzerkandidaten, Zyklen und Weak-Kanten | Unbewiesene Lebensdauer erzeugt Runtime-Bedarf oder Diagnose |
| Mutabilität | Bindungsmutabilität und referenzierte Objektmutabilität separat | `const x` macht `x` nicht tief unveränderlich |
| Effekte | Lesen/Schreiben von Regionen, Allokation, Aufruf, Host-I/O, Throw, Suspend | Umsortierung nur bei nachgewiesener Unabhängigkeit |
| Module | Kanonische Modul-ID, Imports/Exports, Live Bindings, Initialisierungsgraph | Modulzyklen, TDZ und Ausführungsreihenfolge bleiben sichtbar |
| Closures | Captures nach Binding-ID, gemeinsame mutable Zellen, Escape und Receiver-Semantik | Arrow-Receiver und gewöhnliches `this` bleiben unterscheidbar |
| Quellbezug | Datei, Range, ursprünglicher Modell-/Methodenname, Desugaring-Ursprung | Jede Diagnose und Ausgabe lässt sich zur Quelle zurückverfolgen |

Eine gemeinsame semantische IR darf zunächst strukturierte Kontrollblöcke verwenden; eine spätere niedrigere CFG/SSA-Form ist eine interne Optimierungsstufe. Backend-Syntax oder ein ungeprüfter C#-String sind kein generischer IR-Knoten.

## Typinferenz und sichere Teilmengen

Annotationen erzeugen Constraints, nicht blind zu kopierende Textbausteine. Literale, Zuweisungen, Aufrufe, Rückgaben und Feldzugriffe liefern weitere Constraints. Konflikte werden mit beiden Quellstellen gemeldet. Datenfluss unterscheidet etwa `Number64 | Null` vor und nach einer Prüfung. Rekursive Funktionen und Modulzyklen benötigen Worklist/Fixpunkt mit Ressourcenlimit. Öffentlich sichtbare Engine-Schnittstellen brauchen deklarierte Verträge; unbekannte Namen werden nicht anhand ihrer Schreibweise geraten.

Ein annotiertes `int` kann entweder eine geprüfte ABI-Grenze oder ausdrücklich gewählte Integersemantik bezeichnen. Diese Bedeutung muss im Sprachprofil festgelegt werden. Für normalen JS-Code bleibt `Number` Binär64; Wertebereichsbeweise dürfen eine kleinere interne Darstellung erlauben, solange alle beobachtbaren Ergebnisse einschließlich Überlauf und negativer Null erhalten bleiben.

## Auswertungsreihenfolge als Beispiel

```javascript
function Tick(/*#Counter*/counter)/*#int*/ {
    return counter.Combine(counter.Next(), counter.Next());
}
```

Geplante IR: Receiver einmal lesen, ersten Aufruf ausführen, Ergebnis speichern, zweiten Aufruf ausführen, Ergebnis speichern, dann `Combine(receiver, first, second)` aufrufen. Ein C++-Printer darf hier nicht einfach die JS-Zeile abschreiben. Bei beobachtbaren Gettern wird auch deren Reihenfolge explizit. Dieses Beispiel ist ein Abnahmekriterium für die zukünftige Sequenzierung, keine Behauptung über heutige vollständige Unterstützung.

## Runtime- und Variantenbibliotheken

Der heutige `targetMethods`-Eingang erlaubt geprüfte Ersatzquellen nach qualifiziertem Methodennamen. Er ist eine Übergangslösung. Geplant ist ein versioniertes Bibliotheksmanifest mit semantischer Operations-ID, Signatur, Ziel/ABI, benötigten Includes/Usings, Effekten, Lebensdauervertrag, Lizenzreferenz und Conformance-Fällen. Jede native Variante wird einer konkreten ursprünglichen Operation bzw. einem Block zugeordnet. Ein beliebiger CPP-Block darf nicht als Nachweis für alle UCS-Blöcke gelten.

Allgemeine Entsprechungen wie Rundung, Integer-Konvertierung, String- oder Collectionverhalten werden mitgeliefert und nur bei Bedarf referenziert. Spiel- und Enginecode wird nicht in die allgemeine Runtime kopiert. Ein Adapter beschreibt Rendering, Audio, Input und Host-I/O samt Nebenwirkungen. Fehlende Implementierung ergibt `MISSING_TARGET_IMPLEMENTATION` mit Ziel, Operation, Signatur und Quellort; keine leere Methode und kein stiller Zielwechsel.

## Inkrementelle Einführung

1. Bestehende Ausgabe und ausführbare Prüfungen einfrieren; bekannte Abweichungen separat erfassen.
2. Interne Symbol-/Type-IDs und Quellspannen einführen, ohne öffentliche Paketstruktur zu ändern.
3. Pure numerische Methoden durch eine kleine geprüfte IR führen; Alt- und Neuausgabe gegen dieselbe JS-Quelle testen.
4. Felder, Calls, Effekte, Sequenzierung, Collections und µVary-Dispatch übernehmen.
5. C#-/C++-Lowering aus dem gemeinsamen Frontend herauslösen; native Blockadapter explizit prüfen.
6. Erst nach dieser Grenze Rust-PoC und Ownership-Optimierung beginnen.

Jeder Schritt hat ein begrenztes Diff und eigene Abnahme. Keine leeren Zukunftspakete, keine Umbenennung auf µJS2Native und keine inkompatible API ohne ausdrückliche Freigabe. Die Entwurfsschnittstelle `CompileProject(sourceInventory, target, profile)` ist noch kein exportiertes Produktversprechen.
