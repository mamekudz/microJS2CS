## Español

µJS2XXL convierte la lógica compartida de una aplicación en código fuente para diez destinos. Admite JavaScript anotado y un subconjunto de TypeScript. Los primeros ejemplos usan C# por defecto. El capítulo 34 explica cómo generar y probar nueve variantes.

### Instalación

El requisito previo es Node.js a partir de la versión 20.

```sh
npm install --save-dev --save-exact gulp-mu-js2xxl@+++VERSION+++
```

El paquete anterior `gulp-mu-js2cs` pasó a llamarse `gulp-mu-js2xxl`. Durante la migración, se deben ajustar las dependencias de los paquetes y las rutas de importación.

### Inicio rápido

```js
import { ConvertMethodSource } from "gulp-mu-js2xxl";

const source = "function(/*#double*/value)/*#double*/ { return value * 2; }";
const csharp = ConvertMethodSource("Scale", source);
console.log(csharp);
```

El destino predeterminado es C#. Se puede elegir otro objetivo compatible mediante el argumento de opción, como `{ target: "cpp" }`. El convertidor proporciona código fuente; el proyecto de usuario proporciona la aplicación circundante, el tiempo de ejecución requerido y el compilador.

### Gastos de envío para nueve destinos

ShippingCents recibe el peso en gramos, el subtotal en céntimos y un indicador de envío urgente. Hasta 5 kg, el envío estándar es gratuito a partir de 7500 céntimos. La entrega urgente añade 600 céntimos. Para un pedido de 7500 céntimos, el envío urgente cuesta 600 céntimos con 5000 g y 1890 con 5001 g. El valor −1 indica que no se puede enviar el pedido.

```js
import { ShippingCents } from
    "./node_modules/gulp-mu-js2xxl/examples/shipping/rates.mjs";
console.log(ShippingCents(5000, 7500, true)); // 600
console.log(ShippingCents(5001, 7500, true)); // 1890
```

Tras instalar el paquete, ejecuta el generador desde el directorio del proyecto. Guarda los archivos en build/shipping. Ejecuta la versión de Python y compara las once líneas con expected.json en ese directorio.

```sh
node node_modules/gulp-mu-js2xxl/examples/shipping/generate.mjs
python build/shipping/python/main.py
```

Con todas las herramientas instaladas, ejecuta el verificador. Compila y ejecuta las nueve variantes, incluida WebAssembly mediante Rust. Compara 99 resultados con JavaScript y con los precios previstos.

```sh
node node_modules/gulp-mu-js2xxl/examples/shipping/verify.mjs
```

[Archivos fuente y requisitos](https://github.com/mamekudz/microJS2XXL/tree/main/examples/shipping)

### Entrada TypeScript y generación directa

CompileSource comprueba la entrada y devuelve fragmentos de métodos. Guarda el ejemplo en un archivo .mjs y ejecútalo con Node.js. El programa imprime la función en tres lenguajes. La aplicación incorpora el entorno de ejecución de PortableRuntimeSources y compila el código.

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

Para Python, Kotlin y Go, `CompileTypeScriptProject` enlaza importaciones con nombre y ejecuta los inicializadores de `const` y `let` una sola vez en orden de dependencia. Las importaciones solo de tipos no provocan la ejecución. Los callbacks unarios aceptan y devuelven números, cadenas y booleanos. Map también admite cadenas, booleanos y referencias a objetos como valores.

### Más ejemplos prácticos

#### Compile y ejecute WebAssembly

Guarde como generate-wasm.mjs y ejecútelo con Node.js. Este ejemplo escalar requiere un compilador Rust con el objetivo wasm32-unknown-unknown.

```js
import { ConvertMethodSource } from "gulp-mu-js2xxl";
import { writeFile } from "node:fs/promises";
const source = "function(/*#double*/value)/*#double*/" +
    "{ return value * 2; }";
await writeFile("module.rs",
    ConvertMethodSource("Scale", source, { target: "wasm" }));
```

Compile el archivo Rust generado:

```sh
rustc --edition=2024 --target wasm32-unknown-unknown --crate-type cdylib module.rs -O -o module.wasm
```

Luego ejecute este módulo Node.js en el mismo directorio. El resultado es 6.

```js
import { readFile } from "node:fs/promises";
const { instance } = await WebAssembly.instantiate(
    await readFile("module.wasm"), {});
console.log(instance.exports.mu_Scale(3)); // 6
```

#### Cifrar bytes y recuperarlos sin cambios

Este pase local muestra el embalaje desconectado API. La clave existe sólo para este proceso. El almacenamiento de claves y el intercambio autorizado en línea son tareas separadas; un secreto compartido no pertenece permanentemente a un cliente público.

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

#### Cargar niveles de usuario no cifrados

En una aplicación de navegador, reemplace el archivo de ejemplo con el archivo seleccionado por el usuario. Se permite expresamente el texto sin formato; También se debe comprobar el esquema de niveles del juego. Aquí no se ejecuta ningún código de juego.

```js
import { LoadBytes } from "gulp-mu-js2xxl/browser";
const file = new File(['{"name":"User room"}'], "room.json",
    { type: "application/json" });
const result = await LoadBytes(file, { policy: "allow-plaintext" });
console.log(result.authenticated); // false
console.log(JSON.parse(new TextDecoder().decode(result.bytes)).name);
// User room
```

### Lenguajes de destino e integraciones

| Destino | Integración disponible |
| --- | --- |
| C# y C++20 | Salida directa de código fuente con contratos documentados para valores escalares y tiempos de ejecución de referencia |
| Rust y WebAssembly | Código fuente Rust; Luego, el objetivo WASM se compila en un módulo `.wasm` usando Rust |
| Java/JVM | Código fuente Java y tiempo de ejecución que lo acompaña |
| Swift | Salida de código fuente directa con tiempo de ejecución Swift; alternativamente, una conexión Rust nativa a través de C-ABI |
| Kotlin | Generación directa de código o adaptador JVM para el código Java generado |
| Python | Generación directa de código o enlace nativo con Rust mediante ctypes |
| Go | Generación directa de código o enlace nativo con Rust mediante cgo |
| PHP | Funciones, cierres, arrays densos, Map, Set y clases (`MuScalar.php`) |
| TypeScript | Entrada con comprobación de tipos para las funciones admitidas y declaraciones de tipos para las API públicas |

La sintaxis y la semántica se admiten en distintos grados según el objetivo. La [Matriz de destino](https://github.com/mamekudz/microJS2XXL/blob/main/TARGETS.json) y las [Guías de convertidor](https://github.com/mamekudz/microJS2XXL/tree/main/docs/compiler) son relevantes. La salida directa Swift incluye clases, cierres, colecciones y un motor UTF-16-RegExp limitado. Los límites de las funciones ampliadas del RegExp y la aceptación de dispositivos Apple se describen en el [Acuerdo Swift-RegExp](https://github.com/mamekudz/microJS2XXL/blob/main/docs/compiler/swift-regexp-018.de-DE.md).

### PHP 8.4 CLI

Guarda el archivo como `generate.mjs` y ejecuta `node generate.mjs`. El comando `php example.php` muestra `12`.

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

La cesta suma 5 y 7 y devuelve 12. El capítulo 35 explica el entorno de ejecución de PHP y cómo generar una vista en PNG.

#### Diseño y actualización de imágenes

Guarda el ejemplo como view.php junto a node_modules. Asigna a NODE_BIN y CHROME_BIN las rutas absolutas de Node.js y Chromium. Ejecuta php view.php para crear un PNG de dos columnas. PHP debe permitir proc_open.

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

Chromium se encarga de Flexbox, Grid, texto multilingüe y árboles Shadow DOM abiertos o cerrados con slots. useLiveChromium mantiene el navegador abierto entre imágenes. requestAnimationFrame programa la siguiente llamada. renderPng espera los datos de imagen y la frecuencia puede variar. Para dibujar rectángulos sencillos basta con GD.

#### Red y archivos

La aplicación autoriza el acceso a la red. configure funciona en local. connect envía de forma síncrona. connectAsync requiere cURL con DNS asíncrono. Ambos limitan GET y POST a un origen y no siguen redirecciones.

Carga por separado los archivos CSS, las imágenes y las fuentes WOFF con loadResource. Para subir archivos, la aplicación entrega un flujo a MuUpload::fromStream y selecciona el archivo con selectFiles. Un nombre por sí solo no abre un archivo local.

### De JavaScript a una web con WASM

Guarda los dos ejemplos en orden en demo.mjs. Usa Node.js 20 o posterior, Rust con la edición 2024 y el destino wasm32-unknown-unknown. Compila solo fuentes fiables. La primera parte duplica 3,5 e imprime 7.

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

#### Uso de código Rust existente

BuildWasm convierte métodos y clases. Si ya generas código Rust completo, pásalo a CompileWasm. InspectWasm comprueba los bytes existentes. Por defecto no se permiten importaciones. Limita las exportaciones con allowedExports y prueba las firmas llamando a las funciones.

#### Empaquetado y carga de archivos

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

Ejecuta node demo.mjs. El directorio demo-release no debe existir aún. Sírvelo mediante localhost o HTTPS y abre la página inicial. El service worker entrega el módulo y el navegador muestra 7.

Para archivos grandes usa path en lugar de bytes. Con auto, el empaquetador aplica gzip antes de cifrar solo si reduce el tamaño del bloque. En una solicitud Range, el worker verifica solo los bloques necesarios.

Con public-anonymous la clave es pública. Para controlar el acceso, usa external y valida la sesión en el servidor antes de que resolveKey reciba la clave. Admite datos sin cifrar solo en archivos de usuario validados por separado.

### Empaquetado de archivos y cargador de navegador

El cifrado y la conversión de archivos son API independientes. Las entradas `/package`, `/node` y `/browser` permiten el empaquetado autenticado y la carga de bytes arbitrarios, como módulos y activos WASM. Se pueden permitir archivos de usuario no cifrados mediante una regla de carga explícita. El cifrado no proporciona una protección de copia completa para el código o los activos utilizados en el navegador.

Los detalles se pueden encontrar en el [Acuerdo de empaquetado API y formato de archivo](https://github.com/mamekudz/microJS2XXL/blob/main/docs/compiler/encrypted-packages.de-DE.md).

### De C# a JavaScript, PHP y WASM

El proyecto hermano [µXXL2JS](https://github.com/mamekudz/microXXL2JS) (gulp-mu-xxl2js) convierte funciones C# compatibles en TypeScript editable y JavaScript anotado para µJS2XXL. Así puedes reutilizar un cálculo en el navegador y en otros lenguajes. Las anotaciones distinguen int de uint, aunque ambos se representen como number en TypeScript.

Instala ambos paquetes en el mismo proyecto. Para C#, µXXL2JS requiere el entorno de ejecución de .NET 8. Guarda la clase como Demo.cs y el script como bridge.mjs.

```sh
npm install --save-dev gulp-mu-xxl2js@0.1.2
```

```csharp
public static class Demo {
    public static double Twice(double value) => value * 2.0;
}
```

ConvertProject admite csharp, cs y c# en language, además de javascript, js, typescript y ts. No distingue mayúsculas de minúsculas. Usa javascript o typescript en via para la transferencia en memoria.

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

Ejecuta node bridge.mjs y después php Demo.php con PHP 8.4. Ambos imprimen 7. Solo el ejemplo importa el JavaScript generado. Usa código de confianza para este paso. El destino wasm produce código Rust para compilarlo después.

Las variantes siguientes también se admiten en via (JS/TS) y en los destinos correspondientes. Elige cada destino una sola vez, incluso si tiene varios nombres como cs y C#.

```text
JavaScript  js, mjs, cjs, ecmascript     TypeScript  ts, mts, cts
C#          cs, csharp, c-sharp          C++         cpp, cc, cxx, cplusplus
Rust        rs, rustlang                 WebAssembly wasm
Java        java, .java                  Kotlin      kt, kts
Swift       swiftlang, .swift            PHP         php8, .php
Python      py, py3, python3             Go          golang, .go
```

#### Transferencia directa de clases

Si ya tienes el resultado de µXXL2JS, CompileXXL2JS acepta la clase compatible completa con su constructor, propiedad y método. Guarda este ejemplo como counter.mjs.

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

node counter.mjs imprime Counter, Counter. Cada destino expone el código PHP o Swift en classes[0].source. Las funciones de clase admitidas dependen del destino.

contract contiene el nombre canónico del lenguaje de entrada, los tipos nativos y los símbolos. La transferencia coteja los comentarios de tipo con las declaraciones. Consérvalos al editar. El tipo number por sí solo no permite recuperar un tipo entero perdido.

ProjectDiagnostic indica code, stage y sourceId. Si locationBasis vale frontend, la posición procede del analizador de entrada. Si vale declaration, apunta al nombre de la declaración original. Pasa source para esta búsqueda. Si no hay coincidencia, puede faltar la posición.

#### Comprobar varios archivos antes de la conversión

Guarda el código como check.mjs. En files, cada ruta relativa se asocia a su código fuente. La importación de ./math.js se resuelve en math.ts del mismo directorio. Usa importaciones con nombre sin alias y nombres únicos para clases y funciones.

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

Ejecuta node check.mjs. Aparecen php 2 y swift 2. Cada destino recibe score y twice. AnalyzeProject comprueba los generadores en memoria sin compilar ni ejecutar los programas de destino. Si hay errores, report.targets muestra el primer diagnóstico de cada destino afectado. ConvertProject exige que todos superen la comprobación.

Para C#, µXXL2JS 0.1.2 procesa cada archivo por separado. Las referencias entre archivos C# requieren un adaptador projectFrontend que resuelva los símbolos de todo el proyecto. FrontendLanguages de gulp-mu-js2xxl/languages enumera los identificadores de lenguaje. El valor expression de locationBasis señala una expresión localizada con precisión en el original.

DescribeNativeType describe tipos como Dictionary<string, int?[]> y enumeraciones. La compatibilidad depende del generador. PHP (64 bits), Python, Kotlin y Go admiten expresiones simples de retorno int y uint con suma, resta, Math.imul, operaciones de bits y desplazamientos. Este perfil excluye la división.

### Control de descargas y actualizaciones

Estas opciones de PackageSite limitan las solicitudes paralelas a dos y almacenan hasta 8 MB de datos cifrados en caché. Se precarga core.wasm salvo que el navegador indique ahorro de datos.

```js
concurrency: 2, retries: 2, persistentBytes: 8 * 1024 * 1024,
preload: ["core.wasm"],
```

PreloadSite informa del progreso mediante onProgress. WatchSiteUpdates avisa del cambio de versión para que la aplicación pueda guardar el estado antes de reiniciarse. Usa previous con el resumen verificado del manifiesto para reutilizar bloques sin cambios.

### Errores y estado de los objetos en Swift

La salida directa en Swift admite try/catch/finally. El ejemplo lee una puntuación de un objeto anidado. El valor 0 se conserva. Solo se usa 5 si falta la puntuación o es null.

Guarde el código como score.mjs en un directorio vacío con el paquete instalado. Node.js escribe los archivos Swift. El compilador de Swift genera el ejecutable.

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

Ejecute estos comandos en la terminal. Después asigne a player el valor { score: 0 } o { score: -3 } y repita los tres pasos. Los resultados son 0 y −1, respectivamente.

```sh
node score.mjs
swiftc MuScalar.swift Score.swift main.swift -o score
./score
```

El programa imprime 5. mu_ScoreThrowing transmite los errores sin capturar a Swift como MuJSException. Su propiedad value contiene el valor lanzado. En mu_Score, un error sin capturar termina el proceso.

En el repositorio, npm run verify:swift-exceptions compara JavaScript con Swift nativo. El comando npm run verify:swift-xxl2js comprueba además la integración de C# mediante TypeScript y JavaScript. Los dispositivos Apple requieren pruebas propias.

### Documentación y desarrollo

- [Manual en español (PDF)](https://github.com/mamekudz/microJS2XXL/blob/main/docs/microJS2XXL-es.pdf)
- [Notas de la versión y detalles de la migración](https://github.com/mamekudz/microJS2XXL/blob/main/RELEASE-NOTES.md)
- [Historial de versiones completo](https://github.com/mamekudz/microJS2XXL/blob/main/RELEASES.json) · [Versiones GitHub](https://github.com/mamekudz/microJS2XXL/releases)
- [Inicialización del proyecto y requisitos del compilador](https://github.com/mamekudz/microJS2XXL/blob/main/dev/PROJECT-INIT.md)

En una copia de trabajo del repositorio, `npm run project:init` instala las dependencias de npm y recarga las cadenas de herramientas nativas especificadas Swift/Rust/Go para Ubuntu 24.04 x86_64, en Windows también a través de WSL. `npm run project:doctor` comprueba este estado. Los destinos de lenguaje adicionales requieren compiladores adicionales. Estas tareas son parte del desarrollo del repositorio y no son un requisito de instalación para todos los usuarios de npm.

El repositorio contiene tareas Gulp para inicialización, ejemplos y documentación. `npm test` ejecuta las pruebas; `npm run verify:targets` compara los destinos nativos una vez que se instalan los compiladores necesarios. Las pruebas de conversión aprobadas no reemplazan la aceptación completa de la aplicación o del juego.

### Licencia

MIT. Copyright © 2026 Meinolf Amekudzi. Consulte [LICENCIA](https://github.com/mamekudz/microJS2XXL/blob/main/LICENSE). La conversión o empaquetado de programas y activos de terceros no cambia sus licencias.
