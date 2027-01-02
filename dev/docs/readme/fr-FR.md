## Français

µJS2XXL traduit la logique partagée d’une application en code source pour dix cibles. Il accepte du JavaScript annoté et un sous-ensemble de TypeScript. Les premiers exemples utilisent C# par défaut. Le chapitre 34 montre comment générer et tester neuf variantes.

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

Pour Python, Kotlin et Go, `CompileTypeScriptProject` relie les imports nommés et exécute une seule fois les initialisations de `const` et `let` dans l’ordre des dépendances. Les imports de types seuls ne déclenchent aucune exécution. Les fonctions de rappel unaires acceptent et renvoient des nombres, des chaînes et des booléens. Les Map peuvent aussi stocker des chaînes, des booléens et des références à des objets.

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
| PHP | Fonctions, fermetures, tableaux denses, Map, Set et classes (`MuScalar.php`) |
| TypeScript | Entrée avec contrôle des types pour les fonctions prises en charge et déclarations de types pour les API publiques |

La syntaxe et la sémantique sont prises en charge à des degrés divers en fonction de la cible. La [Matrice cible](https://github.com/mamekudz/microJS2XXL/blob/main/TARGETS.json) et les [Guides du convertisseur](https://github.com/mamekudz/microJS2XXL/tree/main/docs/compiler) sont pertinents. La sortie directe Swift comprend des classes, des fermetures, des collections et un moteur UTF-16-RegExp limité. Les limites des fonctions étendues du RegExp et de l'acceptation des appareils Apple sont décrites dans l'[Accord Swift-RegExp] (https://github.com/mamekudz/microJS2XXL/blob/main/docs/compiler/swift-regexp-018.de-DE.md).

### PHP 8.4 CLI

Enregistrez le fichier sous `generate.mjs` et exécutez `node generate.mjs`. La commande `php example.php` affiche `12`.

```js
import { readFileSync, writeFileSync } from "node:fs";
import { CompileTypeScriptProject, PortableRuntimeSources } from "gulp-mu-js2xxl/compiler";

const files = {
    "prices.ts": `export function Minimum(): number { return 0; }
    export default class PriceList {
        constructor(public items: number[]) {}
        get total(): number {
            const prices = new Map<number, number>();
            prices.set(1, 5).set(2, 7);
            let sum = 0;
            for (const id of this.items) sum += prices.get(id) ?? 0;
            return sum;
        }
    }`,
    "source.ts": `import Base, * as catalog from "./prices";
    export async function ReadMinimum(path: string): Promise<number> {
        const prices = await import(path);
        return prices.Minimum();
    }
    export class Basket extends Base {
        #discount = 0;
        constructor(items: number[], rebate: number = 0) {
            super(items);
            this.rebate = rebate;
        }
        #clamp(min: number, value: number): number { return Math.max(min, value); }
        private set rebate(value: number) {
            const limits: [number] = [catalog.Minimum()];
            const clamp = this.#clamp.bind(this, ...limits);
            this.#discount = clamp(value);
        }
        private get rebate(): number { return this.#discount; }
        override get total(): number { return super.total - this.rebate; }
        async delayedTotal(): Promise<number> {
            await new Promise<void>(resolve => setTimeout(resolve, 1));
            return this.total;
        }
        async *[Symbol.asyncIterator]() { yield await this.delayedTotal(); }
    }
    export async function First(basket: Basket): Promise<number> {
        for await (const total of basket) return total;
        return 0;
    }`
};
const [php] = CompileTypeScriptProject("source.ts", files, { targets: ["php"] }).outputs;
const runtime = readFileSync(PortableRuntimeSources.php, "utf8");
const program = [runtime, ...php.methods.map(m => m.source),
    "$basket = new MuClass_Basket(new MuArray([1.0, 2.0]), MuPromise::await(mu_ReadMinimum('./prices')) - 2.0);",
    "echo MuPromise::await(mu_First($basket));"
];
writeFileSync("example.php", program.join("\n"), { flag: "wx" });
```

Le panier additionne 5 et 7 et renvoie 12. Le chapitre 35 présente l’environnement PHP et montre comment obtenir une vue au format PNG.

#### Mise en page et rendu continu

Enregistrez cet exemple dans view.php à côté de node_modules. Définissez NODE_BIN et CHROME_BIN avec les chemins absolus de Node.js et Chromium. Exécutez php view.php pour créer un PNG à deux colonnes. PHP doit autoriser proc_open.

```php
<?php
$dir = __DIR__ . '/node_modules/gulp-mu-js2xxl/src/runtime/php';
require $dir . '/MuScalar.php';
MuEventTarget::useLiveChromium(
    getenv('NODE_BIN'), getenv('CHROME_BIN'), $dir . '/render.mjs'
);
try {
    MuEventTarget::viewport(320, 80);
    $doc = MuEventTarget::document();
    $row = $doc->createElement('section');
    $row->setAttribute('style',
        'display:grid;grid-template-columns:2fr 1fr;' .
        'background:#e8f4ff;padding:20px;font:24px sans-serif');
    foreach (['3 × 4 EUR', '12 EUR'] as $label) {
        $cell = $doc->createElement('span');
        $cell->put('textContent', $label);
        $row->appendChild($cell);
    }
    $doc->get('body')->appendChild($row);
    file_put_contents('total.png', $doc->renderPng());
} finally {
    MuEventTarget::useGd();
}
```

Chromium gère Flexbox, Grid, le texte multilingue et les arbres Shadow DOM ouverts ou fermés avec des slots. useLiveChromium garde le navigateur ouvert entre les images. requestAnimationFrame planifie le prochain rappel. renderPng attend les données de l’image, donc la cadence varie. GD suffit pour de simples rectangles.

#### Réseau et fichiers

L’application autorise l’accès au réseau. configure fonctionne en local. connect est synchrone. connectAsync nécessite cURL avec DNS asynchrone. Les deux modes limitent GET et POST à une origine et ne suivent pas les redirections.

Chargez séparément les feuilles CSS, les images et les polices WOFF avec loadResource. Pour envoyer un fichier, l’hôte passe un flux à MuUpload::fromStream puis choisit le fichier avec selectFiles. Le nom seul ne donne pas accès au fichier local.

### De JavaScript à un site WASM

Enregistre les deux exemples à la suite dans demo.mjs. Utilise Node.js 20 ou plus récent, Rust édition 2024 et la cible wasm32-unknown-unknown. Compile uniquement des sources fiables. La première partie double 3,5 et affiche 7.

```js
import { BuildWasm } from "gulp-mu-js2xxl/wasm";

const source = "function(/*#double*/x)/*#double*/{return 2*x;}";
const { bytes } = await BuildWasm({
  runtime: false, options: { rustCompatibility: false },
  methods: [{ name: "Twice", source }],
  requiredExports: ["mu_Twice"]
});
const { instance } = await WebAssembly.instantiate(bytes);
console.log(instance.exports.mu_Twice(3.5)); // 7
```

#### Utiliser du code Rust existant

BuildWasm convertit les méthodes et les classes. Si tu génères déjà une source Rust complète, transmets-la à CompileWasm. InspectWasm vérifie les octets existants. Les imports sont interdits par défaut. Limite les exports avec allowedExports et teste les signatures en appelant les fonctions.

#### Empaqueter et charger les fichiers

```js
import { PackageSite } from "gulp-mu-js2xxl/site";

const html = `<!doctype html><body><script type="module">
const wasm = await fetch("./core.wasm");
const mod = await WebAssembly.instantiateStreaming(wasm);
document.body.append(String(mod.instance.exports.mu_Twice(3.5)));
</script>`;
await PackageSite({
  project: "demo", version: "1.0.0", outputDir: "demo-release",
  access: "public-anonymous", compression: "auto",
  chunkBytes: 1024 * 1024,
  files: [
    { name: "index.html", bytes: new TextEncoder().encode(html) },
    { name: "core.wasm", bytes }
  ]
});
```

Exécute node demo.mjs. Le dossier demo-release ne doit pas encore exister. Sers son contenu via localhost ou HTTPS et ouvre la page d’accueil. Le service worker fournit le module et le navigateur affiche 7.

Pour les gros fichiers, utilise path au lieu de bytes. Avec auto, le programme applique gzip avant le chiffrement uniquement si la taille du bloc diminue. Pour une requête Range, le worker vérifie uniquement les blocs nécessaires.

Avec public-anonymous, la clé est publique. Pour contrôler l’accès, utilise external et valide la session sur le serveur avant que resolveKey reçoive la clé. Réserve le chargement en clair aux fichiers utilisateur validés séparément.

### Packaging de fichiers et chargeur de navigateur

Le cryptage et la conversion des fichiers sont des API distincts. Les entrées `/package`, `/node` et `/browser` permettent le packaging authentifié et le chargement d'octets arbitraires, tels que les modules et actifs WASM. Les fichiers utilisateur non chiffrés peuvent être autorisés via une règle de chargement explicite. Le cryptage ne fournit pas une protection complète contre la copie du code ou des actifs utilisés dans le navigateur.

Les détails peuvent être trouvés dans le [Emballage API et accord de format de fichier] (https://github.com/mamekudz/microJS2XXL/blob/main/docs/compiler/encrypted-packages.de-DE.md).

### De C# à JavaScript, PHP et WASM

Le projet complémentaire [µXXL2JS](https://github.com/mamekudz/microXXL2JS) (gulp-mu-xxl2js) transforme les fonctions C# prises en charge en TypeScript modifiable et en JavaScript annoté pour µJS2XXL. Un même calcul peut ainsi servir dans le navigateur et dans d’autres langages. Les annotations distinguent int et uint, tous deux représentés par number en TypeScript.

Installe les deux paquets dans le même projet. Pour C#, µXXL2JS nécessite le runtime .NET 8. Enregistre la classe dans Demo.cs et le script dans bridge.mjs.

```sh
npm install --save-dev gulp-mu-xxl2js@0.1.2
```

```csharp
public static class Demo {
    public static double Twice(double value) => value * 2.0;
}
```

Pour language, ConvertProject accepte csharp, cs et c# ainsi que javascript, js, typescript et ts, sans tenir compte de la casse. Choisis javascript ou typescript dans via pour le transfert en mémoire.

```js
import { readFileSync, writeFileSync } from "node:fs";
import { ConvertProject } from "gulp-mu-js2xxl";
import { PortableRuntimeSources } from "gulp-mu-js2xxl/compiler";

const { contract, outputs } = await ConvertProject({
  source: readFileSync("Demo.cs", "utf8"),
  sourceId: "Demo.cs", language: "C#",
  via: "typescript", targets: ["php", "wasm"]
});
writeFileSync("Demo.mjs", contract.javascript);
const runtime = readFileSync(PortableRuntimeSources.php, "utf8");
writeFileSync("Demo.php", [
  runtime, outputs[0].methods[0].source, "echo mu_Twice(3.5);"
].join("\n"));
const { Twice } = await import("./Demo.mjs");
console.log(Twice(3.5));
```

Lance node bridge.mjs puis php Demo.php avec PHP 8.4. Les deux affichent 7. Seul l’exemple importe le JavaScript généré. Utilise du code de confiance pour cette étape. La cible wasm produit du code Rust à compiler ensuite.

Les variantes ci-dessous sont aussi acceptées pour via (JS/TS) et les cibles correspondantes. Ne sélectionne chaque cible qu’une fois, même si elle possède plusieurs noms comme cs et C#.

```text
JavaScript  js, mjs, cjs, ecmascript     TypeScript  ts, mts, cts
C#          cs, csharp, c-sharp          C++         cpp, cc, cxx, cplusplus
Rust        rs, rustlang                 WebAssembly wasm
Java        java, .java                  Kotlin      kt, kts
Swift       swiftlang, .swift            PHP         php8, .php
Python      py, py3, python3             Go          golang, .go
```

#### Transfert direct de classes

Si tu disposes déjà du résultat de µXXL2JS, CompileXXL2JS accepte la classe prise en charge avec son constructeur, sa propriété et sa méthode. Enregistre cet exemple dans counter.mjs.

```js
import { compileSource } from "gulp-mu-xxl2js";
import { CompileXXL2JS } from "gulp-mu-js2xxl/compiler";

const source = `public class Counter {
  public double Value { get; set; }
  public Counter(double value) { Value = value; }
  public double Add(double n) { Value += n; return Value; }
}`;
const input = compileSource(source, {
  language: "cs", targets: ["typescript"]
});
const { outputs } = await CompileXXL2JS(input, {
  source, sourceId: "Counter.cs", targets: ["php", "swift"]
});
console.log(outputs.map(o => o.classes[0].name).join(", "));
```

node counter.mjs affiche Counter, Counter. Chaque cible fournit le code PHP ou Swift dans classes[0].source. Les fonctionnalités de classe prises en charge dépendent de la cible.

contract contient le nom canonique du langage source, les types natifs et les symboles. Le transfert vérifie les commentaires de type par rapport aux déclarations. Conserve-les lors des modifications. Le type number seul ne permet pas de retrouver un type entier perdu.

ProjectDiagnostic indique code, stage et sourceId. Si locationBasis vaut frontend, la position vient de l’analyseur. Si sa valeur est declaration, elle désigne le nom de la déclaration d’origine. Fournis source pour cette recherche. Sans correspondance, la position peut manquer.

#### Vérifier plusieurs fichiers avant la conversion

Enregistrez le code dans check.mjs. Dans files, chaque chemin relatif correspond au texte source. L’import de ./math.js désigne math.ts dans le même répertoire. Utilisez des imports nommés sans alias et des noms uniques pour les classes et les fonctions.

```js
import { AnalyzeProject, ConvertProject } from "gulp-mu-js2xxl";

const files = {
  "main.ts": `import { twice } from "./math.js";
    export function score(n: number): number {
      return twice(n) + 1;
    }`,
  "math.ts": `export function twice(n: number): number {
      return n * 2;
    }`
};
const options = { files, language: "ts", targets: ["php", "swift"] };
const report = await AnalyzeProject(options);
if (report.compatible) {
  const { outputs } = await ConvertProject(options);
  for (const o of outputs) console.log(o.target, o.methods.length);
} else {
  console.log(JSON.stringify(report.targets, null, 2));
}
```

Exécutez node check.mjs. La commande affiche php 2 et swift 2. Chaque cible reçoit score et twice. AnalyzeProject vérifie les générateurs en mémoire sans compiler ni exécuter les programmes cibles. En cas d’échec, report.targets indique le premier diagnostic de chaque cible concernée. ConvertProject exige la réussite de toutes les vérifications.

Pour C#, µXXL2JS 0.1.2 traite les fichiers séparément. Les références entre fichiers C# nécessitent un adaptateur projectFrontend qui résout les symboles du projet entier. FrontendLanguages dans gulp-mu-js2xxl/languages répertorie les identifiants de langage. La valeur expression de locationBasis désigne une expression précisément localisée dans le code source.

DescribeNativeType décrit des types tels que Dictionary<string, int?[]> et les énumérations. La prise en charge dépend du générateur. PHP (64 bits), Python, Kotlin et Go acceptent les expressions de retour simples de type int ou uint avec addition, soustraction, Math.imul, opérations bit à bit et décalages. La division reste hors de ce profil.

### Gérer les téléchargements et les mises à jour

Ces options de PackageSite limitent à deux les requêtes simultanées et mettent en cache jusqu’à 8 Mo de données chiffrées. Le démarrage précharge core.wasm sauf si le navigateur signale le mode économie de données.

```js
concurrency: 2, retries: 2, persistentBytes: 8 * 1024 * 1024,
preload: ["core.wasm"],
```

PreloadSite indique la progression via onProgress. WatchSiteUpdates signale un changement de version pour que l’application puisse sauvegarder son état avant le redémarrage. Utilise previous avec l’empreinte vérifiée du manifeste pour réutiliser les blocs inchangés.

### Erreurs et état des objets en Swift

La sortie Swift directe prend en charge try/catch/finally. Cet exemple lit un score dans un objet imbriqué. Le score 0 est conservé. La valeur par défaut 5 ne s’applique que si le score manque ou vaut null.

Enregistrez le code sous score.mjs dans un répertoire vide où le paquet est installé. Node.js écrit les fichiers Swift. Le compilateur Swift produit l’exécutable.

```js
import { copyFileSync, writeFileSync } from "node:fs";
import {
  ConvertMethodSource, SwiftRuntimeSource
} from "gulp-mu-js2xxl";

const source = `function() /*#int*/ {
  const /*#value*/ state = { player: {} };
  let /*#value*/ score = state.player?.score;
  score ??= 5;
  try {
    if (score < 0) throw new RangeError("score");
    return score;
  } catch ({ name }) {
    return name === "RangeError" ? -1 : -2;
  }
}`;
const swift = ConvertMethodSource("Score", source, {
  target: "swift"
});
copyFileSync(SwiftRuntimeSource, "MuScalar.swift");
writeFileSync("Score.swift", swift);
writeFileSync("main.swift", "print(try mu_ScoreThrowing())");
```

Exécutez ces commandes dans un terminal. Donnez ensuite à player la valeur { score: 0 } ou { score: -3 } et répétez les trois étapes. Vous obtenez respectivement 0 et −1.

```sh
node score.mjs
swiftc MuScalar.swift Score.swift main.swift -o score
./score
```

Le programme affiche 5. mu_ScoreThrowing transmet à Swift les erreurs non interceptées sous forme de MuJSException. La propriété value contient la valeur levée. Avec mu_Score, une erreur non interceptée arrête le processus.

Dans le dépôt, npm run verify:swift-exceptions compare JavaScript et Swift natif. La commande npm run verify:swift-xxl2js teste aussi l’intégration C# via TypeScript et JavaScript. Les appareils Apple nécessitent des tests distincts.

### Documentation et développement

- [Manuel en français (PDF)](https://github.com/mamekudz/microJS2XXL/blob/main/docs/microJS2XXL-fr.pdf)
- [Notes de version et détails de la migration](https://github.com/mamekudz/microJS2XXL/blob/main/RELEASE-NOTES.md)
- [Historique complet des versions](https://github.com/mamekudz/microJS2XXL/blob/main/RELEASES.json) · [Versions GitHub](https://github.com/mamekudz/microJS2XXL/releases)
- [Exigences d'initialisation du projet et du compilateur](https://github.com/mamekudz/microJS2XXL/blob/main/dev/PROJECT-INIT.md)

Dans une copie de travail du référentiel, `npm run project:init` installe les dépendances npm et recharge les chaînes d'outils natives Swift/Rust/Go spécifiées pour Ubuntu 24.04 x86_64, sous Windows également via WSL. `npm run project:doctor` vérifie cet état. Des cibles de langage supplémentaires nécessitent des compilateurs supplémentaires. Ces tâches font partie du développement du référentiel et ne constituent pas une condition d'installation pour chaque utilisateur npm.

Le référentiel contient des tâches Gulp pour l'initialisation, des exemples et de la documentation. `npm test` exécute les tests ; `npm run verify:targets` compare les cibles du langage natif une fois les compilateurs requis installés. Les tests de conversion réussis ne remplacent pas l’acceptation complète de l’application ou du jeu.

### Licence

MIT. Copyright © 2026 Meinolf Amekudzi. Voir [LICENCE](https://github.com/mamekudz/microJS2XXL/blob/main/LICENSE). La conversion ou le regroupement de programmes et d’actifs tiers ne modifie pas leurs licences.
