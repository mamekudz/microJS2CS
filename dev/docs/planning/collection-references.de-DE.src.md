# Collection-Identität und Lebensdauer in C++

Stand: 24.12.2026. **Paketstand 0.5.0: Korrektur der Collection-Semantik aus 0.4.3.** Die JavaScript-Text-API und die C#-Typen bleiben erhalten. Die erzeugten nativen Collectiontypen ändern sich; C++-Aufrufer müssen migriert und neu kompiliert werden.

## Einheitliche Typabbildung

| Annotation | C# | Neue C++-Abbildung |
| --- | --- | --- |
| `int[]` | `int[]` | `mu_js::array<std::int32_t>` |
| `int[][]` | `int[][]` | `mu_js::array<mu_js::array<std::int32_t>>` |
| `List<int>` | `List<int>` | `mu_js::list<std::int32_t>` |
| `Dictionary<string,int[]>` | `Dictionary<string,int[]>` | `mu_js::dictionary<std::u16string, mu_js::array<std::int32_t>>` |

Die Typen sind kleine Handles mit gemeinsam besessenem Speicher (`std::shared_ptr` auf einen internen Vektor bzw. eine Map). Kopieren eines Handles kopiert **nicht** die Collectioninhalte. Das gilt für Parameter, lokale Variablen, Zuweisungen, Rückgaben, Klassenfelder und Callback-Signaturen. Verschachtelte Collections enthalten wiederum Handles.

- Änderungen an Elementen sind über alle Aliase sichtbar.
- Eine Neuzuweisung bindet nur das betroffene Handle neu; andere Aliase behalten das bisherige Objekt.
- Parameter erhalten Handlekopien. Eine lokale Parameterneuzuweisung ersetzt deshalb nicht die Collectionvariable des Aufrufers.
- Unterarrays bleiben gültig, wenn der äußere Container wächst, ein Eintrag ersetzt/entfernt wird oder eine Funktion endet, solange ein Handle erhalten bleibt.
- Die nativen Operatoren `==` und `!=` vergleichen Objektidentität. Getrennte Collections gleichen Inhalts bleiben verschieden.

## Beispiel aus der Text-API

```javascript
import { ConvertMethodSource } from 'gulp-mu-js2xxl';
const source = `function() /*#int*/ {
    var /*#int[]*/a = [0];
    var /*#int[]*/b = a;
    b[0] = 7;
    return a[0];
}`;
console.log(ConvertMethodSource('Probe', source, { target: 'cpp' }));
```

Beide C++-Variablen verwenden `mu_js::array<std::int32_t>`. Das Literal wird mit `mu_js::array<std::int32_t>::from({ 0 })` angelegt. Ergebnis in JS, C# und C++: **7**. In der bisherigen C++-Wertabbildung war das Ergebnis 0.

## Migration nativer Aufrufer

Die Korrektur ändert erzeugte C++-Signaturen und ABI. Quellen und Runtime gemeinsam neu erzeugen/kopieren; alle beteiligten Übersetzungseinheiten neu kompilieren. Alte Header und Objektdateien nicht mischen. Die Typen stehen in der bestehenden Datei `mu_js_runtime.hpp`, erreichbar über den unveränderten Export `CppRuntimeHeader`; keine zusätzliche Bibliothek nötig.

```cpp
#include "mu_js_runtime.hpp"
void Advance(mu_js::array<std::int32_t> state);

// Innerhalb der aufrufenden Funktion:
auto state = mu_js::array<std::int32_t>::from({0});
Advance(state);
```

Auch eigene CPP-Sprachblöcke und native Callback-Signaturen müssen die neuen Typen verwenden. Es gibt keine implizite Übernahme beliebiger `std::vector`/`std::map`: Diese würde erneut Inhalte kopieren oder problematische Lebensdauern erzeugen.

Explizite `cppTypes`-Zuordnungen behalten Vorrang. Ein Mapping auf `std::vector<T>` wählt weiterhin Wertkopien; `std::vector<T>&` behält den bisherigen manuellen Referenzvertrag. Solche Overrides liegen außerhalb der Garantie des Standard-Handlemodells und müssen über alle betroffenen Typverwendungen hinweg konsistent sein. Der alte Workaround allein löst lokale Aliase, Rückgaben und geteilte Unterarrays nicht.

## Null, leere Collections und Grenzen

- Default-initialisierte native Handles sind null, passend zu C#-Collectionfeldern. `nullptr` kann zugewiesen und verglichen werden.
- `Type::from({})` erzeugt eine **frische, nicht-null** leere Collection. Der Konverter nutzt diese Factory auch bei leeren Literalen. Natives `Type{}` bezeichnet dagegen ein null-Handle.
- Normale Parameterneuzuweisungen und null-Standardargumente sind nun unterstützt. Nicht-null-Collectiondefaults bleiben mit `UNSUPPORTED_CPP_COLLECTION_DEFAULT` diagnostiziert. Eine initialisierende Wiederdeklaration eines Collectionparameters mit `var` bleibt außerhalb des Profils (`UNSUPPORTED_COLLECTION_REDECLARATION`); für Neubindung eine normale Zuweisung verwenden.
- Inkrement/Dekrement und zusammengesetzte Zuweisungen auf ganze Standardcollections erhalten `UNSUPPORTED_COLLECTION_OPERATOR`.
- Nullzugriffe und ungültige Sequenzindizes werfen C++-Exceptions. Identische JS-/C#-Exceptiontypen oder Texte werden nicht zugesagt.
- Kein vollständiger dynamischer JS-Heap: Sparse Arrays, beliebige Properties, automatische Arrayverlängerung durch Indexzuweisung, undefined-Elemente und allgemeine Coercion bleiben offen. `new Array(n)` verwendet typisierte Initialwerte statt JavaScript-Löchern.
- Dictionarytests verwenden vorhandene Schlüssel bzw. explizite Schreibzugriffe mit Ganzzahl-/Stringschlüsseln. Sortierreihenfolge der Map und implizites Anlegen fehlender Schlüssel beim nativen Indexzugriff sind nicht allgemeine JS-Objektsemantik.
- Queue/Stack bleiben bei ihrer bisherigen STL-Abbildung und gehören nicht zu dieser Referenzkorrektur.
- Gemeinsamer Besitz gilt für Collectionstorage. Rohe Engineobjekt-Zeiger, Callback-Lebensdauer, zyklische Heapstrukturen und Thread-Sicherheit werden nicht allgemein gelöst; kein Tracing-GC. Eigene native Referenzen/Iteratoren auf äußere Containerelemente können bei Strukturänderungen weiterhin ungültig werden. Stabile Unterarrayaliase sind **Handlekopien**, keine C++-Referenzen auf einen Vektorslot.
- Allokationen und Referenzzählung verursachen Aufwand. Eine Performanceabnahme im vollständigen Spiel steht aus. Rust/Wasm übernehmen lokal nun den Referenzvertrag; siehe [aktuellen Umfang](rust-compatibility.de-DE.md).

## Native Regressionen und Ergebnis

```text
npm test
npm run verify:collection-references
npm run verify:array-parameters
npm run verify:numeric-native
npm run verify:filter-native
```

Die erste Prüfung des veröffentlichten 0.4.3-Quellstands ergab **22 falsche C++-Ergebnisse in 26 gezielten Fällen**. Das war eine Auswahl von Problemfällen, keine allgemeine Fehlerquote. Alle ursprünglichen Sollwerte bleiben unverändert. Im nativen Treiber wurde nur die Typverwendung an der C++-Aufrufgrenze migriert.

Der erweiterte Collectiontest besteht jetzt mit **52/52 Fällen in JavaScript, C#, MSVC und GCC**: Parameter, lokale Aliase/Zuweisungen, Rückgaben, geteilte/ersetzte/entfernte Unterarrays, gemischte `List<Dictionary<int,int[]>>`, Identität, Konstruktorfeldalias, Neubindung, null-Defaults, frische leere Collections, Bool-Arrays und Stringschlüssel. Ein Unterarray wird nach 4.096 Vergrößerungen der äußeren Liste erneut verwendet; weitere Fälle prüfen die Lebensdauer nach Funktionsende und Zeilenersetzung.

Zusätzlich prüfen C++-Programme Exceptions bei null-Sequenz, null-Dictionary und einem Index außerhalb einer leeren Sequenz. Das strikte Gate endet nur bei vollständiger Übereinstimmung erfolgreich; Abweichungen bleiben Exitcode 1.

Weitere Abnahme: **194 Node-Tests** bestanden; Array-/Callback-/sfc32-Test mit jeweils **150.007** bitgleichen Beobachtungen und Numeriktest mit jeweils **3.000.739** Beobachtungen in C#, MSVC und GCC bestanden. Annotated-v1-Pipeline: **21** bitgleiche Beobachtungen je Ziel. Node-Tests allein ersetzen keine native Abnahme.

Toolchains: Node 22.19.0, .NET 10.0.405, MSVC 19.38.33145, GCC 13.3.0/WSL Ubuntu. C++20, optimierte Builds, Warnungen als Fehler; Collectiontest unter GCC zusätzlich AddressSanitizer/UndefinedBehaviorSanitizer ohne Befunde. **Clang fehlt; Apple Clang, macOS und Unity-IL2CPP wurden nicht geprüft.** Kein vollständiger Spieltest.

Nachweise: `build/collection-references-before-fix.json`, `build/collection-references-native/acceptance.json`, `build/array-parameters-native/acceptance.json`, `build/numeric-native/acceptance.json` und `build/filter-handoff-native/`. Die Compilerquellen von 0.5.0 unterscheiden sich von 0.4.3; das ältere Archiv wurde nicht verändert. Die drei nativen Prüfbefehle für Collections, Arrayparameter und Numerik sowie ihre Fixtures werden im npm-Paket mitgeliefert. Die 194 Node-Tests beziehen sich auf die vollständige Repository-Arbeitskopie; das npm-Paket enthält die gezielten Collection-/Arraytests.

## Reflection und AOT

Die Proben verwenden statisch bekannte Typen, keine Laufzeit-Reflection. Die Korrektur behebt Referenz-/Kopiersemantik, keine Unity-AOT-/Stripping-Probleme. Eine historische Apple-/Unity-Ursache ist damit weder identifiziert noch ausgeschlossen. Die interne Funktion `GetType` arbeitet beim Übersetzen auf Syntax und Annotationen, nicht als generierte .NET-Laufzeit-Reflection.
