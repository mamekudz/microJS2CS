# Numerische Korrekturen und native Abnahme

## Bit- und Shift-Zuweisungen auf Eigenschaften ab 1.2.0

`ConvertMethodSource` und `ConvertClass` unterstützen in C# und C++ die Operatoren
`&=`, `|=`, `^=`, `<<=`, `>>=` und `>>>=` auf Eigenschaften vom Typ `int` oder
`double`. Im Beispiel ergibt ein Ausgangswert von 5 mit der Maske 2 den Wert 7.

```js
import { ConvertMethodSource } from "gulp-mu-js2xxl";
const source = "function(/*#int*/mask)/*#int*/{return this.flags |= mask;}";
for (const target of ["cs", "cpp"]) {
    console.log(ConvertMethodSource("Enable", source, {
        target, className: "Bits", types: { flags: "int" }
    }));
}
```

Der Name kann auch als festes Stringliteral wie `this["flags"]` angegeben werden.
Neben Instanz- und statischen Mitgliedern werden bekannte Referenzempfänger
unterstützt. Der erzeugte Code wertet den Empfänger einmal aus, liest den alten
Wert, wertet die rechte Seite einmal aus und schreibt das Ergebnis einmal.
Der Ausdruck liefert den berechneten Wert auch dann, wenn der Setter ihn beim
Speichern verändert. Die geprüfte `int`-Grenze gilt weiterhin, auch bei `>>>=`.

### Dynamische Schlüssel und Indizes

```js
// Mit ConvertMethodSource und denselben Zieloptionen wie oben
const apply = "function(/*#string*/key)/*#int*/{return this[key] ^= 3;}";
const shift = "function(/*#int[]*/a,/*#int*/i)/*#int*/{return a[i++] <<= 1;}";
for (const target of ["cs", "cpp"]) {
    console.log(ConvertMethodSource("Apply", apply, {
        target, className: "Bits", types: { flags: "int", mask: "int" }
    }));
    console.log(ConvertMethodSource("Shift", shift, { target }));
}
```

- Für `this[key]` wählt ein typisierter String zur Laufzeit ein bekanntes
  numerisches Feld aus. Bei `ConvertMethodSource` beschreiben die einfachen
  Namen in `types` die verfügbaren Felder. Bei `ConvertClass` begrenzen die
  Felddeklarationen die Auswahl. Für fremde Referenzen sind qualifizierte
  Einträge wie `"obj.flags": "int"` möglich. Ein unbekannter Name löst vor
  Auswertung der rechten Seite eine Ausnahme aus.
- Arrays, verschachtelte Arrays und `List<T>` verwenden geprüfte int32-Indizes.
  In C# sind zusätzlich Rechteckarrays mit zwei Indizes möglich. Der Zugriff
  bleibt an die Grenzen der vorhandenen Sammlung gebunden. C++ benötigt die
  gemeinsamen Collection-Handles der Runtime.
- `Dictionary<K,V>` unterstützt Schlüssel vom Typ `string`, `int` oder
  `double` und wie die anderen Ziele Werte vom Typ `int` oder `double`.
  Fehlende Einträge zählen für die Bitoperation als 0 und entstehen erst beim
  Schreiben. Schlüssel werden gemäß ihrem nativen Typ verglichen.
- Die Zuweisung hält die ursprüngliche Sammlung und den Schlüssel fest.
  Bei `a[i++] ^= (a[0] = 3)` mit `a = [5, 8]` und `i = 0` ist anschließend
  `a[0] = 6` und `i = 1`.

Ungeeignete Zieltypen bleiben ausgeschlossen (`UNSUPPORTED_BITWISE_ASSIGNMENT_TARGET`
oder `UNSUPPORTED_SHIFT_ASSIGNMENT_TARGET`). Für Argumenttypen fremder Methoden
akzeptiert `methodSignatures` den genauen Aufrufpfad wie `Service.View.Enable`.
Ein kurzer Methodenname betrifft weiterhin nur die eigene Klasse.

`npm run verify:numeric-native` prüft unter anderem die Reihenfolge von
Empfänger, Getter, rechter Seite und Setter im Vergleich mit JavaScript.

## Historischer Stand 0.5.3: Bitzuweisungen und berechnete Indizes

Stand 25.12.2026. `ConvertMethodSource` und der darauf aufbauende Klassenexport
übersetzen `&=`, `|=` und `^=` für ausdrücklich als `double` oder `int` deklarierte
Bezeichner mit der JS-ToInt32-Konvertierung. Der alte linke Wert wird vor der
rechten Seite gesichert; diese wird genau einmal ausgewertet. Verschachtelte
Zuweisungen, Ausdruckswerte und temporäre Namenskollisionen sind berücksichtigt.
Wie bei den Shift-Zuweisungen verwenden C# und C++ eine sofort aufgerufene
Closure/Lambda. Die API und die vorhandene Laufzeit bleiben unverändert.

Array-, Property- und Indexer-Ziele sowie andere Speichertypen werden für diese
Bitzuweisungen ausdrücklich mit `UNSUPPORTED_BITWISE_ASSIGNMENT_TARGET` abgelehnt.
Ein allgemeiner Getter-/Setter-Vertrag ist weiterhin nicht implementiert.

Bei bekannten typisierten Arrays und Listen werden numerische Indizes an der
Zugriffsgrenze mit `CheckedInt32` beziehungsweise `checked_int32` geprüft. Damit
bleibt etwa `j-1` zunächst JS-Number-Arithmetik und ergibt trotzdem einen gültigen
nativen Index. Gilt für Lesen, Schreiben, verschachtelte Arrays und C#-Rechteckarrays.
Einfache int-Bezeichner und nichtnegative int32-Literale brauchen keinen Helper.
Dictionary-Schlüssel werden nicht umgewandelt. Der Indexausdruck wird einmal
ausgewertet. Die C++-Prüfung vermeidet zusätzlich implizite double/size_t-Warnungen.

Der unterstützte Vertrag sind ganzzahlige int32-Indizes. Brüche, NaN, Unendlich
und Werte außerhalb int32 lösen eine Bereichsausnahme aus; sie werden weder
abgeschnitten noch modulo 2^32 umgebrochen. Die Sammlung prüft weiterhin ihre
eigenen Grenzen. Das bildet keine beliebigen JavaScript-Arrayproperties, sparse
Arrays oder `undefined` bei ungültigen Zugriffen nach. Numerische Stringschlüssel
und unbekannte Empfängertypen sind keine Erweiterung dieses Vertrags. Der alte
`ConvertMethod`-Parser und Rust/WebAssembly bleiben unverändert.

Abnahme: 428 Tests bestanden. Je 3.005.849 Binär64-Beobachtungen in .NET 10.0.405,
MSVC 19.38.33145 und GCC 13.3.0 wie JavaScript; NaN-Payloads kanonisiert und ±0
unterschieden. Strikte Gleitkommaprofile, Warnungen als Fehler, GCC mit UBSan ohne
Befund. Die neuen 601 Vergleichsfälle umfassen Sonderwerte, RHS-Seiteneffekte,
verschachtelte Zuweisungen, Array-/Listenindizes und unveränderte Dictionary-Keys.
Zusätzlich C#-Bereichsausnahmen für sieben ungültige Indizes und ein Rechteckarray
geprüft. `npm run verify:numeric-native` reproduziert diese Abnahme.

Ein separater lokaler Anwendungskorpus besteht mit 187.231 Ergebnissen je Ziel;
ursprüngliche Bitzuweisungen und berechnete Indizes bleiben darin erhalten.
Weitere Typ-/Plattformanpassungen sind weiterhin nötig. Keine Apple-Clang-,
Unity-/IL2CPP-, vollständige Spiel- oder Performanceabnahme. Clang ist lokal nicht
installiert. Die veröffentlichten 0.5.2-Archive enthalten diese Korrekturen nicht.

## Historischer Stand 0.5.2: Shift-Zuweisungen (25.12.2026)

`ConvertMethodSource` und `ConvertClass` übersetzen `<<=`, `>>=` und `>>>=` für explizit als `double` oder `int` typisierte Bezeichner. Die bisherige Ausgabe `n >>= 1.0` war in C# und C++ ungültig. Jetzt werden alter linker Wert und danach die rechte Seite genau einmal zwischengespeichert; ToInt32/ToUint32 und die Schiebebreite modulo 32 bleiben wie bei den binären Shift-Operatoren. Die Zuweisung liefert den gespeicherten Wert zurück. `int`-Speicherung bleibt geprüft: ein unsigned Ergebnis über 2147483647 führt zur Bereichsausnahme.

Beispiel: `function(/*#double*/n)/*#double*/{return n >>= (n=1);}` ergibt bei n=128 den Wert 64. Der ursprüngliche Wert muss vor der rechten Zuweisung gesichert werden. Ein einfaches textuelles Duplizieren der linken Seite wäre bei komplexen Zielen nicht ausreichend. Deshalb werden Arrayelemente, Properties/Indexer und andere Typen mit `UNSUPPORTED_SHIFT_ASSIGNMENT_TARGET` ausdrücklich abgelehnt. Rust/WASM und der historische `ConvertMethod`-Parser bleiben unverändert.

C# verwendet einen sofort aufgerufenen `System.Func<T>` mit Closure, C++ eine Lambda. Dadurch bleiben auch verschachtelte Zuweisungen, Ausdruckswerte und Seiteneffekte geordnet. Zusätzliche Kosten sind nicht als gemessen oder kostenlos dargestellt. Keine allgemeine Property-/Getter-/Proxy-Semantik.

Regressionen enthalten alle drei Operatoren, NaN, Unendlich, ±0, Brüche, große Werte, negative/übergroße Shiftweiten, Nebenwirkungen, Namenskollisionen, verschachtelte Zuweisungen und Schleifen. Native Binärvergleiche unterscheiden ±0 und vereinheitlichen NaN-Payloads. Für diese Korrektur ist Version 0.5.2 vorgesehen; ältere Archive bleiben unverändert. Die nachfolgenden historischen Abschnitte beschreiben frühere Arbeitsschritte.

Abnahme am 25.12.2026: 185 direkte Tests unter `test/*.test.mjs` bestanden; `npm test` über den vorhandenen Arbeitsbaum meldet 425/425. Die erweiterte native Numerikprüfung besteht mit 3.005.248 Beobachtungen je C#/.NET, MSVC und GCC einschließlich drei Millionen sfc32-Schritten und geprüfter Bereichsausnahme bei `int >>>= 0`. GCC zusätzlich mit UBSan ohne Befund. Toolchains: Node 22.19.0, .NET 10.0.405, MSVC 19.38.33145, GCC 13.3.0; Clang nicht installiert.

Zusätzlich besteht der lokale Rechenfunktions-Prüfstand mit 78.400 Beobachtungen je Ziel unverändert bitgleich zu JavaScript, jetzt mit den originalen `>>=`-Ausdrücken statt des früheren Workarounds. Die übrigen dokumentierten Typ-/Interop-Anpassungen bleiben erforderlich. Mathematische Grenzfehler der Eingabequelle werden dadurch nicht behoben; keine vollständige Spiel-, Apple-/Unity-/Firefox- oder Geschwindigkeitsabnahme. Nachweise: `build/numeric-native/acceptance.json`, `build/issue606/acceptance.json`, `build/shift-npm-test.log`.

Lokaler Entwicklungsstand 0.3.1 nach der RÃ¼ckmeldung zu 0.3.0. Noch keine VerÃ¶ffentlichung. Die sechs Ã¶ffentlichen Exporte und die Text-/Artefakt-EingÃ¤nge bleiben erhalten. Die Korrekturen betreffen `ConvertMethodSource` und dessen Verwendung durch `ConvertClass`; der historische separate `ConvertMethod`-Parser wird dadurch nicht erweitert.

## Korrigierte Ãœbersetzung

- Zuweisungen innerhalb eines Ausdrucks behalten ihre Klammern. `while ((i = i - 1) > 0)` lÃ¤uft fÃ¼r `i = 5` viermal. EigenstÃ¤ndige Zuweisungen und Zuweisungen in der Initialisierung/Aktualisierung einer `for`-Schleife behalten gÃ¼ltige C#-Anweisungssyntax.
- Numerisches binÃ¤res `+`, `-`, `*`, `/` und `%` rechnet im KompatibilitÃ¤tspfad mit `double`-Operanden. Dadurch wird beispielsweise `1 / 2` zu 0,5 und `(a + b) | 0` fÃ¼hrt erst Number-Arithmetik, dann ToInt32 aus. Auch die Rundung einer groÃŸen Multiplikation erfolgt vor `| 0`; eine beliebige Ersetzung durch Ganzzahl-Moduloarithmetik wÃ¤re falsch. Bekannte String-Verkettungen bleiben String-Operationen.
- `>>>` verwendet ToInt32/ToUint32-kompatible Umwandlung einschlieÃŸlich NaN, Unendlichkeit, negativer Werte und Werten auÃŸerhalb von 32 Bit. Die Schiebebreite wird auf fÃ¼nf Bit begrenzt; das Ergebnis bleibt eine nichtnegative `double`-Zahl bis 4294967295. Ein direkter C++-Cast eines beliebigen `double` nach `uint32_t` wird vermieden. Der C++-Helfer wertet seine beiden Eingaben Ã¼ber eine Initialisiererliste geordnet aus.
- Numerischer Rest wird in C++ Ã¼ber `std::fmod`, in C# Ã¼ber `%` auf `double` erzeugt. `~` verwendet ausdrÃ¼cklich ToInt32.
- `Math.min`/`Math.max` verwenden gemeinsame Laufzeithelfer fÃ¼r NaN, Vorzeichen von Null, gemischte numerische Argumente, mehrere Argumente und die IdentitÃ¤ten bei null Argumenten. C++-Initialisiererlisten erhalten die Auswertungsreihenfolge. `Math.sign` erhÃ¤lt NaN und negative Null.
- Die reine IR unterstÃ¼tzt zusÃ¤tzlich `floor`, `ceil`, `trunc`, `abs`, `sign`, `min` und `max`. UnÃ¤re Intrinsics verlangen ein Number64-Argument; min/max akzeptieren beliebig viele. Beide Zielsprachen erhalten dieselbe geprÃ¼fte IR.

Die mitgelieferten Laufzeiten werden auch fÃ¼r ToInt32, unsigned shift und geprÃ¼fte `int`-Speicherung benÃ¶tigt. C++ muss mindestens C++20 verwenden.

## Grenze der int-Annotation

JavaScript-Number ist kein nativer 32-Bit-Speicher. Wenn das Ergebnis einer binÃ¤ren Zahlenoperation unmittelbar in einen annotierten `int` geschrieben oder als `int` zurÃ¼ckgegeben wird, prÃ¼ft die Laufzeit Ganzzahligkeit und Wertebereich. Ein unreprÃ¤sentierbares Ergebnis lÃ¶st eine Ausnahme aus, statt in C++ undefiniert Ã¼berzulaufen oder still gekÃ¼rzt zu werden. Wer ausdrÃ¼cklich JS-Wraparound braucht, schreibt beispielsweise `a = (a + b) | 0`; fÃ¼r unbeschrÃ¤nkte Number-Zwischenergebnisse ist `double` zu verwenden.

Dies ist keine allgemeine SicherheitsprÃ¼fung aller Ganzzahloperationen: zusammengesetzte Zuweisungen wie `+=`, `++`/`--`, unÃ¤res Minus auf int-Variablen, externe Aufrufe und weitere annotierte Integerbreiten benÃ¶tigen weiterhin eigene BereichsvertrÃ¤ge. Ebenso wird hier keine vollstÃ¤ndige Auswertungsreihenfolge beliebiger effektbehafteter C++-AusdrÃ¼cke zugesagt. Der sfc32-Test verwendet ausdrÃ¼ckliche Koerzierung und einen nachweislich im Bereich liegenden SchleifenzÃ¤hler.

## Reproduzierbare Abnahme

```powershell
npm test
npm run verify:numeric-native
npm run verify:filter-native
```

`verify:numeric-native` benÃ¶tigt Windows mit .NET 10/MSVC und WSL Ubuntu mit GCC. Clang wird zusÃ¤tzlich geprÃ¼ft, wenn es dort installiert ist; andernfalls wird es ausdrÃ¼cklich als ungeprÃ¼ft protokolliert. Der Runner erzeugt C# und C++ ausschlieÃŸlich Ã¼ber den Ã¶ffentlichen Paketimport aus denselben unverÃ¤ndert in JavaScript ausgefÃ¼hrten Quellen.

GeprÃ¼ft sind 738 Grenzfallbeobachtungen: unter anderem verschachtelte Zuweisung, Division, Addition und Multiplikation vor Koerzierung, unsigned shifts mit verschiedenen Breiten, Restwert, NaN, Â±Infinity, Subnormals, Â±0 und Math-Funktionen sowohl im IR- als auch im KompatibilitÃ¤tspfad. Hinzu kommen drei Seeds mit je 1.000.000 Ausgaben des unverÃ¤ndert Ã¼bersetzten sfc32, dessen Zustandsvariablen ausdrÃ¼cklich als `int` annotiert sind. Jede einzelne Ausgabe wird verglichen, nicht nur eine zusammenfassende PrÃ¼fsumme. Ein weiterer nativer Test verlangt die Ausnahme am int-Speicherlimit.

| Ziel | Profil | Ergebnis |
| --- | --- | --- |
| JavaScript | Node 22.19.0 | AusgefÃ¼hrte Referenz |
| C# | .NET 10.0.405, Release, checked arithmetic, Warnungen als Fehler | 3.000.739 Beobachtungen bestanden |
| C++20 / MSVC | 19.38.33145, `/O2 /fp:strict /W4 /WX` | 3.000.739 Beobachtungen bestanden |
| C++20 / GCC | Ubuntu GCC 13.3.0, `-O2 -ffp-contract=off -Wall -Wextra -Werror -fsanitize=undefined -fno-sanitize-recover=all` | 3.000.739 Beobachtungen bestanden, keine UBSan-Meldung |
| Clang | In der verwendeten WSL-Umgebung nicht installiert | Nicht geprÃ¼ft |

Verglichen werden alle BinÃ¤r64-Bits einschlieÃŸlich des Vorzeichens von Null; NaN-Payloads werden kanonisiert. Der zusÃ¤tzliche native Speichergrenztest prÃ¼ft den Annotationsvertrag und ist kein JS-Ausnahmevergleich. Rohdaten, Compilerprotokolle und `acceptance.json` liegen unter `build/numeric-native/`.

Die bestehende strukturierte BuildFilterâ†’ÂµVaryâ†’ÂµJS2XXL-Abnahme besteht erneut mit 21 BinÃ¤r64-Beobachtungen je C#-/MSVC-Ziel. Die Ergebnisse sind keine Abnahme eines vollstÃ¤ndigen Spiels, einer Engine oder transzendenter Math-Funktionen. Die separate RÃ¼ckmeldung zu handgeschriebenen GCC-/Clang-Programmen ersetzt keine dieser PaketprÃ¼fungen. Gemeinsame versionierte Implementierungen fÃ¼r `hypot`, `atan2`, `exp`, `pow`, `sin` und `cos` bleiben Roadmap-Arbeit.

## Version 0.5.1: ToInt32-Schnellpfad (24.12.2026)

Noch nicht verÃ¶ffentlicht. `mu_js::to_int32` verwendet fÃ¼r `-2^53 < value < 2^53`
zunÃ¤chst eine sichere, gegen null abschneidende Konvertierung nach `int64_t`, dann
die in C++20 definierte Modulo-Konvertierung nach `int32_t`. Die BereichsprÃ¼fung
schlieÃŸt NaN und Unendlich aus. An den Grenzen und auÃŸerhalb bleibt der bisherige
`trunc`/`fmod`-Pfad erhalten. Kein direkter Double-nach-int32-Cast auÃŸerhalb dessen
Wertebereich, keine Ã„nderung der API oder des Collection-Modells.

Grundlage: [C++-Konvertierungsregeln](https://en.cppreference.com/w/cpp/language/implicit_conversion),
Abschnitte Integral conversions und Floatingâ€“integral conversions. C++20 und die
bisherigen strikten Gleitkommaoptionen bleiben erforderlich.

Die gemeinsame Fixture enthÃ¤lt zusÃ¤tzlich 4.166 ToInt32-Eingaben: Â±0, NaN,
Â±Unendlich, Subnormals, BrÃ¼che, Nachbarschaften von 2^31/2^32/2^53/2^63 sowie alle
2.048 BinÃ¤r64-Exponenten mit beiden Vorzeichen und nichtleerem Mantissenmuster.
Die JavaScript-Referenz wird zusÃ¤tzlich gegen BigInt-Trunkierung/Modulo geprÃ¼ft.
Der native Runner schreibt groÃŸe Testzahlen ausdrÃ¼cklich als Gleitkommaliterale,
damit Testdaten nicht schon beim Kompilieren zu groÃŸen Integerliteralen werden.

Abnahme: 3.004.905 Ergebnisse je Ziel in .NET 10.0.405, MSVC 19.38.33145 und GCC
13.3.0 bitgleich zur JS-Referenz, GCC mit UBSan. ZusÃ¤tzlich 150.007 Arraybeobachtungen
je Ziel bestanden. Clang ist lokal nicht installiert; Apple Clang/Unity bleiben offen.
Die oben dokumentierten 3.000.739 Ergebnisse beschreiben den frÃ¼heren Stand.

Ein separater GCC-`-O2`-Mikrobenchmark (drei DurchgÃ¤nge, je 10.240.000 Konvertierungen,
4.096 wechselnde Werte) maÃŸ 16,13â€“16,27 ns zuvor und 1,39â€“1,42 ns danach bei gleicher
Ergebnissumme. Dies ist keine Spiel- oder JavaScript-Performanceabnahme. Rohdaten:
`build/numeric-native/acceptance.json`, `build/issue428-bench.cpp` und lokale Issue-Abnahme.

## Lizenzstatus

Der Rechteinhaber hat MIT ausdrÃ¼cklich freigegeben. LICENSE und npm-Metadaten enthalten MIT; dies umfasst die mitgelieferten KompatibilitÃ¤tslaufzeiten. Ã„ltere Aussagen zum offenen Lizenzstatus sind Ã¼berholt. Die numerische Ã„nderung benÃ¶tigt ein neu geprÃ¼ftes Paketarchiv; zuvor vorbereitete Archive werden dadurch nicht automatisch aktualisiert. Die mitgelieferten Word-/PDF-HandbÃ¼cher stammen noch aus dem vorherigen Dokumentationsstand; fÃ¼r diese ErgÃ¤nzungen ist diese Markdown-Abnahme maÃŸgeblich.
