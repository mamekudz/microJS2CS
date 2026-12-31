## 简体中文

µJS2XXL 将带注释的 JavaScript 方法和类转换为其他语言的源代码。它适用于具有显式类型规范和记录的语言边界的共享应用程序逻辑。完整的浏览器应用程序不会自动移植；不包括 DOM、图形、音频或网络 API 的替换件。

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

### 更多实际例子

####编译并运行WebAssembly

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
| Swift |使用Swift运行时直接源代码输出；或者通过 C-ABI 进行本机 Rust 连接 |
| Kotlin |生成的 Java 上的 JVM 外观；无直接 Kotlin 输出 |
| Python |通过 ctypes 进行本机 Rust 连接；无直接 Python 输出 |
| Go |通过 cgo 进行本机 Rust 连接；无直接 Go 输出 |
| TypeScript |公共 API 的类型声明； TypeScript 无输入前端 |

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
