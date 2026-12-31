## 日本語

µJS2XXL は、注釈付き JavaScript のメソッドとクラスを他の言語のソース コードに変換します。これは、明示的な型仕様と文書化された言語境界を持つ共有アプリケーション ロジックに適しています。フルブラウザ アプリケーションは自動的には移植されません。 DOM、グラフィックス、オーディオ、ネットワーク API の交換品は含まれていません。

### インストール

前提条件はバージョン 20 の Node.js です。

```sh
npm install --save-dev --save-exact gulp-mu-js2xxl@+++VERSION+++
```

以前のパッケージ `gulp-mu-js2cs` は、`gulp-mu-js2xxl` に名前が変更されました。移行中に、パッケージの依存関係とインポート パスを調整する必要があります。

### クイックスタート

```js
import { ConvertMethodSource } from "gulp-mu-js2xxl";

const source = "function(/*#double*/value)/*#double*/ { return value * 2; }";
const csharp = ConvertMethodSource("Scale", source);
console.log(csharp);
```

デフォルトの宛先は C# です。サポートされている別のターゲットは、`{ target: "cpp" }` などのオプション引数を介して選択できます。コンバーターはソース コードを提供します。ユーザー プロジェクトは、周囲のアプリケーション、必要な付随ランタイム、およびコンパイラーを提供します。

### より実践的な例

#### WebAssembly をコンパイルして実行します

generate-wasm.mjs として保存し、Node.js で実行します。このスカラー例には、ターゲット wasm32-unknown-unknown を備えた Rust コンパイラーが必要です。

```js
import { ConvertMethodSource } from "gulp-mu-js2xxl";
import { writeFile } from "node:fs/promises";
const source = "function(/*#double*/value)/*#double*/" +
    "{ return value * 2; }";
await writeFile("module.rs",
    ConvertMethodSource("Scale", source, { target: "wasm" }));
```

生成された Rust ファイルをコンパイルします。

```sh
rustc --edition=2024 --target wasm32-unknown-unknown --crate-type cdylib module.rs -O -o module.wasm
```

次に、同じディレクトリでこの Node.js モジュールを実行します。結果は6です。

```js
import { readFile } from "node:fs/promises";
const { instance } = await WebAssembly.instantiate(
    await readFile("module.wasm"), {});
console.log(instance.exports.mu_Scale(3)); // 6
```

#### バイトを暗号化して変更せずに復元する

このローカル パスは、切断されたパッケージ API を示しています。キーはこのプロセスに対してのみ存在します。キーの保管と承認されたオンライン共有は別のタスクです。共有秘密は、パブリック クライアントに永続的に属するわけではありません。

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

#### 暗号化されていないユーザー レベルをロードする

ブラウザ アプリケーションでは、サンプル ファイルをユーザーが選択したファイルに置き換えます。プレーンテキストは明示的に許可されています。ゲームのレベルスキームも確認する必要があります。ここではゲームコードは実行されません。

```js
import { LoadBytes } from "gulp-mu-js2xxl/browser";
const file = new File(['{"name":"User room"}'], "room.json",
    { type: "application/json" });
const result = await LoadBytes(file, { policy: "allow-plaintext" });
console.log(result.authenticated); // false
console.log(JSON.parse(new TextDecoder().decode(result.bytes)).name);
// User room
```

### 出力先言語と連携

|ターゲット |利用可能な方法 |
| --- | --- |
| C# および C++20 |スカラー値と参照ランタイムの文書化された契約を含むソース コードの直接出力 |
| Rust および WebAssembly | Rust ソースコード; WASM ターゲットは、Rust | を使用して `.wasm` モジュールにコンパイルされます。
| Java/JVM | Java ソース コードと付随するランタイム |
| Swift | Swift ランタイムによるソース コードの直接出力。あるいは、C-ABI | 経由のネイティブ Rust 接続。
| Kotlin |生成された Java 上の JVM ファサード。直接の Kotlin 出力はありません |
| Python | ctypes 経由のネイティブ Rust 接続。直接の Python 出力はありません |
| Go | cgo 経由のネイティブ Rust 接続。直接の Go 出力はありません |
| TypeScript |パブリック API の型宣言。 TypeScript の入力フロントエンドはありません |

構文とセマンティクスは、ターゲットに応じてさまざまな程度でサポートされます。 [ターゲット マトリクス](https://github.com/mamekudz/microJS2XXL/blob/main/TARGETS.json)と[コンバータ ガイド](https://github.com/mamekudz/microJS2XXL/tree/main/docs/compiler)が該当します。直接の Swift 出力には、クラス、クロージャ、コレクション、および限定された UTF-16 ～ RegExp エンジンが含まれます。拡張された RegExp 機能の制限と Apple デバイスの受け入れについては、[Swift-RegExp 契約](https://github.com/mamekudz/microJS2XXL/blob/main/docs/compiler/swift-regexp-018.de-DE.md) に記載されています。

### ファイルのパッケージ化とブラウザー ローダー

ファイルの暗号化と変換は別の API です。 `/package`、`/node`、および `/browser` エントリにより、認証されたパッケージ化と、WASM モジュールやアセットなどの任意のバイトのロードが可能になります。暗号化されていないユーザー ファイルは、明示的なローダー ルールを介して許可できます。暗号化は、ブラウザで使用されるコードやアセットに対する完全なコピー保護を提供しません。

詳細については、[API のパッケージングおよびファイル形式の契約](https://github.com/mamekudz/microJS2XXL/blob/main/docs/compiler/encrypted-packages.de-DE.md) を参照してください。

### ドキュメントと開発

- [日本語マニュアル (PDF)](https://github.com/mamekudz/microJS2XXL/blob/main/docs/microJS2XXL-ja.pdf)
- [リリースノートと移行の詳細](https://github.com/mamekudz/microJS2XXL/blob/main/RELEASE-NOTES.md)
- [完全なバージョン履歴](https://github.com/mamekudz/microJS2XXL/blob/main/RELEASES.json) · [GitHub リリース](https://github.com/mamekudz/microJS2XXL/releases)
- [プロジェクトの初期化とコンパイラの要件](https://github.com/mamekudz/microJS2XXL/blob/main/dev/PROJECT-INIT.md)

リポジトリの作業コピーで、`npm run project:init` は npm 依存関係をインストールし、Ubuntu 24.04 x86_64 用の指定されたネイティブ Swift/Rust/Go ツールチェーンを Windows 上でも WSL 経由で再ロードします。 `npm run project:doctor` はこのステータスをチェックします。追加の言語ターゲットには追加のコンパイラが必要です。これらのタスクはリポジトリ開発の一部であり、すべての npm ユーザーにとってインストール要件ではありません。

リポジトリには、初期化用の Gulp タスク、サンプル、ドキュメントが含まれています。 `npm test` はテストを実行します。 `npm run verify:targets` は、必要なコンパイラーがインストールされると、ネイティブ言語ターゲットを比較します。コンバータ テストに合格したことは、アプリケーションやゲームの完全な承認に代わるものではありません。

### ライセンス

MIT。著作権 © 2026 Meinolf Amekudzi. [ライセンス](https://github.com/mamekudz/microJS2XXL/blob/main/LICENSE)を参照してください。サードパーティのプログラムやアセットを変換またはパッケージ化しても、ライセンスは変更されません。
