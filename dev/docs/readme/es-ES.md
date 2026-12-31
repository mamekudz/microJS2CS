## Español

µJS2XXL traduce los métodos y clases anotados de JavaScript al código fuente para otros lenguajes de programación. Es adecuado para lógica de aplicación compartida con especificaciones de tipo explícitas y límites de lenguaje documentados. Una aplicación de navegador completa no se traslada automáticamente; no se incluye el reemplazo para DOM, gráficos, audio o API de red.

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
| Kotlin | Fachada JVM sobre Java generado; sin salida directa Kotlin |
| Python | Conexión nativa Rust a través de ctypes; sin salida directa Python |
| Go | Conexión nativa Rust a través de cgo; sin salida directa Go |
| TypeScript | Declaraciones de tipo para los API públicos; sin interfaz de entrada para TypeScript |

La sintaxis y la semántica se admiten en distintos grados según el objetivo. La [Matriz de destino](https://github.com/mamekudz/microJS2XXL/blob/main/TARGETS.json) y las [Guías de convertidor](https://github.com/mamekudz/microJS2XXL/tree/main/docs/compiler) son relevantes. La salida directa Swift incluye clases, cierres, colecciones y un motor UTF-16-RegExp limitado. Los límites de las funciones ampliadas del RegExp y la aceptación de dispositivos Apple se describen en el [Acuerdo Swift-RegExp](https://github.com/mamekudz/microJS2XXL/blob/main/docs/compiler/swift-regexp-018.de-DE.md).

### Empaquetado de archivos y cargador de navegador

El cifrado y la conversión de archivos son API independientes. Las entradas `/package`, `/node` y `/browser` permiten el empaquetado autenticado y la carga de bytes arbitrarios, como módulos y activos WASM. Se pueden permitir archivos de usuario no cifrados mediante una regla de carga explícita. El cifrado no proporciona una protección de copia completa para el código o los activos utilizados en el navegador.

Los detalles se pueden encontrar en el [Acuerdo de empaquetado API y formato de archivo](https://github.com/mamekudz/microJS2XXL/blob/main/docs/compiler/encrypted-packages.de-DE.md).

### Documentación y desarrollo

- [Manual en español (PDF)](https://github.com/mamekudz/microJS2XXL/blob/main/docs/microJS2XXL-es.pdf)
- [Notas de la versión y detalles de la migración](https://github.com/mamekudz/microJS2XXL/blob/main/RELEASE-NOTES.md)
- [Historial de versiones completo](https://github.com/mamekudz/microJS2XXL/blob/main/RELEASES.json) · [Versiones GitHub](https://github.com/mamekudz/microJS2XXL/releases)
- [Inicialización del proyecto y requisitos del compilador](https://github.com/mamekudz/microJS2XXL/blob/main/dev/PROJECT-INIT.md)

En una copia de trabajo del repositorio, `npm run project:init` instala las dependencias de npm y recarga las cadenas de herramientas nativas especificadas Swift/Rust/Go para Ubuntu 24.04 x86_64, en Windows también a través de WSL. `npm run project:doctor` comprueba este estado. Los destinos de lenguaje adicionales requieren compiladores adicionales. Estas tareas son parte del desarrollo del repositorio y no son un requisito de instalación para todos los usuarios de npm.

El repositorio contiene tareas Gulp para inicialización, ejemplos y documentación. `npm test` ejecuta las pruebas; `npm run verify:targets` compara los destinos nativos una vez que se instalan los compiladores necesarios. Las pruebas de conversión aprobadas no reemplazan la aceptación completa de la aplicación o del juego.

### Licencia

MIT. Copyright © 2026 Meinolf Amekudzi. Consulte [LICENCIA](https://github.com/mamekudz/microJS2XXL/blob/main/LICENSE). La conversión o empaquetado de programas y activos de terceros no cambia sus licencias.
