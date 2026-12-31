## Français

µJS2XXL traduit les méthodes et classes JavaScript annotées en code source pour d’autres langages. Il convient à la logique d'application partagée avec des spécifications de type explicites et des limites de langage documentées. Une application de navigateur complète n'est pas automatiquement portée ; Le remplacement des DOM, graphiques, audio ou réseau API n'est pas inclus.

###Installation

Le prérequis est Node.js à partir de la version 20.

```sh
npm install --save-dev --save-exact gulp-mu-js2xxl@+++VERSION+++
```

L'ancien package `gulp-mu-js2cs` a été renommé `gulp-mu-js2xxl`. Pendant la migration, les dépendances des packages et les chemins d’importation doivent être ajustés.

### Démarrage rapide

```js
import { ConvertMethodSource } from "gulp-mu-js2xxl";

const source = "function(/*#double*/value)/*#double*/ { return value * 2; }";
const csharp = ConvertMethodSource("Scale", source);
console.log(csharp);
```

La destination par défaut est C#. Une autre cible prise en charge peut être choisie via l'argument d'option, telle que `{ target: "cpp" }`. Le convertisseur fournit le code source ; le projet utilisateur fournit l'application environnante, le runtime d'accompagnement requis et le compilateur.

### Autres exemples pratiques

#### Compilez et exécutez WebAssembly

Enregistrez sous generate-wasm.mjs et exécutez avec Node.js. Cet exemple scalaire nécessite un compilateur Rust avec la cible wasm32-unknown-unknown.

```js
import { ConvertMethodSource } from "gulp-mu-js2xxl";
import { writeFile } from "node:fs/promises";
const source = "function(/*#double*/value)/*#double*/" +
    "{ return value * 2; }";
await writeFile("module.rs",
    ConvertMethodSource("Scale", source, { target: "wasm" }));
```

Compilez le fichier Rust généré :

```sh
rustc --edition=2024 --target wasm32-unknown-unknown --crate-type cdylib module.rs -O -o module.wasm
```

Exécutez ensuite ce module Node.js dans le même répertoire. Le résultat est 6.

```js
import { readFile } from "node:fs/promises";
const { instance } = await WebAssembly.instantiate(
    await readFile("module.wasm"), {});
console.log(instance.exports.mu_Scale(3)); // 6
```

#### Chiffrer les octets et les récupérer inchangés

Ce pass local montre l'emballage déconnecté API. La clé n'existe que pour ce processus. Le stockage des clés et le partage en ligne autorisé sont des tâches distinctes ; un secret partagé n'appartient pas de manière permanente à un client public.

```js
import { GenerateKey, EncryptBytes, DecryptBytes }
    from "gulp-mu-js2xxl/package";
const key = GenerateKey();
const metadata = {
    keyId: "demo-key", packageId: "demo-data",
    release: "demo", contentType: "application/octet-stream"
};
try {
    const packed = await EncryptBytes(new Uint8Array([1, 2, 3]),
        { key, metadata });
    const result = await DecryptBytes(packed,
        { key, expected: metadata });
    console.log([...result.bytes].join(",")); // 1,2,3
} finally {
    key.fill(0);
}
```

#### Charger les niveaux utilisateur non chiffrés

Dans une application de navigateur, remplacez le fichier d'exemple par le fichier sélectionné par l'utilisateur. Le texte brut est expressément autorisé ; Le schéma de niveaux du jeu doit également être vérifié. Aucun code de jeu n'est exécuté ici.

```js
import { LoadBytes } from "gulp-mu-js2xxl/browser";
const file = new File(['{"name":"User room"}'], "room.json",
    { type: "application/json" });
const result = await LoadBytes(file, { policy: "allow-plaintext" });
console.log(result.authenticated); // false
console.log(JSON.parse(new TextDecoder().decode(result.bytes)).name);
// User room
```

### Langages cibles et intégrations

| Cible | Manière disponible |
| --- | --- |
| C# et C++20 | Sortie directe du code source avec des contrats documentés pour les valeurs scalaires et les temps d'exécution de référence |
| Rust et WebAssembly | Code source Rust ; la cible WASM est ensuite compilée dans un module `.wasm` à l'aide de Rust |
| Java/JVM | Code source Java et runtime associé |
| Swift | Sortie directe du code source avec le runtime Swift ; alternativement une connexion native Rust via le C-ABI |
| Kotlin | Façade JVM sur Java généré ; pas de sortie directe Kotlin |
| Python | Connexion native Rust via ctypes ; pas de sortie directe Python |
| Go | Connexion native Rust via cgo ; pas de sortie directe Go |
| TypeScript | Type de déclarations pour le public API ; pas d'interface d'entrée pour TypeScript |

La syntaxe et la sémantique sont prises en charge à des degrés divers en fonction de la cible. La [Matrice cible](https://github.com/mamekudz/microJS2XXL/blob/main/TARGETS.json) et les [Guides du convertisseur](https://github.com/mamekudz/microJS2XXL/tree/main/docs/compiler) sont pertinents. La sortie directe Swift comprend des classes, des fermetures, des collections et un moteur UTF-16-RegExp limité. Les limites des fonctions étendues du RegExp et de l'acceptation des appareils Apple sont décrites dans l'[Accord Swift-RegExp] (https://github.com/mamekudz/microJS2XXL/blob/main/docs/compiler/swift-regexp-018.de-DE.md).

### Packaging de fichiers et chargeur de navigateur

Le cryptage et la conversion des fichiers sont des API distincts. Les entrées `/package`, `/node` et `/browser` permettent le packaging authentifié et le chargement d'octets arbitraires, tels que les modules et actifs WASM. Les fichiers utilisateur non chiffrés peuvent être autorisés via une règle de chargement explicite. Le cryptage ne fournit pas une protection complète contre la copie du code ou des actifs utilisés dans le navigateur.

Les détails peuvent être trouvés dans le [Emballage API et accord de format de fichier] (https://github.com/mamekudz/microJS2XXL/blob/main/docs/compiler/encrypted-packages.de-DE.md).

###Documentation et développement

- [Manuel en français (PDF)](https://github.com/mamekudz/microJS2XXL/blob/main/docs/microJS2XXL-fr.pdf)
- [Notes de version et détails de la migration](https://github.com/mamekudz/microJS2XXL/blob/main/RELEASE-NOTES.md)
- [Historique complet des versions](https://github.com/mamekudz/microJS2XXL/blob/main/RELEASES.json) · [Versions GitHub](https://github.com/mamekudz/microJS2XXL/releases)
- [Exigences d'initialisation du projet et du compilateur](https://github.com/mamekudz/microJS2XXL/blob/main/dev/PROJECT-INIT.md)

Dans une copie de travail du référentiel, `npm run project:init` installe les dépendances npm et recharge les chaînes d'outils natives Swift/Rust/Go spécifiées pour Ubuntu 24.04 x86_64, sous Windows également via WSL. `npm run project:doctor` vérifie cet état. Des cibles de langage supplémentaires nécessitent des compilateurs supplémentaires. Ces tâches font partie du développement du référentiel et ne constituent pas une condition d'installation pour chaque utilisateur npm.

Le référentiel contient des tâches Gulp pour l'initialisation, des exemples et de la documentation. `npm test` exécute les tests ; `npm run verify:targets` compare les cibles du langage natif une fois les compilateurs requis installés. Les tests de conversion réussis ne remplacent pas l’acceptation complète de l’application ou du jeu.

### Licence

MIT. Copyright © 2026 Meinolf Amekudzi. Voir [LICENCE](https://github.com/mamekudz/microJS2XXL/blob/main/LICENSE). La conversion ou le regroupement de programmes et d’actifs tiers ne modifie pas leurs licences.
