## 한국어

µJS2XXL은 공통 애플리케이션 로직을 열 가지 대상의 소스 코드로 변환합니다. 주석이 있는 JavaScript 또는 지원 범위 내의 TypeScript를 입력합니다. 첫 예제에서는 기본 대상인 C#을 사용합니다. 34장에서는 아홉 가지 결과물을 생성하고 검증하는 방법을 설명합니다.

### 설치

전제 조건은 버전 20부터 Node.js입니다.

```sh
npm install --save-dev --save-exact gulp-mu-js2xxl@+++VERSION+++
```

이전 패키지 `gulp-mu-js2cs`는 `gulp-mu-js2xxl`로 이름이 변경되었습니다. 마이그레이션 중에 패키지 종속성과 가져오기 경로를 조정해야 합니다.

### 빠른 시작

```js
import { ConvertMethodSource } from "gulp-mu-js2xxl";

const source = "function(/*#double*/value)/*#double*/ { return value * 2; }";
const csharp = ConvertMethodSource("Scale", source);
console.log(csharp);
```

기본 대상은 C#입니다. `{ target: "cpp" }`와 같은 옵션 인수를 통해 지원되는 다른 대상을 선택할 수 있습니다. 변환기는 소스 코드를 제공합니다. 사용자 프로젝트는 주변 애플리케이션, 필수 동반 런타임 및 컴파일러를 제공합니다.

### 아홉 가지 대상에서 배송비 계산하기

ShippingCents는 무게(g), 주문 소계(센트), 특급 배송 여부를 받습니다. 무게가 5 kg 이하이고 주문액이 7500센트 이상이면 일반 배송은 무료입니다. 특급 배송은 600센트를 추가합니다. 주문액이 7500센트라면 특급 배송비는 5000 g에서 600센트이고 5001 g에서 1890센트입니다. −1은 배송할 수 없다는 뜻입니다.

```js
import { ShippingCents } from
    "./node_modules/gulp-mu-js2xxl/examples/shipping/rates.mjs";
console.log(ShippingCents(5000, 7500, true)); // 600
console.log(ShippingCents(5001, 7500, true)); // 1890
```

패키지를 설치한 뒤 프로젝트 디렉터리에서 생성기를 실행합니다. 소스 파일은 build/shipping에 저장됩니다. Python 예제를 실행하고 출력된 11줄을 같은 디렉터리의 expected.json과 비교합니다.

```sh
node node_modules/gulp-mu-js2xxl/examples/shipping/generate.mjs
python build/shipping/python/main.py
```

도구를 모두 설치한 뒤 검증 스크립트를 실행합니다. Rust를 거쳐 생성한 WebAssembly를 포함해 아홉 가지 결과물을 빌드하고 실행합니다. 99개 결과를 JavaScript의 계산 결과 및 예상 요금과 비교합니다.

```sh
node node_modules/gulp-mu-js2xxl/examples/shipping/verify.mjs
```

[소스 파일 및 요구 사항](https://github.com/mamekudz/microJS2XXL/tree/main/examples/shipping)

### TypeScript 입력과 소스 코드 직접 생성

CompileSource는 입력을 검사하고 메서드 코드 조각을 반환합니다. 예제를 .mjs 파일로 저장하고 Node.js로 실행하면 같은 함수가 세 가지 언어로 출력됩니다. 애플리케이션에서 PortableRuntimeSources의 런타임을 추가하고 빌드합니다.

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

Python, Kotlin, Go에서 `CompileTypeScriptProject`는 이름 있는 가져오기를 연결하고 의존성 순서에 따라 `const`와 `let` 초기화 코드를 한 번씩 실행합니다. 타입만 가져오면 코드가 실행되지 않습니다. 인수가 하나인 콜백은 숫자, 문자열, 불리언을 받고 반환할 수 있습니다. Map에는 문자열, 불리언, 객체 참조도 저장할 수 있습니다.

### 더 실제적인 예

#### WebAssembly 컴파일 및 실행

generate-wasm.mjs로 저장하고 Node.js로 실행합니다. 이 스칼라 예제에는 대상 wasm32-unknown-unknown가 있는 Rust 컴파일러가 필요합니다.

```js
import { ConvertMethodSource } from "gulp-mu-js2xxl";
import { writeFile } from "node:fs/promises";
const source = "function(/*#double*/value)/*#double*/" +
    "{ return value * 2; }";
await writeFile("module.rs",
    ConvertMethodSource("Scale", source, { target: "wasm" }));
```

생성된 Rust 파일을 컴파일합니다.

```sh
rustc --edition=2024 --target wasm32-unknown-unknown --crate-type cdylib module.rs -O -o module.wasm
```

그런 다음 동일한 디렉토리에서 이 Node.js 모듈을 실행하십시오. 결과는 6입니다.

```js
import { readFile } from "node:fs/promises";
const { instance } = await WebAssembly.instantiate(
    await readFile("module.wasm"), {});
console.log(instance.exports.mu_Scale(3)); // 6
```

#### 바이트를 암호화하고 변경되지 않은 상태로 복구

이 로컬 패스는 연결이 끊어진 패키징 API를 보여줍니다. 키는 이 프로세스에만 존재합니다. 키 저장과 승인된 온라인 공유는 별도의 작업입니다. 공유 비밀은 공개 클라이언트에 영구적으로 속하지 않습니다.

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

#### 암호화되지 않은 사용자 레벨 로드

브라우저 애플리케이션에서 예제 파일을 사용자가 선택한 파일로 바꿉니다. 일반 텍스트는 명시적으로 허용됩니다. 게임의 레벨 체계도 확인해야 합니다. 여기서는 게임 코드가 실행되지 않습니다.

```js
import { LoadBytes } from "gulp-mu-js2xxl/browser";
const file = new File(['{"name":"User room"}'], "room.json",
    { type: "application/json" });
const result = await LoadBytes(file, { policy: "allow-plaintext" });
console.log(result.authenticated); // false
console.log(JSON.parse(new TextDecoder().decode(result.bytes)).name);
// User room
```

### 대상 언어 및 연동

| 대상 | 사용 가능한 방법 |
| --- | --- |
| C# 및 C++20 | 스칼라 값 및 참조 런타임에 대한 문서화된 계약이 포함된 직접 소스 코드 출력 |
| Rust 및 WebAssembly | Rust 소스 코드; 그런 다음 WASM 대상은 Rust |를 사용하여 `.wasm` 모듈로 컴파일됩니다.
| Java/JVM | Java 소스 코드 및 관련 런타임 |
| Swift | 소스 코드 직접 생성 / 또는 Rust 네이티브 연동 (C ABI) |
| Kotlin | 소스 코드 직접 생성 또는 생성된 Java 코드용 JVM 어댑터 |
| Python | 소스 코드 직접 생성 / 또는 Rust 네이티브 연동 (ctypes) |
| Go | 소스 코드 직접 생성 / 또는 Rust 네이티브 연동 (cgo) |
| PHP | 함수, 클로저, 빈 슬롯이 없는 배열, Map, Set, 클래스 (`MuScalar.php`) |
| TypeScript | 지원되는 입력 함수의 타입 검사 및 공개 API 타입 선언 |

구문과 의미는 대상에 따라 다양한 수준으로 지원됩니다. [대상 매트릭스](https://github.com/mamekudz/microJS2XXL/blob/main/TARGETS.json) 및 [변환기 가이드](https://github.com/mamekudz/microJS2XXL/tree/main/docs/compiler)가 관련됩니다. 직접 Swift 출력에는 클래스, 클로저, 컬렉션 및 제한된 UTF-16-RegExp 엔진이 포함됩니다. 확장된 RegExp 기능 및 Apple 장치 승인의 제한은 [Swift-RegExp 계약](https://github.com/mamekudz/microJS2XXL/blob/main/docs/compiler/swift-regexp-018.de-DE.md)에 설명되어 있습니다.

### PHP 8.4 CLI

`generate.mjs`로 저장한 다음 `node generate.mjs`를 실행합니다. `php example.php`를 실행하면 `12`가 출력됩니다.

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

장바구니에서 5와 7을 더해 12를 반환합니다. 35장에서는 PHP 런타임과 PNG로 렌더링하는 방법을 설명합니다.

#### 레이아웃과 연속 렌더링

node_modules와 같은 위치에 view.php를 저장하고 NODE_BIN과 CHROME_BIN에 Node.js와 Chromium의 절대 경로를 지정하세요. php view.php를 실행하면 두 열로 구성된 PNG가 생성됩니다. PHP에서 proc_open을 허용해야 합니다.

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

Chromium은 Flexbox, Grid, 다국어 조판과 슬롯을 포함한 개방형 및 폐쇄형 Shadow DOM을 처리합니다. useLiveChromium은 프레임 사이에 브라우저를 유지합니다. requestAnimationFrame은 다음 호출을 예약합니다. renderPng는 이미지 데이터를 기다리므로 프레임 속도가 달라집니다. 단순한 사각형에는 GD로 충분합니다.

#### 네트워크와 파일

애플리케이션이 네트워크 접근을 허용합니다. configure는 로컬에서 동작합니다. connect는 동기식으로 전송하며 connectAsync에는 비동기 DNS를 지원하는 cURL이 필요합니다. 두 방식 모두 GET과 POST를 하나의 출처로 제한하며 리디렉션을 따르지 않습니다.

CSS, 이미지, WOFF 글꼴은 loadResource로 각각 불러오세요. 업로드할 때 호스트는 MuUpload::fromStream에 스트림을 전달하고 selectFiles로 파일을 선택합니다. 이름만으로는 로컬 파일을 열 수 없습니다.

### JavaScript로 WASM 웹사이트 만들기

두 예제를 순서대로 demo.mjs에 저장합니다. Node.js 20 이상, Rust 2024 에디션과 wasm32-unknown-unknown 대상이 필요합니다. 신뢰할 수 있는 소스만 빌드하세요. 첫 부분은 3.5를 두 배로 계산해 7을 출력합니다.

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

#### 기존 Rust 코드 사용

BuildWasm은 메서드와 클래스를 변환합니다. 완전한 Rust 소스를 이미 생성했다면 CompileWasm에 전달합니다. InspectWasm은 기존 바이트를 검사합니다. 기본적으로 가져오기는 허용되지 않습니다. allowedExports로 내보내기를 제한하고 함수를 직접 호출하여 시그니처를 확인합니다.

#### 파일 패키징 및 로드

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

demo-release 폴더가 없는 상태에서 node demo.mjs를 실행합니다. 생성된 폴더를 localhost 또는 HTTPS로 제공하고 시작 페이지를 엽니다. 서비스 워커가 모듈을 전달하면 브라우저에 7이 표시됩니다.

큰 파일에는 bytes 대신 path를 사용합니다. auto 설정에서는 각 청크의 크기가 줄어들 때만 암호화 전에 gzip을 적용합니다. Range 요청 시 필요한 청크만 검증합니다.

public-anonymous에서는 키가 공개됩니다. 접근을 제어하려면 external을 사용하고 resolveKey에 키를 전달하기 전에 서버에서 세션을 검증합니다. 별도로 검증한 사용자 파일에만 평문을 허용합니다.

### 파일 패키징 및 브라우저 로더

파일 암호화 및 변환은 별도의 API입니다. `/package`, `/node` 및 `/browser` 항목을 사용하면 인증된 패키징과 WASM 모듈 및 자산과 같은 임의 바이트의 로드가 가능합니다. 암호화되지 않은 사용자 파일은 명시적 로더 규칙을 통해 허용될 수 있습니다. 암호화는 브라우저에서 사용되는 코드나 자산에 대한 완전한 복사 방지 기능을 제공하지 않습니다.

자세한 내용은 [패키징 API 및 파일 형식 계약](https://github.com/mamekudz/microJS2XXL/blob/main/docs/compiler/encrypted-packages.de-DE.md)에서 확인할 수 있습니다.

### C#에서 JavaScript, PHP, WASM으로

자매 프로젝트 [µXXL2JS](https://github.com/mamekudz/microXXL2JS) (gulp-mu-xxl2js)는 지원되는 C# 함수에서 편집용 TypeScript와 µJS2XXL용 주석이 있는 JavaScript를 생성합니다. 같은 계산을 브라우저와 다른 언어에서 재사용할 수 있습니다. TypeScript에서는 모두 number로 표시되는 int와 uint도 주석으로 구분합니다.

두 패키지를 같은 프로젝트에 설치합니다. C#에는 .NET 8 런타임이 필요합니다. 클래스는 Demo.cs로, 스크립트는 bridge.mjs로 저장합니다.

```sh
npm install --save-dev gulp-mu-xxl2js@0.1.2
```

```csharp
public static class Demo {
    public static double Twice(double value) => value * 2.0;
}
```

ConvertProject의 language는 csharp, cs, c#과 javascript, js, typescript, ts를 허용하며 대소문자를 구분하지 않습니다. 메모리에서 전달할 언어는 via에 javascript 또는 typescript로 지정합니다.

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

node bridge.mjs를 실행하고 PHP 8.4에서 php Demo.php를 실행합니다. 둘 다 7을 출력합니다. 생성된 JavaScript는 예제에서만 가져오므로 이 단계에서는 신뢰할 수 있는 코드를 사용하세요. wasm 대상은 나중에 빌드할 Rust 소스를 생성합니다.

아래 별칭은 via(JS/TS) 및 해당 출력 대상에도 사용할 수 있습니다. cs와 C#처럼 이름이 달라도 같은 대상은 한 번만 지정하세요.

```text
JavaScript  js, mjs, cjs, ecmascript     TypeScript  ts, mts, cts
C#          cs, csharp, c-sharp          C++         cpp, cc, cxx, cplusplus
Rust        rs, rustlang                 WebAssembly wasm
Java        java, .java                  Kotlin      kt, kts
Swift       swiftlang, .swift            PHP         php8, .php
Python      py, py3, python3             Go          golang, .go
```

#### 클래스 직접 전달

µXXL2JS 결과가 이미 있다면 생성자, 속성, 메서드를 포함한 지원 클래스 전체를 CompileXXL2JS에 전달할 수 있습니다. 예제를 counter.mjs로 저장합니다.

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

node counter.mjs는 Counter, Counter를 출력합니다. 각 결과의 classes[0].source에 PHP 또는 Swift 코드가 들어 있습니다. 지원되는 클래스 기능은 대상에 따라 다릅니다.

contract에는 표준 입력 언어 이름, 네이티브 타입과 기호가 포함됩니다. 전달할 때 타입 주석과 선언을 대조하므로 편집 시 주석을 보존하세요. number만으로는 사라진 정수 타입을 복원할 수 없습니다.

ProjectDiagnostic은 code, stage, sourceId를 제공합니다. locationBasis가 frontend이면 입력 분석기가 보고한 위치이며 declaration이면 원래 선언 이름의 위치입니다. 검색하려면 source를 전달하세요. 일치하는 선언이 없으면 위치가 생략될 수 있습니다.

#### 변환 전에 여러 파일 검사하기

코드를 check.mjs로 저장합니다. files에서 각 상대 경로에 소스 텍스트를 연결합니다. ./math.js를 가져오면 같은 디렉터리의 math.ts를 찾습니다. 별칭 없이 이름으로 가져오고 클래스와 함수 이름이 중복되지 않도록 합니다.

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

node check.mjs를 실행하면 php 2와 swift 2가 출력됩니다. 두 대상 모두 score와 twice를 받습니다. AnalyzeProject는 대상 프로그램을 컴파일하거나 실행하지 않고 메모리에서 생성기를 검사합니다. 실패하면 report.targets에 해당 대상별로 첫 번째 진단이 표시됩니다. ConvertProject를 사용하려면 모든 대상이 검사를 통과해야 합니다.

µXXL2JS 0.1.2는 C# 파일을 개별적으로 처리합니다. C# 파일 간 참조에는 프로젝트 전체에서 기호를 확인하는 projectFrontend 어댑터가 필요합니다. 언어 식별자는 gulp-mu-js2xxl/languages의 FrontendLanguages에서 확인할 수 있습니다. locationBasis가 expression이면 진단이 원본에서 정확히 대응하는 식을 가리킵니다.

DescribeNativeType은 Dictionary<string, int?[]> 등의 형식과 열거형을 설명합니다. 지원 범위는 생성기에 따라 다릅니다. PHP(64비트), Python, Kotlin, Go에서는 덧셈, 뺄셈, Math.imul, 비트 연산 및 시프트를 사용하는 간단한 int 및 uint 반환식을 지원합니다. 나눗셈은 이 범위에 포함되지 않습니다.

### 다운로드와 업데이트 제어

이 PackageSite 설정은 동시 요청을 두 개로 제한하고 암호화된 데이터를 최대 8 MB까지 캐시합니다. 브라우저가 데이터 절약 모드를 알리지 않으면 시작할 때 core.wasm을 미리 로드합니다.

```js
concurrency: 2, retries: 2, persistentBytes: 8 * 1024 * 1024,
preload: ["core.wasm"],
```

PreloadSite는 onProgress로 진행 상황을 알립니다. WatchSiteUpdates가 버전 변경을 알리면 재시작 전에 상태를 저장할 수 있습니다. previous에 검증된 매니페스트 해시를 전달하면 변경되지 않은 청크를 재사용할 수 있습니다.

### Swift의 오류 처리와 객체 상태

Swift 직접 출력은 try/catch/finally를 지원합니다. 예제는 중첩된 객체에서 점수를 읽습니다. 0은 그대로 유지하며 점수가 없거나 null인 경우에만 5를 사용합니다.

패키지를 설치한 빈 디렉터리에 다음 코드를 score.mjs로 저장하세요. Node.js가 Swift 파일을 작성하고 Swift 컴파일러가 실행 파일을 생성합니다.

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

터미널에서 다음 명령을 실행하세요. 그런 다음 player를 { score: 0 } 또는 { score: -3 }으로 바꾸고 세 단계를 반복하세요. 결과는 각각 0과 −1입니다.

```sh
node score.mjs
swiftc MuScalar.swift Score.swift main.swift -o score
./score
```

프로그램은 5를 출력합니다. mu_ScoreThrowing은 처리되지 않은 오류를 MuJSException으로 Swift에 전달합니다. value 속성에 원래 값이 들어 있습니다. mu_Score에서는 처리되지 않은 오류가 프로세스를 종료합니다.

저장소에서 npm run verify:swift-exceptions를 실행하면 JavaScript와 네이티브 Swift 결과를 비교합니다. npm run verify:swift-xxl2js는 TypeScript 및 JavaScript를 거치는 C# 통합도 확인합니다. Apple 기기는 별도로 테스트해야 합니다.

### 문서화 및 개발

- [한국어 설명서 (PDF)](https://github.com/mamekudz/microJS2XXL/blob/main/docs/microJS2XXL-ko.pdf)
- [릴리스 노트 및 마이그레이션 세부 정보](https://github.com/mamekudz/microJS2XXL/blob/main/RELEASE-NOTES.md)
- [전체 버전 내역](https://github.com/mamekudz/microJS2XXL/blob/main/RELEASES.json) · [GitHub 출시](https://github.com/mamekudz/microJS2XXL/releases)
- [프로젝트 초기화 및 컴파일러 요구사항](https://github.com/mamekudz/microJS2XXL/blob/main/dev/PROJECT-INIT.md)

저장소 작업 복사본에서 `npm run project:init`는 npm 종속성을 설치하고 WSL을 통해 Windows에서 Ubuntu 24.04 x86_64용 지정된 기본 Swift/Rust/Go 도구 체인을 다시 로드합니다. `npm run project:doctor`는 이 상태를 확인합니다. 추가 언어 대상에는 추가 컴파일러가 필요합니다. 이러한 작업은 저장소 개발의 일부이며 모든 npm 사용자의 설치 요구 사항은 아닙니다.

저장소에는 초기화, 예제 및 문서화를 위한 Gulp 작업이 포함되어 있습니다. `npm test`가 테스트를 실행합니다. `npm run verify:targets`는 필수 컴파일러가 설치되면 모국어 대상을 비교합니다. 통과한 변환기 테스트는 전체 응용 프로그램 또는 게임 승인을 대체하지 않습니다.

### 라이센스

MIT. 저작권 © 2026 Meinolf Amekudzi. [라이센스](https://github.com/mamekudz/microJS2XXL/blob/main/LICENSE)를 참조하세요. 타사 프로그램 및 자산을 변환하거나 패키징해도 해당 라이선스는 변경되지 않습니다.
