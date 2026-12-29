# Architekturentscheidungen

Stand: 21.12.2026. Quelle für die Produktvorgaben ist der Nutzerauftrag desselben Tages. **Beschlossen** bezeichnet ausdrücklich beauftragte Grenzen; **vorgeschlagen** bezeichnet die hier ausgearbeitete technische Lösung.

## ADR-001 – Bestehende Produktgrenzen erhalten

**Beschlossen.** µJS2XXL, `gulp-mu-js2xxl` und bestehende APIs bleiben erhalten. µJS2Native und die Produktfamilie µJS2Core/µJS2CPP/µJS2Rust sind langfristige Namensoptionen. Der Claim „Write JavaScript. Build Native.“ ist ein Vorschlag. Keine Repository-/Paketumbenennung, Paketaufteilung oder inkompatible Änderung ohne ausdrückliche Freigabe. Grund: bestehende Anwender und die laufende C++-Arbeit dürfen nicht durch die Planung beeinträchtigt werden.

## ADR-002 – Gemeinsamer semantischer Kern

**Schrittweise Umsetzung beauftragt; erster Teil implementiert.** Reine skalare Methoden erhalten einen gemeinsamen Binder, Typprüfung und unveränderliche IR. Getrennte C#-/C++-Printer konsumieren dieselbe Struktur. Andere Methoden behalten ihren bestehenden Pfad. Vollständige Typconstraints, Effekte, Klassen-IR und Rust-Lowering bleiben geplant. Alternative „weitere Zielbedingungen im heutigen Emitter“ wird wegen wachsender Kopplung verworfen. API und Paketgrenzen bleiben erhalten; native Vergleiche gegen die ursprüngliche JavaScript-Funktion sichern den Übergang ab.

## ADR-003 – Ausführbares JS als Referenz

**Beschlossenes Ziel, Umsetzung vorgeschlagen.** Die unveränderte gemeinsame JS-Quelle bleibt Referenz. Annotationen ergänzen statische Informationen; sie erlauben keine stillen Verhaltensänderungen. Native Spezialvarianten und Runtime-Bibliotheken werden separat auf denselben Vertrag getestet. Eine erzeugte JS-Fassung allein ist keine unabhängige Referenz.

## ADR-004 – Standard-C++20 und Runtime-Bibliotheken

**Beschlossen.** Erstes C++-Ziel ist Standard-C++20 ohne Engine-Bindung. Benötigte allgemeine Entsprechungen dürfen als Bibliothek mitgeliefert werden. **Vorgeschlagen:** versionierte Operations-/Variantenverträge mit Signatur, Effekten, Lebensdauer, Lizenzreferenz und Tests. Enginezugriffe werden Adapteraufgaben; fehlende Varianten bleiben Fehler, bis eine geprüfte Implementierung vorliegt.

## ADR-005 – Ownership aus Beweisen

**Beschlossenes Rust-Ziel, Strategie vorgeschlagen.** Kein standardmäßiges `unsafe`; kein pauschales `Rc<RefCell<_>>`. Zuerst direkte Werte/Borrowing/Box bei Nachweis, danach gezielte geteilte Repräsentationen, Arena oder optionale GC. Unbekannte Lebensdauer ist kein Anlass, eine native Referenz einfach anzunehmen. C++ benötigt dieselbe grundlegende Alias-/Lifetime-Information.

**C++-Teilentscheidung, 24.12.2026, implementiert in 0.5.0:** Für annotierte Arrays/List/Dictionary wird ohne Aliasbeweis keine STL-Wertkopie mehr gewählt. Geteilte Collection-Handles erhalten die beobachtbare JS-Identität und die Lebensdauer von Untercollections; Rebinding betrifft nur das kopierte Handle. Grundlage sind 22 reproduzierte Fehler und jetzt 52 bestandene native Fälle. Der Vertrag ersetzt keine allgemeine Ownership-Analyse, Engineobjektverwaltung oder GC. C++-Signaturen/ABI ändern sich; Rust bleibt unberührt. [Vertrag und Grenzen](collection-references.de-DE.md).

## ADR-006 – Numerikprofile statt unbelegter Determinismuszusage

**Vorgeschlagen.** JS-kompatible Semantik, bitgenauer Replay-Kern und tolerierte Math-Operationen werden getrennt zugesagt. Binär64 ist Ausgangspunkt, Festkomma optional. Fast-Math, FMA, Subnormals, PRNG und Scheduler werden als Profilbestandteile dokumentiert. Kein Profil gilt durch Kompilierbarkeit allein als bestanden.

## ADR-007 – Wasm als Toolchain-Ziel

**Beschlossene Richtung, technische Ausgestaltung vorgeschlagen.** WebAssembly entsteht zunächst über C++ und später Rust. Browser und WASI erhalten getrennte Host-/ABI-Verträge. Eine Runtimebibliothek oder vorhandener nativer Compiler ist kein Nachweis funktionierender Browserintegration.

## ADR-008 – Evidenz und Lizenz vor Wiederverwendung

**Beschlossen.** Wettbewerber werden anhand aktueller Dokumentation und ausgewählter Implementierungsteile verglichen. Marketing-/Benchmarkbehauptungen werden nicht als eigene Ergebnisse übernommen. Kein fremder Compilerquelltext wurde in diese Implementierung übernommen. Lizenzprüfung ist vor einer späteren Wiederverwendung pro Komponente und Runtime nötig; die aktuelle Matrix ist eine Quelleninventur, keine pauschale Freigabe.
