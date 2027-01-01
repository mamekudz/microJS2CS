## Français

µJS2XXL traduit la logique partagée d’une application en code source pour neuf cibles. Il accepte du JavaScript annoté et un sous-ensemble de TypeScript. Les premiers exemples utilisent C# par défaut. Le chapitre 34 montre comment générer et tester les neuf variantes. Cet exemple utilise des valeurs scalaires. Consultez TARGETS.json avant de porter des classes ou des collections. L’application fournit les API du navigateur, les graphismes, le son et le réseau.

### Installation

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

### Frais de port pour neuf cibles

ShippingCents reçoit le poids en grammes, le sous-total en centimes et un indicateur de livraison express. Jusqu’à 5 kg, le port standard est gratuit dès 7500 centimes. Le supplément express est de 600 centimes. Pour une commande de 7500 centimes, la livraison express coûte 600 centimes à 5000 g et 1890 à 5001 g. La valeur −1 indique que l’envoi est impossible.

```js
import { ShippingCents } from
    "./node_modules/gulp-mu-js2xxl/examples/shipping/rates.mjs";
console.log(ShippingCents(5000, 7500, true)); // 600
console.log(ShippingCents(5001, 7500, true)); // 1890
```

Après installation du paquet, lancez le générateur depuis le répertoire du projet. Il écrit les sources dans build/shipping. Exécutez la version Python et comparez les onze lignes avec expected.json dans ce répertoire.

```sh
node node_modules/gulp-mu-js2xxl/examples/shipping/generate.mjs
python build/shipping/python/main.py
```

Une fois tous les outils installés, lancez le script de vérification. Il compile et exécute les neuf variantes, dont WebAssembly via Rust. Il compare 99 résultats à ceux de JavaScript et aux tarifs attendus.

```sh
node node_modules/gulp-mu-js2xxl/examples/shipping/verify.mjs
```

[Sources et prérequis](https://github.com/mamekudz/microJS2XXL/tree/main/examples/shipping)

### Entrée TypeScript et génération directe

CompileSource vérifie l’entrée et renvoie des fragments de méthodes. Enregistrez l’exemple dans un fichier .mjs et lancez-le avec Node.js. Le programme affiche la fonction dans trois langages. L’application ajoute le support d’exécution fourni par PortableRuntimeSources et compile le code.

```js
import { CompileSource } from "gulp-mu-js2xxl/compiler";
const source = "export function Fee(x: number): number { return x + 600; }";
const result = CompileSource(source, {
    language: "typescript",
    targets: ["python", "kotlin", "go"]
});
for (const output of result.outputs) {
    console.log(output.target, output.methods[0].source);
}
```

Pour Python, Kotlin et Go, CompileTypeScriptProject relie les imports nommés de modules ne contenant que des déclarations. Les fonctions de modules différents peuvent s’appeler mutuellement. L’initialisation au niveau du module est exclue. Les vues en lecture seule des tableaux, Map et Set conservent les références. Les valeurs de Map doivent être numériques.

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
| Kotlin | Génération directe du code source ou adaptateur JVM pour le code Java généré |
| Python | Génération directe du code source ou liaison native avec Rust via ctypes |
| Go | Génération directe du code source ou liaison native avec Rust via cgo |
| TypeScript | Entrée avec contrôle des types pour les fonctions prises en charge et déclarations de types pour les API publiques |

La syntaxe et la sémantique sont prises en charge à des degrés divers en fonction de la cible. La [Matrice cible](https://github.com/mamekudz/microJS2XXL/blob/main/TARGETS.json) et les [Guides du convertisseur](https://github.com/mamekudz/microJS2XXL/tree/main/docs/compiler) sont pertinents. La sortie directe Swift comprend des classes, des fermetures, des collections et un moteur UTF-16-RegExp limité. Les limites des fonctions étendues du RegExp et de l'acceptation des appareils Apple sont décrites dans l'[Accord Swift-RegExp] (https://github.com/mamekudz/microJS2XXL/blob/main/docs/compiler/swift-regexp-018.de-DE.md).

### Packaging de fichiers et chargeur de navigateur

Le cryptage et la conversion des fichiers sont des API distincts. Les entrées `/package`, `/node` et `/browser` permettent le packaging authentifié et le chargement d'octets arbitraires, tels que les modules et actifs WASM. Les fichiers utilisateur non chiffrés peuvent être autorisés via une règle de chargement explicite. Le cryptage ne fournit pas une protection complète contre la copie du code ou des actifs utilisés dans le navigateur.

Les détails peuvent être trouvés dans le [Emballage API et accord de format de fichier] (https://github.com/mamekudz/microJS2XXL/blob/main/docs/compiler/encrypted-packages.de-DE.md).

### Documentation et développement

- [Manuel en français (PDF)](https://github.com/mamekudz/microJS2XXL/blob/main/docs/microJS2XXL-fr.pdf)
- [Notes de version et détails de la migration](https://github.com/mamekudz/microJS2XXL/blob/main/RELEASE-NOTES.md)
- [Historique complet des versions](https://github.com/mamekudz/microJS2XXL/blob/main/RELEASES.json) · [Versions GitHub](https://github.com/mamekudz/microJS2XXL/releases)
- [Exigences d'initialisation du projet et du compilateur](https://github.com/mamekudz/microJS2XXL/blob/main/dev/PROJECT-INIT.md)

Dans une copie de travail du référentiel, `npm run project:init` installe les dépendances npm et recharge les chaînes d'outils natives Swift/Rust/Go spécifiées pour Ubuntu 24.04 x86_64, sous Windows également via WSL. `npm run project:doctor` vérifie cet état. Des cibles de langage supplémentaires nécessitent des compilateurs supplémentaires. Ces tâches font partie du développement du référentiel et ne constituent pas une condition d'installation pour chaque utilisateur npm.

Le référentiel contient des tâches Gulp pour l'initialisation, des exemples et de la documentation. `npm test` exécute les tests ; `npm run verify:targets` compare les cibles du langage natif une fois les compilateurs requis installés. Les tests de conversion réussis ne remplacent pas l’acceptation complète de l’application ou du jeu.

### Licence

MIT. Copyright © 2026 Meinolf Amekudzi. Voir [LICENCE](https://github.com/mamekudz/microJS2XXL/blob/main/LICENSE). La conversion ou le regroupement de programmes et d’actifs tiers ne modifie pas leurs licences.
