## 日本語

µJS2XXL は共通のアプリケーションロジックを 10 種類のターゲット向けに変換します。入力には注釈付き JavaScript または対応範囲内の TypeScript を使います。最初の例では既定の C# を使い、第 34 章では 9 種類のターゲットの生成と検証を説明します。この例はスカラー値を使います。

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

Python、Kotlin、Go では、`CompileTypeScriptProject` が名前付きインポートを解決し、依存関係の順に `const` と `let` の初期化を一度だけ実行します。型だけのインポートでは実行しません。引数が一つのコールバックは数値、文字列、真偽値を受け取り、これらの型の値を返せます。Map には文字列、真偽値、オブジェクト参照も格納できます。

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
| PHP | 関数、クロージャ、密な配列、Map、Set、クラス (`MuScalar.php`) |
| TypeScript | 対応する入力関数の型検査と公開 API の型宣言 |

構文とセマンティクスは、ターゲットに応じてさまざまな程度でサポートされます。 [ターゲット マトリクス](https://github.com/mamekudz/microJS2XXL/blob/main/TARGETS.json)と[コンバータ ガイド](https://github.com/mamekudz/microJS2XXL/tree/main/docs/compiler)が該当します。直接の Swift 出力には、クラス、クロージャ、コレクション、および限定された UTF-16 ～ RegExp エンジンが含まれます。拡張された RegExp 機能の制限と Apple デバイスの受け入れについては、[Swift-RegExp 契約](https://github.com/mamekudz/microJS2XXL/blob/main/docs/compiler/swift-regexp-018.de-DE.md) に記載されています。

### PHP 8.4 CLI

`generate.mjs` として保存し、`node generate.mjs` を実行します。`php example.php` を実行すると `12` が表示されます。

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

カートは 5 と 7 を加算して 12 を返します。第 35 章では PHP ランタイムと PNG への描画方法を説明します。

#### レイアウトと連続描画

node_modules と同じ階層に view.php を保存し、環境変数 NODE_BIN と CHROME_BIN に Node.js と Chromium の絶対パスを設定します。php view.php を実行すると 2 列の PNG が生成されます。PHP で proc_open を許可してください。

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

Chromium は Flexbox、Grid、多言語の組版、スロット付きの開いた Shadow DOM と閉じた Shadow DOM を処理します。useLiveChromium はフレーム間でブラウザーを維持します。requestAnimationFrame で次の呼び出しを予約します。renderPng は画像データを待つため、フレームレートは一定ではありません。単純な矩形には GD を使えます。

#### 通信とファイル

通信はアプリケーション側で許可します。configure はローカルで動作します。connect は同期送信を行い、connectAsync は非同期 DNS 対応の cURL を必要とします。どちらも GET と POST を単一のオリジンに制限し、リダイレクトを追跡しません。

CSS、画像、WOFF フォントは loadResource で個別に読み込みます。アップロード時にはホストが MuUpload::fromStream にストリームを渡し、selectFiles でファイルを選択します。ファイル名だけでローカルファイルが開くことはありません。

### JavaScript から WASM サイトを作る

2 つの例を順番に demo.mjs に保存します。Node.js 20 以降、Rust の 2024 エディション、ターゲット wasm32-unknown-unknown が必要です。信頼できるソースだけをビルドしてください。前半は 3.5 を 2 倍して 7 を表示します。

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

#### 既存の Rust コードを使う

BuildWasm はメソッドとクラスを変換します。完全な Rust ソースを生成済みなら CompileWasm に渡します。InspectWasm は既存のバイト列を検査します。既定ではインポートは禁止です。allowedExports でエクスポートを制限し、実際に関数を呼び出してシグネチャを確認します。

#### ファイルのパッケージ化と読み込み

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

demo-release がまだ存在しない状態で node demo.mjs を実行します。生成したディレクトリを localhost または HTTPS で配信し、開始ページを開きます。サービスワーカーがモジュールを配信し、ブラウザーに 7 が表示されます。

大きなファイルには bytes の代わりに path を使います。auto では暗号化前にチャンクが小さくなる場合だけ gzip を適用します。Range リクエストでは必要なチャンクだけを検証します。

public-anonymous では鍵が公開されます。アクセス制御には external を使い、resolveKey に鍵を渡す前にサーバーでセッションを検証します。平文は別途検証したユーザーファイルだけに許可します。

### ファイルのパッケージ化とブラウザー ローダー

ファイルの暗号化と変換は別の API です。 `/package`、`/node`、および `/browser` エントリにより、認証されたパッケージ化と、WASM モジュールやアセットなどの任意のバイトのロードが可能になります。暗号化されていないユーザー ファイルは、明示的なローダー ルールを介して許可できます。暗号化は、ブラウザで使用されるコードやアセットに対する完全なコピー保護を提供しません。

詳細については、[API のパッケージングおよびファイル形式の契約](https://github.com/mamekudz/microJS2XXL/blob/main/docs/compiler/encrypted-packages.de-DE.md) を参照してください。

### C# から JavaScript、PHP、WASM へ

姉妹プロジェクト [µXXL2JS](https://github.com/mamekudz/microXXL2JS) (gulp-mu-xxl2js) は対応する C# 関数から編集用の TypeScript と µJS2XXL 用の注釈付き JavaScript を生成します。同じ計算をブラウザーや他の言語で再利用できます。TypeScript では共に number になる int と uint も注釈で区別できます。

両方のパッケージを同じプロジェクトにインストールします。C# には .NET 8 ランタイムが必要です。クラスを Demo.cs、スクリプトを bridge.mjs として保存します。

```sh
npm install --save-dev gulp-mu-xxl2js@0.1.2
```

```csharp
public static class Demo {
    public static double Twice(double value) => value * 2.0;
}
```

ConvertProject の language には csharp、cs、c# のほか、javascript、js、typescript、ts を指定できます。大文字と小文字は区別されません。メモリ上で受け渡す言語を via で javascript または typescript に指定します。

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

node bridge.mjs を実行し、次に PHP 8.4 で php Demo.php を実行します。どちらも 7 を出力します。生成した JavaScript を読み込むのはこの実行例だけです。信頼できるコードを使ってください。wasm を選ぶと、後でビルドする Rust ソースが生成されます。

次の別名は via（JS/TS）と対応する出力先でも使えます。cs と C# のように別名があっても、同じ出力先は一度だけ指定します。

```text
JavaScript  js, mjs, cjs, ecmascript     TypeScript  ts, mts, cts
C#          cs, csharp, c-sharp          C++         cpp, cc, cxx, cplusplus
Rust        rs, rustlang                 WebAssembly wasm
Java        java, .java                  Kotlin      kt, kts
Swift       swiftlang, .swift            PHP         php8, .php
Python      py, py3, python3             Go          golang, .go
```

#### クラスを直接渡す

µXXL2JS の結果がすでにある場合、CompileXXL2JS にコンストラクター、プロパティ、メソッドを含む対応クラス全体を渡せます。この例を counter.mjs として保存します。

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

node counter.mjs は Counter, Counter を出力します。各出力の classes[0].source に PHP または Swift のコードが入ります。対応するクラス機能は出力先によって異なります。

contract には正規化した入力言語名、ネイティブ型、シンボルが含まれます。受け渡し時に型コメントと宣言を照合するため、編集時にもコメントを残してください。失われた整数型は number だけでは復元できません。

ProjectDiagnostic は code、stage、sourceId を返します。locationBasis が frontend なら入力解析時の位置、declaration なら元の宣言名の位置を示します。検索には source を渡します。一致しない場合は位置が省略されます。

#### 変換前に複数のファイルを確認する

コードを check.mjs に保存します。files では各相対パスにソーステキストを対応付けます。./math.js のインポート先は同じディレクトリの math.ts です。別名を使わずに名前付きインポートを行い、クラス名と関数名が重複しないようにします。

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

node check.mjs を実行すると php 2 と swift 2 が表示されます。両方の出力に score と twice が含まれます。AnalyzeProject は出力プログラムをコンパイルも実行もせず、メモリ上でジェネレーターを検査します。失敗した場合、report.targets に対象ごとの最初の診断が表示されます。ConvertProject ではすべての対象が検査に合格する必要があります。

µXXL2JS 0.1.2 は C# ファイルを個別に処理します。ファイル間の参照には、プロジェクト全体でシンボルを解決する projectFrontend アダプターが必要です。言語 ID は gulp-mu-js2xxl/languages の FrontendLanguages で確認できます。locationBasis が expression の場合、診断は元のソースで正確に対応する式を指します。

DescribeNativeType は Dictionary<string, int?[]> や列挙型などの型を記述します。対応状況はジェネレーターによって異なります。PHP（64 ビット）、Python、Kotlin、Go では、加算、減算、Math.imul、ビット演算、シフトを使う単純な int と uint の戻り式に対応しています。除算は対象外です。

### ダウンロードと更新の制御

この PackageSite の設定では同時リクエスト数を 2 に制限し、暗号化したデータを最大 8 MB キャッシュします。ブラウザーがデータ節約モードを通知しない限り、起動時に core.wasm を先読みします。

```js
concurrency: 2, retries: 2, persistentBytes: 8 * 1024 * 1024,
preload: ["core.wasm"],
```

PreloadSite は onProgress で進捗を通知します。WatchSiteUpdates がバージョン変更を知らせるため、再起動前に状態を保存できます。previous に検証済みのマニフェストのハッシュを渡すと未変更のチャンクを再利用できます。

### Swift の例外処理とオブジェクトの状態

Swift の直接出力は try/catch/finally に対応します。次の例では入れ子のオブジェクトから得点を読み取ります。0 はそのまま残し、値がない場合または null の場合だけ 5 を使います。

パッケージをインストールした空のディレクトリに次のコードを score.mjs として保存します。Node.js が Swift ファイルを書き出し、Swift コンパイラが実行ファイルを生成します。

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

ターミナルで次のコマンドを実行します。次に player を { score: 0 } または { score: -3 } に変更し、3 つの手順を繰り返します。結果はそれぞれ 0 と −1 です。

```sh
node score.mjs
swiftc MuScalar.swift Score.swift main.swift -o score
./score
```

実行結果は 5 です。mu_ScoreThrowing は捕捉されなかった例外を MuJSException として Swift に渡します。value プロパティに元の値が入ります。mu_Score では未捕捉の例外でプロセスが終了します。

リポジトリで npm run verify:swift-exceptions を実行すると JavaScript とネイティブ Swift の結果を比較できます。npm run verify:swift-xxl2js では TypeScript と JavaScript を経由した C# 連携も検証します。Apple 実機の検証は別途必要です。

### ドキュメントと開発

- [日本語マニュアル (PDF)](https://github.com/mamekudz/microJS2XXL/blob/main/docs/microJS2XXL-ja.pdf)
- [リリースノートと移行の詳細](https://github.com/mamekudz/microJS2XXL/blob/main/RELEASE-NOTES.md)
- [完全なバージョン履歴](https://github.com/mamekudz/microJS2XXL/blob/main/RELEASES.json) · [GitHub リリース](https://github.com/mamekudz/microJS2XXL/releases)
- [プロジェクトの初期化とコンパイラの要件](https://github.com/mamekudz/microJS2XXL/blob/main/dev/PROJECT-INIT.md)

リポジトリの作業コピーで、`npm run project:init` は npm 依存関係をインストールし、Ubuntu 24.04 x86_64 用の指定されたネイティブ Swift/Rust/Go ツールチェーンを Windows 上でも WSL 経由で再ロードします。 `npm run project:doctor` はこのステータスをチェックします。追加の言語ターゲットには追加のコンパイラが必要です。これらのタスクはリポジトリ開発の一部であり、すべての npm ユーザーにとってインストール要件ではありません。

リポジトリには、初期化用の Gulp タスク、サンプル、ドキュメントが含まれています。 `npm test` はテストを実行します。 `npm run verify:targets` は、必要なコンパイラーがインストールされると、ネイティブ言語ターゲットを比較します。コンバータ テストに合格したことは、アプリケーションやゲームの完全な承認に代わるものではありません。

### ライセンス

MIT。著作権 © 2026 Meinolf Amekudzi. [ライセンス](https://github.com/mamekudz/microJS2XXL/blob/main/LICENSE)を参照してください。サードパーティのプログラムやアセットを変換またはパッケージ化しても、ライセンスは変更されません。
