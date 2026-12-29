# Arrayparameter: Identität und lokale Neubindung

Paketstand: 0.5.0, Weiterentwicklung nach 0.4.3. Die Text-API und C#-Signaturen bleiben erhalten. Der vollständige native Vertrag, Migration und Prüfergebnisse stehen unter [Collection-Referenzen](collection-references.de-DE.md).

## Historie und aktuelles Verhalten

Bis 0.4.2 wurden C++-Arrayparameter als Vektorkopien übergeben; Elementänderungen gingen beim Aufrufer verloren. Release 0.4.3 korrigierte die Parameter mit `std::vector<T>&`, löste damit aber noch keine lokale Neubindung, Rückgaben oder geteilte Unterarrays.

Die Weiterentwicklung in 0.5.0 verwendet nun durchgängig `mu_js::array<T>`-Handles. Ein Parameter erhält eine Kopie des Handles auf denselben Speicher. Änderungen an Elementen sind sichtbar, eine Neuzuweisung betrifft nur das lokale Handle.

```javascript
import { ConvertMethodSource } from 'gulp-mu-js2xxl';
const source = 'function(/*#int[]*/state){state[0]=state[0]+1;}';
console.log(ConvertMethodSource('Advance', source, { target: 'cpp' }));
```

Neue native Signatur: `void Advance(mu_js::array<std::int32_t> state)`. Aus `[0]` wird beim Aufrufer `[1]`. Die C#-Signatur bleibt `public void Advance(int[] state)`. Native Aufrufer legen beispielsweise `auto state = mu_js::array<std::int32_t>::from({0});` an und kompilieren gegen die neue Runtime.

Dies gilt ebenso für Klassenmethoden, Konstruktoren und generierte Callback-Signaturen. Rückgaben, lokale Variablen, Felder und Unterarrays verwenden dasselbe Handlemodell. Explizite `cppTypes`-Overrides behalten Vorrang und ihren eigenen, vom Anwender zu prüfenden Vertrag. Skalare Parameter bleiben unverändert.

## Grenzen und Diagnosen

Normale Parameterneuzuweisungen sowie null-Defaults sind jetzt unterstützt. Die frühere Diagnose `UNSUPPORTED_CPP_ARRAY_REBIND` entfällt für normale Neubindungen. Nicht-null-Collectiondefaults erhalten `UNSUPPORTED_CPP_COLLECTION_DEFAULT`; eine initialisierende var-Wiederdeklaration des Parameters bleibt außerhalb des Profils. Eigene Native-Blöcke und C++-Aufrufer müssen an die neuen Typen angepasst werden. Eine automatische Konvertierung alter Vektoren in Handles findet nicht statt.

Keine vollständige JS-Arrayruntime: Sparse Arrays, automatische Indexverlängerung, undefined, beliebige Properties und allgemeine Coercion bleiben offen. Rust/Wasm übernehmen lokal nun den Referenzvertrag; siehe [aktuellen Umfang](rust-compatibility.de-DE.md). Weitere Grenzen, insbesondere Engineobjekte und Iteratoren, beschreibt der Collectionvertrag.

## Abnahme

`npm run verify:array-parameters` prüft weiterhin Elementänderung, Weiterleitung, gleiche Argumente, verschachtelten Zugriff, negative Null, Klassen-Callbacks und sfc32 mit drei Saaten und je 10.000 Aufrufen inklusive vollständiger Zustandsprüfung. **Je 150.007 Binär64-Werte** stimmen in C#, MSVC und GCC mit JavaScript überein. Die Gegenprobe mit expliziter Vektor-Wertzuordnung reproduziert die bewusst gewählte Kopiersemantik dieses Overrides.

`npm run verify:collection-references` ergänzt **52 native Identitäts-/Lebensdauerfälle**, alle bestanden. Compilerwarnungen gelten als Fehler; GCC im Collectiontest mit ASan/UBSan. Clang fehlt; Apple und Unity sind nicht abgenommen. Quellen, Logs und Berichte liegen unter `build/array-parameters-native/` bzw. `build/collection-references-native/`.
