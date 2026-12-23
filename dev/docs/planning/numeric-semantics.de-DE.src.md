# Numerische Korrekturen und native Abnahme

Lokaler Entwicklungsstand 0.3.1 nach der Rückmeldung zu 0.3.0. Noch keine Veröffentlichung. Die sechs öffentlichen Exporte und die Text-/Artefakt-Eingänge bleiben erhalten. Die Korrekturen betreffen `ConvertMethodSource` und dessen Verwendung durch `ConvertClass`; der historische separate `ConvertMethod`-Parser wird dadurch nicht erweitert.

## Korrigierte Übersetzung

- Zuweisungen innerhalb eines Ausdrucks behalten ihre Klammern. `while ((i = i - 1) > 0)` läuft für `i = 5` viermal. Eigenständige Zuweisungen und Zuweisungen in der Initialisierung/Aktualisierung einer `for`-Schleife behalten gültige C#-Anweisungssyntax.
- Numerisches binäres `+`, `-`, `*`, `/` und `%` rechnet im Kompatibilitätspfad mit `double`-Operanden. Dadurch wird beispielsweise `1 / 2` zu 0,5 und `(a + b) | 0` führt erst Number-Arithmetik, dann ToInt32 aus. Auch die Rundung einer großen Multiplikation erfolgt vor `| 0`; eine beliebige Ersetzung durch Ganzzahl-Moduloarithmetik wäre falsch. Bekannte String-Verkettungen bleiben String-Operationen.
- `>>>` verwendet ToInt32/ToUint32-kompatible Umwandlung einschließlich NaN, Unendlichkeit, negativer Werte und Werten außerhalb von 32 Bit. Die Schiebebreite wird auf fünf Bit begrenzt; das Ergebnis bleibt eine nichtnegative `double`-Zahl bis 4294967295. Ein direkter C++-Cast eines beliebigen `double` nach `uint32_t` wird vermieden. Der C++-Helfer wertet seine beiden Eingaben über eine Initialisiererliste geordnet aus.
- Numerischer Rest wird in C++ über `std::fmod`, in C# über `%` auf `double` erzeugt. `~` verwendet ausdrücklich ToInt32.
- `Math.min`/`Math.max` verwenden gemeinsame Laufzeithelfer für NaN, Vorzeichen von Null, gemischte numerische Argumente, mehrere Argumente und die Identitäten bei null Argumenten. C++-Initialisiererlisten erhalten die Auswertungsreihenfolge. `Math.sign` erhält NaN und negative Null.
- Die reine IR unterstützt zusätzlich `floor`, `ceil`, `trunc`, `abs`, `sign`, `min` und `max`. Unäre Intrinsics verlangen ein Number64-Argument; min/max akzeptieren beliebig viele. Beide Zielsprachen erhalten dieselbe geprüfte IR.

Die mitgelieferten Laufzeiten werden auch für ToInt32, unsigned shift und geprüfte `int`-Speicherung benötigt. C++ muss mindestens C++20 verwenden.

## Grenze der int-Annotation

JavaScript-Number ist kein nativer 32-Bit-Speicher. Wenn das Ergebnis einer binären Zahlenoperation unmittelbar in einen annotierten `int` geschrieben oder als `int` zurückgegeben wird, prüft die Laufzeit Ganzzahligkeit und Wertebereich. Ein unrepräsentierbares Ergebnis löst eine Ausnahme aus, statt in C++ undefiniert überzulaufen oder still gekürzt zu werden. Wer ausdrücklich JS-Wraparound braucht, schreibt beispielsweise `a = (a + b) | 0`; für unbeschränkte Number-Zwischenergebnisse ist `double` zu verwenden.

Dies ist keine allgemeine Sicherheitsprüfung aller Ganzzahloperationen: zusammengesetzte Zuweisungen wie `+=`, `++`/`--`, unäres Minus auf int-Variablen, externe Aufrufe und weitere annotierte Integerbreiten benötigen weiterhin eigene Bereichsverträge. Ebenso wird hier keine vollständige Auswertungsreihenfolge beliebiger effektbehafteter C++-Ausdrücke zugesagt. Der sfc32-Test verwendet ausdrückliche Koerzierung und einen nachweislich im Bereich liegenden Schleifenzähler.

## Reproduzierbare Abnahme

```powershell
npm test
npm run verify:numeric-native
npm run verify:filter-native
```

`verify:numeric-native` benötigt Windows mit .NET 10/MSVC und WSL Ubuntu mit GCC. Clang wird zusätzlich geprüft, wenn es dort installiert ist; andernfalls wird es ausdrücklich als ungeprüft protokolliert. Der Runner erzeugt C# und C++ ausschließlich über den öffentlichen Paketimport aus denselben unverändert in JavaScript ausgeführten Quellen.

Geprüft sind 738 Grenzfallbeobachtungen: unter anderem verschachtelte Zuweisung, Division, Addition und Multiplikation vor Koerzierung, unsigned shifts mit verschiedenen Breiten, Restwert, NaN, ±Infinity, Subnormals, ±0 und Math-Funktionen sowohl im IR- als auch im Kompatibilitätspfad. Hinzu kommen drei Seeds mit je 1.000.000 Ausgaben des unverändert übersetzten sfc32, dessen Zustandsvariablen ausdrücklich als `int` annotiert sind. Jede einzelne Ausgabe wird verglichen, nicht nur eine zusammenfassende Prüfsumme. Ein weiterer nativer Test verlangt die Ausnahme am int-Speicherlimit.

| Ziel | Profil | Ergebnis |
| --- | --- | --- |
| JavaScript | Node 22.19.0 | Ausgeführte Referenz |
| C# | .NET 10.0.405, Release, checked arithmetic, Warnungen als Fehler | 3.000.739 Beobachtungen bestanden |
| C++20 / MSVC | 19.38.33145, `/O2 /fp:strict /W4 /WX` | 3.000.739 Beobachtungen bestanden |
| C++20 / GCC | Ubuntu GCC 13.3.0, `-O2 -ffp-contract=off -Wall -Wextra -Werror -fsanitize=undefined -fno-sanitize-recover=all` | 3.000.739 Beobachtungen bestanden, keine UBSan-Meldung |
| Clang | In der verwendeten WSL-Umgebung nicht installiert | Nicht geprüft |

Verglichen werden alle Binär64-Bits einschließlich des Vorzeichens von Null; NaN-Payloads werden kanonisiert. Der zusätzliche native Speichergrenztest prüft den Annotationsvertrag und ist kein JS-Ausnahmevergleich. Rohdaten, Compilerprotokolle und `acceptance.json` liegen unter `build/numeric-native/`.

Die bestehende strukturierte BuildFilter→µVary→µJS2CS-Abnahme besteht erneut mit 21 Binär64-Beobachtungen je C#-/MSVC-Ziel. Die Ergebnisse sind keine Abnahme eines vollständigen Spiels, einer Engine oder transzendenter Math-Funktionen. Die separate Rückmeldung zu handgeschriebenen GCC-/Clang-Programmen ersetzt keine dieser Paketprüfungen. Gemeinsame versionierte Implementierungen für `hypot`, `atan2`, `exp`, `pow`, `sin` und `cos` bleiben Roadmap-Arbeit.

## Lizenz und Auslieferung

Der Rechteinhaber hat MIT ausdrücklich freigegeben. LICENSE und npm-Metadaten enthalten MIT; dies umfasst die mitgelieferten Kompatibilitätslaufzeiten. Ältere Aussagen zum offenen Lizenzstatus sind überholt. Die numerische Änderung benötigt ein neu geprüftes Paketarchiv; zuvor vorbereitete Archive werden dadurch nicht automatisch aktualisiert. Die mitgelieferten Word-/PDF-Handbücher stammen noch aus dem vorherigen Dokumentationsstand; für diese Ergänzungen ist diese Markdown-Abnahme maßgeblich.
