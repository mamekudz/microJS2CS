## 日本語

µJS2XXL は共通のアプリケーションロジックを 9 種類のターゲット向けに変換します。入力には注釈付き JavaScript または対応範囲内の TypeScript を使います。最初の例では既定の C# を使い、第 34 章では全ターゲットの生成と検証を説明します。 この例はスカラー値を使います。クラスやコレクションを移植する前に TARGETS.json を確認してください。ブラウザー API、描画、音声、通信はアプリケーション側で用意します。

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

### 9 種類のターゲットで送料を計算する

ShippingCents は重量（グラム）、注文小計（セント）、速達の指定を受け取ります。5 kg 以下で小計が 7500 セント以上なら通常送料は無料です。速達は 600 セント加算されます。小計が 7500 セントの場合、速達送料は 5000 g で 600 セント、5001 g で 1890 セントです。−1 は配送不可を表します。

```js
import { ShippingCents } from
    "./node_modules/gulp-mu-js2xxl/examples/shipping/rates.mjs";
console.log(ShippingCents(5000, 7500, true)); // 600
console.log(ShippingCents(5001, 7500, true)); // 1890
```

パッケージのインストール後、プロジェクトのディレクトリで生成コマンドを実行します。ソースは build/shipping に出力されます。Python 版を実行し、出力の 11 行を同じディレクトリの expected.json と比較します。

```sh
node node_modules/gulp-mu-js2xxl/examples/shipping/generate.mjs
python build/shipping/python/main.py
```

必要なツールをすべてインストールしたら、検証スクリプトを実行します。Rust 経由の WebAssembly を含む全 9 種類をビルドして実行し、99 件の結果を JavaScript の実行結果と規定の料金に照らして確認します。

```sh
node node_modules/gulp-mu-js2xxl/examples/shipping/verify.mjs
```

[ソースと実行条件](https://github.com/mamekudz/microJS2XXL/tree/main/examples/shipping)

### TypeScript 入力とソースコードの直接生成

CompileSource は入力を検査してメソッドのコード片を返します。例を .mjs ファイルに保存して Node.js で実行すると、同じ関数が 3 言語で出力されます。アプリケーション側で PortableRuntimeSources のランタイムを追加してビルドします。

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

Python、Kotlin、Go では CompileTypeScriptProject が宣言だけのモジュール間で名前付きインポートを解決します。異なるモジュールの関数は相互に呼び出せます。モジュール直下の初期化には対応していません。読み取り専用の配列、Map、Set は参照を共有します。Map の値は数値に限られます。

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
| Swift | ソースコードの直接生成 / または Rust とのネイティブ連携 (C ABI) |
| Kotlin | ソースコードの直接生成 または生成した Java コード用の JVM アダプター |
| Python | ソースコードの直接生成 / または Rust とのネイティブ連携 (ctypes) |
| Go | ソースコードの直接生成 / または Rust とのネイティブ連携 (cgo) |
| TypeScript | 対応する入力関数の型検査と公開 API の型宣言 |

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
