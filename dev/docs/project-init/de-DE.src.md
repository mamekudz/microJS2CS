# Repository initialisieren

Nach dem Klonen oder Wiederherstellen `npm run project:init` ausführen. Dafür werden Node.js ab Version 20 und npm benötigt; Gulp muss noch nicht installiert sein. Sobald die Abhängigkeiten vorhanden sind, steht derselbe Task als `project:init` in gulpfile.mjs und unter Wartung in µGulp bereit.

Der Task führt `npm install --no-audit --no-fund` mit dem Lockfile des Repositorys aus. Anschließend installiert er fehlende projektlokale Toolchains: Swift 6.4.4, natives Rust 1.100.0 und Go 1.27.5. Funktionsfähige vorhandene Versionen werden wiederverwendet. Unvollständige oder inkompatible Installationen werden nicht still überschrieben. Eine Sperrdatei verhindert gleichzeitige Initialisierungen. Nach einem Prozessabbruch vor dem Entfernen von `build/project-init.lock` prüfen, dass kein Init mehr läuft.

## Plattform und Voraussetzungen

Die festgelegten nativen Toolchains benötigen Ubuntu 24.04 x86_64, direkt oder unter Windows über WSL. Die WSL-Distribution heißt standardmäßig `Ubuntu`; `MU_NATIVE_WSL` überschreibt diesen Namen. WSL/Ubuntu, Node/npm und Betriebssystembibliotheken müssen vorhanden sein. Systemsoftware wird nicht automatisch installiert und keine erhöhte Berechtigung angefordert. Benötigt werden unter anderem bash, tar, xz und GCC; Swift benötigt außerdem seine Ubuntu-Laufzeitbibliotheken einschließlich libncurses6. Fehlende Voraussetzungen führen zu einem Fehler. Auf anderen Plattformen `npm run project:init -- --npm-only` verwenden und native Compiler getrennt bereitstellen.

`dev/toolchains.json` legt HTTPS-Downloadadressen und SHA-256-Prüfsummen fest. Die Rust-Prüfsumme entspricht der Herstellerdatei, die Go-Prüfsumme dem offiziellen Download-JSON. Die Swift-Prüfsumme stammt vom zuvor heruntergeladenen und lokal getesteten Archiv; die Herstelleradresse mit `.sha256` ist nicht verfügbar. Sie ist eine festgelegte Integritätsprüfung, keine unabhängig bestätigte Herstellersignatur. Die Prüfung erfolgt vor dem Entpacken. Fehlgeschlagene Downloads werden entfernt; vorhandene Archive mit falscher Prüfsumme werden nicht überschrieben.

Archive und Installationen liegen zur Kompatibilität mit bisherigen Arbeitsabläufen unter `build/toolchains014`. Der Erstdownload umfasst etwa 1,31 GB; Entpacken und Installation benötigen mehrere weitere GB und können unter WSL/NTFS wegen vieler kleiner Dateien länger dauern. Ein automatisches Versionsupgrade erfolgt nicht.

Vor nativen Tests die erzeugten Compilerpfade in das aktuelle Terminal laden:

```powershell
. ./build/toolchain-env.ps1
npm run verify:targets -- --only=swift-scalar,swift-go
```

Unter nativem Ubuntu `source build/toolchain-env.sh` verwenden. Ein Kindprozess kann die Umgebung seines aufrufenden Terminals nicht ändern; deshalb ist dieser Schritt ausdrücklich nötig. `npm run project:doctor` prüft Abhängigkeitsauflösung und native Compilerversionen ohne Downloads oder npm-Installation. `--toolchains-only` überspringt npm; `--npm-only` überspringt die nativen Compiler. Doctor ist eine Bereitschaftsprüfung und keine vollständige Kompilierungs- oder Release-Abnahme.

Weitere Sprachziele benötigen getrennte Voraussetzungen: Windows-Rust/rustup mit wasm32-unknown-unknown für die bestehenden Rust/WASM-Tests, .NET/C++-Werkzeuge, Java/Kotlin und Python. Der Init stellt die drei bislang lokal zwischengespeicherten nativen Toolchains wieder her, nicht alle Release-Testplattformen.

## Grenze der NAS-Sicherung

`tools/nasbu/policy.json` schließt den gesamten Ordner `build` und erzeugte `.tgz`-Pakete im Projektstamm aus. Testinstallationen, kompilierte Programme, Installer und Toolchains sind wiederherstellbar und werden nicht gesichert. Flüchtige `.microgulp`-Ausführungsprotokolle, Steuer-/Sitzungsdateien und Taskparameter sind ebenfalls ausgeschlossen. Die dauerhafte `microgulp.config.json`, Quellen, Manifeste, das npm-Lockfile, privates Projektgedächtnis und die Git-Historie bleiben enthalten.

Einmalige Prüfnachweise außerhalb von `build` aufbewahren: private Berichte unter `docs/ai/evidence`, geprüfte öffentliche Belege unter `release-evidence`. Wichtige Zusammenfassungen der Prüfungen für 0.17 und 0.18 wurden vor Einführung des Ausschlusses in das private Gedächtnis kopiert.

NASBU spiegelt den Bestand. Ein späterer echter Lauf entfernt daher bereits gesicherte ausgeschlossene Builddaten nach der normalen Kopier- und Prüfphase. Eine Änderung der Regel allein startet keine Sicherung und löscht nichts. Mit der Vorschau lassen sich anstehende Entfernungen vorher prüfen.

## Dokumentation pflegen

Die deutsche Quelle ist maßgeblich: `dev/docs/readme/de-DE.src.md`, `dev/docs/handbook/de-DE.src.docx` und `dev/docs/project-init/de-DE.src.md`. Fachleitfäden liegen als `<Thema>.de-DE.src.md` unter `dev/docs/planning`. Generierte Dateien nicht direkt bearbeiten.

Wie bei µGulp sind acht Sprachen vorgesehen: de-DE, en-US, es-ES, fr-FR, ru-RU, ja-JP, ko-KR und zh-CN. README und Handbuch stehen in allen acht Sprachen bereit. Die Init-Anleitung bleibt deutsch/englisch; die Fachleitfäden sind zunächst deutsch. Deren weitere Sprachen benötigen eine Erstübersetzung, bevor sie aktiviert werden.

`npm run docs:diff` meldet Änderungen gegenüber dem zuletzt geprüften deutschen Stand und fehlende Übersetzungen in `build/documentation-diff.json`. Bestehende Übersetzungen anhand dieser Differenzen aktualisieren; der Bericht übersetzt nicht automatisch. Bei Word-Dokumenten werden Absatztexte und Absatzstile verglichen; geänderte Dateiprüfsummen weisen zusätzlich auf Änderungen wie Bilder und Formatierung hin, die visuell geprüft werden müssen.

Anschließend `npm run docs`, `npm run docs:planning` und `npm run docs:manual` ausführen und die erzeugten Fassungen prüfen. `npm run verify:docs-examples` führt die dokumentierten C#-, Swift-, WASM- und Paketierungsbeispiele aus; die entsprechenden Compiler müssen vorhanden sein. Erst nach abgeschlossener Übersetzungs- und Layoutprüfung `npm run docs:accept -- --review "Beschreibung der durchgeführten Prüfung"` ausführen. Dieser Schritt aktualisiert die deutschen Vergleichsdateien und die Prüfnachweise; ein normaler Build tut das nicht. Die aktiven Sprachen sind in `dev/docs/languages.json` festgelegt.

Die README beginnt immer mit en-US; de-DE bleibt unabhängig von der Anzeigereihenfolge die Pflegequelle.
