## 简体中文

µJS2XXL 将共用的应用逻辑转换为十种目标代码。输入可以是带注释的 JavaScript 或支持范围内的 TypeScript。前面的示例默认使用 C#。第 34 章介绍如何生成并验证九种结果。

### 安装

先决条件是版本 20 中的 Node.js。

```sh
npm install --save-dev --save-exact gulp-mu-js2xxl@+++VERSION+++
```

之前的封装 `gulp-mu-js2cs` 已更名为 `gulp-mu-js2xxl`。在迁移过程中，必须调整包依赖关系和导入路径。

### 快速开始

```js
import { ConvertMethodSource } from "gulp-mu-js2xxl";

const source = "function(/*#double*/value)/*#double*/ { return value * 2; }";
const csharp = ConvertMethodSource("Scale", source);
console.log(csharp);
```

默认目的地是 C#。可以通过选项参数选择另一个支持的目标，例如 `{ target: "cpp" }`。转换器提供源代码；用户项目提供周围的应用程序、所需的附带运行时和编译器。

### 在九种目标环境中计算运费

ShippingCents 接收重量（克）、订单小计（美分）和加急标志。重量不超过 5 千克且小计达到 7500 美分时，普通配送免费。加急配送另加 600 美分。订单小计为 7500 美分时，5000 克的加急运费为 600 美分，5001 克则为 1890 美分。返回 −1 表示无法配送。

```js
import { ShippingCents } from
    "./node_modules/gulp-mu-js2xxl/examples/shipping/rates.mjs";
console.log(ShippingCents(5000, 7500, true)); // 600
console.log(ShippingCents(5001, 7500, true)); // 1890
```

安装包后，在项目目录运行生成器。源文件将写入 build/shipping。运行 Python 示例，将输出的 11 行与该目录中的 expected.json 比较。

```sh
node node_modules/gulp-mu-js2xxl/examples/shipping/generate.mjs
python build/shipping/python/main.py
```

安装所有工具后，运行验证脚本。它会构建并运行全部九种版本，包括由 Rust 编译的 WebAssembly，并将 99 个结果与 JavaScript 计算结果和预定运费逐一核对。

```sh
node node_modules/gulp-mu-js2xxl/examples/shipping/verify.mjs
```

[源文件和运行条件](https://github.com/mamekudz/microJS2XXL/tree/main/examples/shipping)

### TypeScript 输入与直接生成代码

CompileSource 检查输入并返回方法代码片段。将示例保存为 .mjs 文件并用 Node.js 运行，即可看到同一函数的三种语言版本。应用程序需要加入 PortableRuntimeSources 提供的运行时并完成构建。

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

对于 Python、Kotlin 和 Go，`CompileTypeScriptProject` 会链接具名导入，并按依赖顺序执行 `const` 和 `let` 的初始化，每项只执行一次。仅导入类型不会触发执行。单参数回调支持以数字、字符串和布尔值作为参数和返回值。Map 还可存储字符串、布尔值和对象引用。

### 更多实际例子

#### 编译并运行WebAssembly

保存为 generate-wasm.mjs 并使用 Node.js 运行。此标量示例需要带有目标 wasm32-unknown-unknown 的 Rust 编译器。

```js
import { ConvertMethodSource } from "gulp-mu-js2xxl";
import { writeFile } from "node:fs/promises";
const source = "function(/*#double*/value)/*#double*/" +
    "{ return value * 2; }";
await writeFile("module.rs",
    ConvertMethodSource("Scale", source, { target: "wasm" }));
```

编译生成的Rust文件：

```sh
rustc --edition=2024 --target wasm32-unknown-unknown --crate-type cdylib module.rs -O -o module.wasm
```

然后在同一目录中运行这个Node.js模块。结果是 6。

```js
import { readFile } from "node:fs/promises";
const { instance } = await WebAssembly.instantiate(
    await readFile("module.wasm"), {});
console.log(instance.exports.mu_Scale(3)); // 6
```

#### 加密字节并按原样恢复它们

此本地通行证显示断开连接的包装 API。密钥仅针对此过程而存在。密钥存储和授权在线共享是独立的任务；共享秘密并不永久属于公共客户端。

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

#### 加载未加密的用户级别

在浏览器应用程序中，将示例文件替换为用户选择的文件。明确允许使用纯文本；还必须检查游戏的关卡方案。这里没有执行任何游戏代码。

```js
import { LoadBytes } from "gulp-mu-js2xxl/browser";
const file = new File(['{"name":"User room"}'], "room.json",
    { type: "application/json" });
const result = await LoadBytes(file, { policy: "allow-plaintext" });
console.log(result.authenticated); // false
console.log(JSON.parse(new TextDecoder().decode(result.bytes)).name);
// User room
```

### 目标语言与集成

|目标|可用方式|
| --- | --- |
| C# 和 C++20 |直接源代码输出，带有标量值和参考运行时的记录合同 |
| Rust 和 WebAssembly | Rust源代码；然后使用 Rust 将 WASM 目标编译为 `.wasm` 模块 |
| Java/JVM | Java 源代码和随附的运行时 |
| Swift | 直接生成源代码 / 或通过原生接口调用 Rust (C ABI) |
| Kotlin | 直接生成源代码 或为生成的 Java 代码提供 JVM 适配器 |
| Python | 直接生成源代码 / 或通过原生接口调用 Rust (ctypes) |
| Go | 直接生成源代码 / 或通过原生接口调用 Rust (cgo) |
| PHP | 函数、闭包、密集数组、Map、Set 和类 (`MuScalar.php`) |
| TypeScript | 对支持的输入函数进行类型检查，并为公共 API 提供类型声明 |

根据目标不同程度地支持语法和语义。 [目标矩阵](https://github.com/mamekudz/microJS2XXL/blob/main/TARGETS.json) 和[转换器指南](https://github.com/mamekudz/microJS2XXL/tree/main/docs/compiler) 相关。直接 Swift 输出包括类、闭包、集合和有限的 UTF-16-RegExp 引擎。扩展的 RegExp 功能和 Apple 设备接受的限制在 [Swift-RegExp 协议](https://github.com/mamekudz/microJS2XXL/blob/main/docs/compiler/swift-regexp-018.de-DE.md) 中描述。

### PHP 8.4 CLI

保存为 `generate.mjs` 并运行 `node generate.mjs`。执行 `php example.php` 会输出 `12`。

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

购物篮将 5 和 7 相加得到 12。第 35 章介绍 PHP 运行时及将视图渲染为 PNG 的方法。

#### 布局与连续渲染

将示例保存为与 node_modules 同级的 view.php。将 NODE_BIN 和 CHROME_BIN 分别设为 Node.js 和 Chromium 的绝对路径。运行 php view.php 可生成两列布局的 PNG。PHP 必须允许调用 proc_open。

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

Chromium 负责 Flexbox、Grid、多语言排版以及带插槽的开放和封闭 Shadow DOM。useLiveChromium 在帧之间保持浏览器运行。requestAnimationFrame 安排下一次回调。renderPng 需要等待图像数据，帧率会随之变化。简单矩形可用 GD 绘制。

#### 网络与文件

应用程序负责授权网络访问。configure 仅在本地工作。connect 同步发送请求。connectAsync 需要支持异步 DNS 的 cURL。两种模式都将 GET 和 POST 限制在同一个源内，且不跟随重定向。

使用 loadResource 分别加载 CSS、图像和 WOFF 字体。上传时，宿主程序将数据流传给 MuUpload::fromStream，再用 selectFiles 选择文件。仅提供文件名无法打开本地文件。

### 从 JavaScript 到 WASM 网站

将两段示例依次保存到 demo.mjs。需要 Node.js 20 或更高版本、支持 2024 版的 Rust 和 wasm32-unknown-unknown 目标。只构建可信的源代码。第一段将 3.5 乘以 2，输出 7。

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

#### 使用现有 Rust 代码

BuildWasm 转换方法和类。如果构建流程已生成完整的 Rust 源代码，请将其传给 CompileWasm。InspectWasm 检查已有的字节数据。默认禁止导入。用 allowedExports 限制导出，并实际调用函数来验证签名。

#### 打包和加载文件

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

确保 demo-release 目录尚不存在，然后运行 node demo.mjs。通过 localhost 或 HTTPS 提供生成的目录并打开首页。服务工作线程会提供模块，浏览器将显示 7。

对于大文件，请用 path 代替 bytes。使用 auto 时，只有在 gzip 能缩小分块体积的情况下，打包程序才会在加密前压缩该分块。收到 Range 请求时，服务工作线程只验证所需的分块。

在 public-anonymous 模式下，密钥是公开的。如需控制访问，请使用 external，在 resolveKey 收到密钥之前由服务器验证会话。只允许加载经过单独验证的明文用户文件。

### 文件打包和浏览器加载器

文件加密和转换是单独的 API。 `/package`、`/node` 和 `/browser` 条目支持经过身份验证的打包和任意字节的加载，例如 WASM 模块和资产。可以通过显式加载器规则允许未加密的用户文件。加密不能为浏览器中使用的代码或资产提供完整的复制保护。

详情请参见【打包API及文件格式协议】(https://github.com/mamekudz/microJS2XXL/blob/main/docs/compiler/encrypted-packages.de-DE.md)。

### 从 C# 转换到 JavaScript、PHP 和 WASM

姊妹项目 [µXXL2JS](https://github.com/mamekudz/microXXL2JS) (gulp-mu-xxl2js) 可将支持的 C# 函数转换为便于编辑的 TypeScript 和供 µJS2XXL 使用的带注释 JavaScript。同一计算逻辑可在浏览器和其他语言中复用。虽然 int 和 uint 在 TypeScript 中都表示为 number，注释仍能区分它们。

在同一个项目中安装这两个包。处理 C# 需要 .NET 8 运行时。将类保存为 Demo.cs，将脚本保存为 bridge.mjs。

```sh
npm install --save-dev gulp-mu-xxl2js@0.1.2
```

```csharp
public static class Demo {
    public static double Twice(double value) => value * 2.0;
}
```

ConvertProject 的 language 参数接受 csharp、cs、c# 以及 javascript、js、typescript、ts，不区分大小写。将 via 设为 javascript 或 typescript 即可在内存中传递对应的代码。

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

运行 node bridge.mjs，然后使用 PHP 8.4 运行 php Demo.php。两者都输出 7。只有示例会导入生成的 JavaScript，请在此步骤中使用可信代码。wasm 目标生成供后续构建使用的 Rust 源码。

以下别名也适用于 via（JS/TS）和相应的输出目标。即使有 cs 和 C# 等不同写法，同一目标也只能指定一次。

```text
JavaScript  js, mjs, cjs, ecmascript     TypeScript  ts, mts, cts
C#          cs, csharp, c-sharp          C++         cpp, cc, cxx, cplusplus
Rust        rs, rustlang                 WebAssembly wasm
Java        java, .java                  Kotlin      kt, kts
Swift       swiftlang, .swift            PHP         php8, .php
Python      py, py3, python3             Go          golang, .go
```

#### 直接传递类

如果已有 µXXL2JS 的结果，可以将受支持的整个类连同构造函数、属性和方法一起传给 CompileXXL2JS。请将示例保存为 counter.mjs。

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

node counter.mjs 输出 Counter, Counter。每个结果的 classes[0].source 包含 PHP 或 Swift 代码。不同目标支持的类功能各有差异。

contract 包含输入语言的规范名称、原生类型和符号。传递时会核对类型注释和声明，请在编辑时保留这些注释。仅凭 number 无法恢复丢失的整数类型。

ProjectDiagnostic 提供 code、stage 和 sourceId。locationBasis 为 frontend 时，位置由前端报告。为 declaration 时，位置指向原始声明的名称。请传入 source 以便查找。没有匹配项时可能不提供位置。

#### 转换前检查多个文件

将代码保存为 check.mjs。files 将每个相对路径映射到源代码。导入 ./math.js 时会找到同一目录下的 math.ts。请使用不带别名的具名导入，并确保类名和函数名唯一。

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

运行 node check.mjs 会输出 php 2 和 swift 2。两个目标都包含 score 和 twice。AnalyzeProject 在内存中检查生成器，无需编译或运行目标程序。如果检查失败，report.targets 会显示每个受影响目标的首条诊断信息。ConvertProject 要求所有目标均通过检查。

µXXL2JS 0.1.2 单独处理每个 C# 文件。跨文件引用需要使用能在整个项目中解析符号的 projectFrontend 适配器。可通过 gulp-mu-js2xxl/languages 中的 FrontendLanguages 查看语言标识符。locationBasis 为 expression 时，诊断信息指向原始代码中精确匹配的表达式。

DescribeNativeType 可描述 Dictionary<string, int?[]> 等类型及枚举。实际支持范围取决于生成器。PHP（64 位）、Python、Kotlin 和 Go 支持使用加法、减法、Math.imul、按位运算和移位的简单 int 和 uint 返回表达式。此范围不包括除法。

### 管理下载和更新

以下 PackageSite 配置将并发请求限制为两个，最多缓存 8 MB 的加密数据。除非浏览器报告已启用流量节省模式，否则启动时会预加载 core.wasm。

```js
concurrency: 2, retries: 2, persistentBytes: 8 * 1024 * 1024,
preload: ["core.wasm"],
```

PreloadSite 通过 onProgress 报告进度。WatchSiteUpdates 会通知版本变化，应用可在重启前保存状态。通过 previous 传入已验证的清单哈希，即可复用未变更的分块。

### Swift 中的异常处理与对象状态

直接生成的 Swift 代码支持 try/catch/finally。此示例从嵌套对象中读取分数。分数为 0 时保留原值，仅在分数缺失或为 null 时使用默认值 5。

将以下代码保存为 score.mjs，放在已安装该包的空目录中。Node.js 写入 Swift 文件，Swift 编译器生成可执行文件。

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

在终端运行以下命令。然后将 player 改为 { score: 0 } 或 { score: -3 }，重复这三个步骤。结果分别为 0 和 −1。

```sh
node score.mjs
swiftc MuScalar.swift Score.swift main.swift -o score
./score
```

程序输出 5。mu_ScoreThrowing 将未捕获的异常以 MuJSException 形式传递给 Swift，value 属性保留原始值。调用 mu_Score 时，未捕获的异常会终止进程。

在仓库中运行 npm run verify:swift-exceptions 可比较 JavaScript 与原生 Swift 的结果。npm run verify:swift-xxl2js 还会通过 TypeScript 和 JavaScript 验证 C# 集成。Apple 设备需要单独测试。

### 文档和开发

- [简体中文手册 (PDF)](https://github.com/mamekudz/microJS2XXL/blob/main/docs/microJS2XXL-zh.pdf)
- [发行说明和迁移详细信息](https://github.com/mamekudz/microJS2XXL/blob/main/RELEASE-NOTES.md)
- [完整版本历史记录](https://github.com/mamekudz/microJS2XXL/blob/main/RELEASES.json) · [GitHub 发布](https://github.com/mamekudz/microJS2XXL/releases)
- [项目初始化和编译要求](https://github.com/mamekudz/microJS2XXL/blob/main/dev/PROJECT-INIT.md)

在存储库工作副本中，`npm run project:init` 安装 npm 依赖项并重新加载适用于 Ubuntu 24.04 x86_64 的指定本机 Swift/Rust/Go 工具链（在 Windows 上也通过 WSL）。 `npm run project:doctor` 检查此状态。额外的语言目标需要额外的编译器。这些任务是存储库开发的一部分，并不是每个 npm 用户的安装要求。

该存储库包含用于初始化、示例和文档的 Gulp 任务。 `npm test` 运行测试；一旦安装了所需的编译器，`npm run verify:targets` 就会比较本机语言目标。通过的转换器测试并不取代完整的应用程序或游戏验收。

### 许可证

MIT。版权所有 © 2026 迈诺夫·阿梅库兹。请参阅[许可证](https://github.com/mamekudz/microJS2XXL/blob/main/LICENSE)。第三方程序和资产的转换或打包不会改变其许可证。
