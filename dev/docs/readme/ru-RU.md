## Русский

µJS2XXL транслирует аннотированные методы и классы JavaScript в исходный код для других языков. Он подходит для общей логики приложений с явными спецификациями типов и документированными языковыми границами. Полноценное браузерное приложение не переносится автоматически; Замена для DOM, графического, аудио или сетевого API не входит в комплект.

### Установка

Необходимым условием является Node.js версии 20.

```sh
npm install --save-dev --save-exact gulp-mu-js2xxl@+++VERSION+++
```

Бывший пакет `gulp-mu-js2cs` был переименован в `gulp-mu-js2xxl`. Во время миграции необходимо настроить зависимости пакетов и пути импорта.

### Быстрый старт

```js
import { ConvertMethodSource } from "gulp-mu-js2xxl";

const source = "function(/*#double*/value)/*#double*/ { return value * 2; }";
const csharp = ConvertMethodSource("Scale", source);
console.log(csharp);
```

Назначением по умолчанию является C#. Другой поддерживаемый целевой объект можно выбрать с помощью аргумента опции, например `{ target: "cpp" }`. Конвертер предоставляет исходный код; пользовательский проект предоставляет окружающее приложение, необходимую сопутствующую среду выполнения и компилятор.

### Больше практических примеров

#### Скомпилируйте и запустите WebAssembly

Сохраните как generate-wasm.mjs и запустите с Node.js. Для этого скалярного примера требуется компилятор Rust с целевым адресом wasm32-unknown-unknown.

```js
import { ConvertMethodSource } from "gulp-mu-js2xxl";
import { writeFile } from "node:fs/promises";
const source = "function(/*#double*/value)/*#double*/" +
    "{ return value * 2; }";
await writeFile("module.rs",
    ConvertMethodSource("Scale", source, { target: "wasm" }));
```

Скомпилируйте сгенерированный файл Rust:

```sh
rustc --edition=2024 --target wasm32-unknown-unknown --crate-type cdylib module.rs -O -o module.wasm
```

Затем запустите этот модуль Node.js в том же каталоге. Результат — 6.

```js
import { readFile } from "node:fs/promises";
const { instance } = await WebAssembly.instantiate(
    await readFile("module.wasm"), {});
console.log(instance.exports.mu_Scale(3)); // 6
```

#### Шифрование байтов и восстановление их без изменений

На этом локальном пропуске показана отключенная упаковка API. Ключ существует только для этого процесса. Хранение ключей и авторизованный обмен ими в Интернете — это отдельные задачи; общий секрет не принадлежит постоянно общедоступному клиенту.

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

#### Загрузка незашифрованных уровней пользователя

В приложении браузера замените файл примера файлом, выбранным пользователем. Простой текст явно разрешен; Также необходимо проверить схему уровней игры. Никакой игровой код здесь не выполняется.

```js
import { LoadBytes } from "gulp-mu-js2xxl/browser";
const file = new File(['{"name":"User room"}'], "room.json",
    { type: "application/json" });
const result = await LoadBytes(file, { policy: "allow-plaintext" });
console.log(result.authenticated); // false
console.log(JSON.parse(new TextDecoder().decode(result.bytes)).name);
// User room
```

### Целевые языки и интеграции

| Цель | Доступный способ |
| --- | --- |
| C# и C++20 | Прямой вывод исходного кода с документированными контрактами для скалярных значений и эталонных сред выполнения |
| Rust и WebAssembly | Исходный код Rust; цель WASM затем компилируется в модуль `.wasm` с использованием Rust |
| Java/JVM | Исходный код Java и сопутствующая среда выполнения |
| Swift | Прямой вывод исходного кода с помощью среды выполнения Swift; альтернативно родное соединение Rust через C-ABI |
| Kotlin | Фасад JVM поверх сгенерированного Java; нет прямого выхода Kotlin |
| Python | Родное подключение Rust через ctypes; нет прямого выхода Python |
| Go | Родное подключение Rust через cgo; нет прямого выхода Go |
| TypeScript | Объявления типов для общедоступных API; нет входного интерфейса для TypeScript |

Синтаксис и семантика поддерживаются в различной степени в зависимости от цели. [Целевая матрица] (https://github.com/mamekudz/microJS2XXL/blob/main/TARGETS.json) и [Руководства по конвертированию] (https://github.com/mamekudz/microJS2XXL/tree/main/docs/compiler) имеют отношение к делу. Прямой вывод Swift включает классы, замыкания, коллекции и ограниченный движок UTF-16-RegExp. Ограничения расширенных функций RegExp и приемка устройств Apple описаны в [Соглашении Swift-RegExp](https://github.com/mamekudz/microJS2XXL/blob/main/docs/compiler/swift-regexp-018.de-DE.md).

### Упаковка файлов и загрузчик браузера

Шифрование и преобразование файлов — это отдельные API. Записи `/package`, `/node` и `/browser` позволяют аутентифицированную упаковку и загрузку произвольных байтов, таких как модули и ресурсы WASM. Незашифрованные пользовательские файлы можно разрешить с помощью явного правила загрузчика. Шифрование не обеспечивает полную защиту от копирования кода или ресурсов, используемых в браузере.

Подробности можно найти в [Соглашении об упаковке API и формате файла] (https://github.com/mamekudz/microJS2XXL/blob/main/docs/compiler/encrypted-packages.de-DE.md).

### Документация и разработка

- [Руководство на русском (PDF)](https://github.com/mamekudz/microJS2XXL/blob/main/docs/microJS2XXL-ru.pdf)
- [Примечания к выпуску и сведения о миграции] (https://github.com/mamekudz/microJS2XXL/blob/main/RELEASE-NOTES.md)
- [Полная история версий](https://github.com/mamekudz/microJS2XXL/blob/main/RELEASES.json) · [Выпуски GitHub](https://github.com/mamekudz/microJS2XXL/releases)
- [Требования к инициализации проекта и компилятору](https://github.com/mamekudz/microJS2XXL/blob/main/dev/PROJECT-INIT.md)

В рабочей копии репозитория `npm run project:init` устанавливает зависимости npm и перезагружает указанные собственные наборы инструментов Swift/Rust/Go для Ubuntu 24.04 x86_64, в Windows также через WSL. `npm run project:doctor` проверяет этот статус. Дополнительные языковые цели требуют дополнительных компиляторов. Эти задачи являются частью разработки репозитория и не являются обязательными для установки для каждого пользователя npm.

Репозиторий содержит задачи Gulp для инициализации, примеры и документацию. `npm test` запускает тесты; `npm run verify:targets` сравнивает целевые объекты на родном языке после установки необходимых компиляторов. Пройденные тесты конвертера не заменяют полную приемку приложения или игры.

### Лицензия

MIT. Copyright © 2026 Мейнольф Амекудзи. См. [ЛИЦЕНЗИЯ](https://github.com/mamekudz/microJS2XXL/blob/main/LICENSE). Преобразование или упаковка сторонних программ и ресурсов не приводит к изменению их лицензий.
