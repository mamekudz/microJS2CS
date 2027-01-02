## Русский

µJS2XXL переводит общую логику приложения в исходный код для десяти целей. На вход подают JavaScript с аннотациями или поддерживаемое подмножество TypeScript. Первые примеры используют C# по умолчанию. В главе 34 показано, как создать и проверить девять вариантов.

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

### Расчёт стоимости доставки для девяти платформ

ShippingCents принимает вес в граммах, сумму заказа в центах и признак экспресс-доставки. При весе до 5 кг включительно стандартная доставка бесплатна от 7500 центов. За срочность добавляется 600 центов. Для заказа на 7500 центов экспресс-доставка стоит 600 центов при весе 5000 г и 1890 при 5001 г. Результат −1 означает, что доставка невозможна.

```js
import { ShippingCents } from
    "./node_modules/gulp-mu-js2xxl/examples/shipping/rates.mjs";
console.log(ShippingCents(5000, 7500, true)); // 600
console.log(ShippingCents(5001, 7500, true)); // 1890
```

Установите пакет и запустите генератор из каталога проекта. Он запишет исходный код в build/shipping. Запустите пример на Python и сравните одиннадцать строк с файлом expected.json в этом каталоге.

```sh
node node_modules/gulp-mu-js2xxl/examples/shipping/generate.mjs
python build/shipping/python/main.py
```

Установив все инструменты, запустите проверку. Скрипт собирает и запускает девять вариантов, включая WebAssembly через Rust. Он сравнивает 99 результатов с JavaScript и контрольными тарифами.

```sh
node node_modules/gulp-mu-js2xxl/examples/shipping/verify.mjs
```

[Исходные файлы и требования](https://github.com/mamekudz/microJS2XXL/tree/main/examples/shipping)

### Входной код TypeScript и прямая генерация

CompileSource проверяет входной код и возвращает фрагменты методов. Сохраните пример в файле .mjs и запустите его через Node.js. Программа выведет функцию на трёх языках. Для сборки приложения добавьте код среды выполнения из PortableRuntimeSources.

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

Для Python, Kotlin и Go функция `CompileTypeScriptProject` связывает именованные импорты и однократно выполняет инициализаторы `const` и `let` в порядке зависимостей. Импорт только типов не запускает код. Функции обратного вызова с одним аргументом принимают и возвращают числа, строки и логические значения. Map также хранит строки, логические значения и ссылки на объекты.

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
| Kotlin | Прямая генерация кода или адаптер JVM для сгенерированного кода Java |
| Python | Прямая генерация кода или подключение ядра Rust через ctypes |
| Go | Прямая генерация кода или подключение ядра Rust через cgo |
| PHP | Функции, замыкания, плотные массивы, Map, Set и классы (`MuScalar.php`) |
| TypeScript | Проверка типов входных функций и объявления типов для открытых API |

Синтаксис и семантика поддерживаются в различной степени в зависимости от цели. [Целевая матрица] (https://github.com/mamekudz/microJS2XXL/blob/main/TARGETS.json) и [Руководства по конвертированию] (https://github.com/mamekudz/microJS2XXL/tree/main/docs/compiler) имеют отношение к делу. Прямой вывод Swift включает классы, замыкания, коллекции и ограниченный движок UTF-16-RegExp. Ограничения расширенных функций RegExp и приемка устройств Apple описаны в [Соглашении Swift-RegExp](https://github.com/mamekudz/microJS2XXL/blob/main/docs/compiler/swift-regexp-018.de-DE.md).

### PHP 8.4 CLI

Сохраните код в `generate.mjs` и выполните `node generate.mjs`. Команда `php example.php` выведет `12`.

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

Корзина складывает 5 и 7 и возвращает 12. В главе 35 описаны среда PHP и вывод изображения в PNG.

#### Вёрстка и обновление кадров

Сохраните пример в view.php рядом с node_modules. Задайте в NODE_BIN и CHROME_BIN абсолютные пути к Node.js и Chromium. Команда php view.php создаст PNG с двумя столбцами. В PHP должна быть разрешена функция proc_open.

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

Chromium поддерживает Flexbox, Grid, многоязычную вёрстку и открытые или закрытые деревья Shadow DOM со слотами. useLiveChromium сохраняет браузер между кадрами. requestAnimationFrame планирует следующий вызов. renderPng ждёт данные изображения, поэтому частота кадров меняется. Для простых прямоугольников достаточно GD.

#### Сеть и файлы

Приложение разрешает сетевой доступ. configure работает локально. connect отправляет запросы синхронно. Для connectAsync нужен cURL с асинхронным DNS. Оба режима ограничивают GET и POST одним источником и не следуют перенаправлениям.

Загружайте CSS, изображения и шрифты WOFF по отдельности через loadResource. Для отправки файла приложение передаёт поток в MuUpload::fromStream и выбирает файл через selectFiles. Одного имени недостаточно для доступа к локальному файлу.

### От JavaScript к сайту на WASM

Сохраните оба примера по порядку в demo.mjs. Нужны Node.js 20 или новее, Rust редакции 2024 и целевая платформа wasm32-unknown-unknown. Используйте только проверенные исходники. Первая часть удваивает 3,5 и выводит 7.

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

#### Готовый код Rust

BuildWasm преобразует методы и классы. Если сборка уже создаёт полный исходный код Rust, передайте его в CompileWasm. InspectWasm проверяет готовые байты. По умолчанию импорт запрещён. Ограничьте экспорт через allowedExports и проверьте сигнатуры вызовами функций.

#### Упаковка и загрузка файлов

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

Запустите node demo.mjs. Каталог demo-release должен быть новым. Откройте его стартовую страницу через localhost или HTTPS. Сервис-воркер передаст модуль, и браузер покажет 7.

Для больших файлов используйте path вместо bytes. В режиме auto упаковщик применяет gzip перед шифрованием, только если размер блока уменьшается. При запросе Range воркер проверяет лишь нужные блоки.

В режиме public-anonymous ключ общедоступен. Для контроля доступа выберите external и проверьте сеанс на сервере до передачи ключа в resolveKey. Разрешайте открытый формат только для отдельно проверенных файлов пользователя.

### Упаковка файлов и загрузчик браузера

Шифрование и преобразование файлов — это отдельные API. Записи `/package`, `/node` и `/browser` позволяют аутентифицированную упаковку и загрузку произвольных байтов, таких как модули и ресурсы WASM. Незашифрованные пользовательские файлы можно разрешить с помощью явного правила загрузчика. Шифрование не обеспечивает полную защиту от копирования кода или ресурсов, используемых в браузере.

Подробности можно найти в [Соглашении об упаковке API и формате файла] (https://github.com/mamekudz/microJS2XXL/blob/main/docs/compiler/encrypted-packages.de-DE.md).

### Из C# в JavaScript, PHP и WASM

Родственный проект [µXXL2JS](https://github.com/mamekudz/microXXL2JS) (gulp-mu-xxl2js) преобразует поддерживаемые функции C# в редактируемый TypeScript и JavaScript с аннотациями для µJS2XXL. Один расчёт можно использовать в браузере и на других языках. Аннотации различают int и uint, хотя в TypeScript оба имеют тип number.

Установите оба пакета в одном проекте. Для C# нужна среда выполнения .NET 8. Сохраните класс в Demo.cs, а скрипт в bridge.mjs.

```sh
npm install --save-dev gulp-mu-xxl2js@0.1.2
```

```csharp
public static class Demo {
    public static double Twice(double value) => value * 2.0;
}
```

В параметре language функция ConvertProject принимает csharp, cs и c#, а также javascript, js, typescript и ts без учёта регистра. Для передачи в памяти укажите в via значение javascript или typescript.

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

Выполните node bridge.mjs, затем php Demo.php с PHP 8.4. Обе команды выводят 7. Только пример импортирует созданный JavaScript. На этом шаге используйте доверенный код. Для цели wasm генерируется код Rust для последующей сборки.

Эти варианты также действуют для via (JS/TS) и соответствующих целей. Указывайте каждую цель только один раз, даже если у неё несколько имён, например cs и C#.

```text
JavaScript  js, mjs, cjs, ecmascript     TypeScript  ts, mts, cts
C#          cs, csharp, c-sharp          C++         cpp, cc, cxx, cplusplus
Rust        rs, rustlang                 WebAssembly wasm
Java        java, .java                  Kotlin      kt, kts
Swift       swiftlang, .swift            PHP         php8, .php
Python      py, py3, python3             Go          golang, .go
```

#### Прямая передача классов

Если результат µXXL2JS уже готов, CompileXXL2JS принимает поддерживаемый класс целиком вместе с конструктором, свойством и методом. Сохраните пример в counter.mjs.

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

Команда node counter.mjs выводит Counter, Counter. Код PHP и Swift находится в classes[0].source соответствующего результата. Поддержка элементов класса зависит от цели.

Объект contract содержит каноническое имя исходного языка, нативные типы и символы. При передаче комментарии типов сверяются с объявлениями. Сохраняйте их при редактировании. По одному лишь number нельзя восстановить утраченный целочисленный тип.

ProjectDiagnostic сообщает code, stage и sourceId. Значение frontend в locationBasis означает позицию от входного анализатора, а declaration указывает на имя исходного объявления. Передайте source для поиска. Если совпадения нет, позиция может отсутствовать.

#### Проверка нескольких файлов перед преобразованием

Сохраните код в check.mjs. В объекте files каждому относительному пути соответствует исходный текст. Импорт ./math.js указывает на math.ts в том же каталоге. Используйте именованный импорт без псевдонимов и уникальные имена классов и функций.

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

Команда node check.mjs выводит php 2 и swift 2. Для каждого языка генерируются функции score и twice. AnalyzeProject проверяет генераторы в памяти без компиляции и запуска целевых программ. При сбое report.targets показывает первую ошибку для каждого проблемного языка. Для ConvertProject все проверки должны пройти успешно.

Для C# µXXL2JS 0.1.2 обрабатывает файлы по отдельности. Для ссылок между файлами C# нужен адаптер projectFrontend с разрешением символов во всём проекте. Список идентификаторов языков доступен в FrontendLanguages из gulp-mu-js2xxl/languages. Значение expression в locationBasis указывает на точно сопоставленное выражение в исходном коде.

DescribeNativeType описывает типы вроде Dictionary<string, int?[]> и перечисления. Поддержка зависит от генератора. PHP (64 бита), Python, Kotlin и Go поддерживают простые выражения возврата int и uint со сложением, вычитанием, Math.imul, побитовыми операциями и сдвигами. Деление в этот профиль не входит.

### Управление загрузками и обновлениями

Эти параметры PackageSite ограничивают число одновременных запросов двумя и позволяют хранить в кеше до 8 МБ зашифрованных данных. При запуске core.wasm загружается заранее, если браузер не сообщает об экономии трафика.

```js
concurrency: 2, retries: 2, persistentBytes: 8 * 1024 * 1024,
preload: ["core.wasm"],
```

PreloadSite передаёт ход загрузки через onProgress. WatchSiteUpdates сообщает о смене версии, чтобы приложение успело сохранить состояние перед перезапуском. Передайте previous с проверенным хешем манифеста для повторного использования неизменённых блоков.

### Ошибки и состояние объектов в Swift

Прямая генерация Swift поддерживает try/catch/finally. Пример считывает число очков из вложенного объекта. Значение 0 сохраняется. Значение 5 подставляется только при отсутствии поля или значении null.

Сохраните код в файле score.mjs в пустом каталоге с установленным пакетом. Node.js создаст файлы Swift. Компилятор Swift соберёт исполняемый файл.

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

Выполните эти команды в терминале. Затем задайте для player значение { score: 0 } или { score: -3 } и повторите все три шага. Результаты — 0 и −1 соответственно.

```sh
node score.mjs
swiftc MuScalar.swift Score.swift main.swift -o score
./score
```

Программа выводит 5. Точка входа mu_ScoreThrowing передаёт неперехваченные ошибки в Swift как MuJSException. Свойство value содержит исходное значение. Вызов mu_Score при неперехваченной ошибке завершает процесс.

В репозитории npm run verify:swift-exceptions сравнивает результаты JavaScript и нативного Swift. Команда npm run verify:swift-xxl2js также проверяет интеграцию C# через TypeScript и JavaScript. Для устройств Apple нужны отдельные испытания.

### Документация и разработка

- [Руководство на русском (PDF)](https://github.com/mamekudz/microJS2XXL/blob/main/docs/microJS2XXL-ru.pdf)
- [Примечания к выпуску и сведения о миграции] (https://github.com/mamekudz/microJS2XXL/blob/main/RELEASE-NOTES.md)
- [Полная история версий](https://github.com/mamekudz/microJS2XXL/blob/main/RELEASES.json) · [Выпуски GitHub](https://github.com/mamekudz/microJS2XXL/releases)
- [Требования к инициализации проекта и компилятору](https://github.com/mamekudz/microJS2XXL/blob/main/dev/PROJECT-INIT.md)

В рабочей копии репозитория `npm run project:init` устанавливает зависимости npm и перезагружает указанные собственные наборы инструментов Swift/Rust/Go для Ubuntu 24.04 x86_64, в Windows также через WSL. `npm run project:doctor` проверяет этот статус. Дополнительные языковые цели требуют дополнительных компиляторов. Эти задачи являются частью разработки репозитория и не являются обязательными для установки для каждого пользователя npm.

Репозиторий содержит задачи Gulp для инициализации, примеры и документацию. `npm test` запускает тесты; `npm run verify:targets` сравнивает целевые объекты на родном языке после установки необходимых компиляторов. Пройденные тесты конвертера не заменяют полную приемку приложения или игры.

### Лицензия

MIT. Copyright © 2026 Мейнольф Амекудзи. См. [ЛИЦЕНЗИЯ](https://github.com/mamekudz/microJS2XXL/blob/main/LICENSE). Преобразование или упаковка сторонних программ и ресурсов не приводит к изменению их лицензий.
