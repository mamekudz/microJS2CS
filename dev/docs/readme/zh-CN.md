## 简体中文

µJS2XXL 将共用的应用逻辑转换为九种目标代码。输入可以是带注释的 JavaScript 或支持范围内的 TypeScript。前面的示例默认使用 C#。第 34 章介绍如何生成并验证全部九种结果。 本例使用标量值。移植类或集合前请查阅 TARGETS.json。浏览器 API、图形、音频和网络功能由应用程序提供。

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

对于 Python、Kotlin 和 Go，CompileTypeScriptProject 可以链接仅含声明的模块中的具名导入。不同模块中的函数可以互相调用，但不支持模块顶层初始化。只读数组、Map 和 Set 保留原有引用。Map 的值必须为数字。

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
| TypeScript | 对支持的输入函数进行类型检查，并为公共 API 提供类型声明 |

根据目标不同程度地支持语法和语义。 [目标矩阵](https://github.com/mamekudz/microJS2XXL/blob/main/TARGETS.json) 和[转换器指南](https://github.com/mamekudz/microJS2XXL/tree/main/docs/compiler) 相关。直接 Swift 输出包括类、闭包、集合和有限的 UTF-16-RegExp 引擎。扩展的 RegExp 功能和 Apple 设备接受的限制在 [Swift-RegExp 协议](https://github.com/mamekudz/microJS2XXL/blob/main/docs/compiler/swift-regexp-018.de-DE.md) 中描述。

### 文件打包和浏览器加载器

文件加密和转换是单独的 API。 `/package`、`/node` 和 `/browser` 条目支持经过身份验证的打包和任意字节的加载，例如 WASM 模块和资产。可以通过显式加载器规则允许未加密的用户文件。加密不能为浏览器中使用的代码或资产提供完整的复制保护。

详情请参见【打包API及文件格式协议】(https://github.com/mamekudz/microJS2XXL/blob/main/docs/compiler/encrypted-packages.de-DE.md)。

### 文档和开发

- [简体中文手册 (PDF)](https://github.com/mamekudz/microJS2XXL/blob/main/docs/microJS2XXL-zh.pdf)
- [发行说明和迁移详细信息](https://github.com/mamekudz/microJS2XXL/blob/main/RELEASE-NOTES.md)
- [完整版本历史记录](https://github.com/mamekudz/microJS2XXL/blob/main/RELEASES.json) · [GitHub 发布](https://github.com/mamekudz/microJS2XXL/releases)
- [项目初始化和编译要求](https://github.com/mamekudz/microJS2XXL/blob/main/dev/PROJECT-INIT.md)

在存储库工作副本中，`npm run project:init` 安装 npm 依赖项并重新加载适用于 Ubuntu 24.04 x86_64 的指定本机 Swift/Rust/Go 工具链（在 Windows 上也通过 WSL）。 `npm run project:doctor` 检查此状态。额外的语言目标需要额外的编译器。这些任务是存储库开发的一部分，并不是每个 npm 用户的安装要求。

该存储库包含用于初始化、示例和文档的 Gulp 任务。 `npm test` 运行测试；一旦安装了所需的编译器，`npm run verify:targets` 就会比较本机语言目标。通过的转换器测试并不取代完整的应用程序或游戏验收。

### 许可证

MIT。版权所有 © 2026 迈诺夫·阿梅库兹。请参阅[许可证](https://github.com/mamekudz/microJS2XXL/blob/main/LICENSE)。第三方程序和资产的转换或打包不会改变其许可证。
