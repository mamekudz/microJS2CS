## 한국어

µJS2XXL는 주석이 달린 JavaScript 메서드와 클래스를 다른 언어용 소스 코드로 변환합니다. 명시적인 유형 사양과 문서화된 언어 경계가 있는 공유 애플리케이션 논리에 적합합니다. 전체 브라우저 애플리케이션은 자동으로 이식되지 않습니다. DOM, 그래픽, 오디오 또는 네트워크 API 교체품은 포함되어 있지 않습니다.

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
| Swift | Swift 런타임으로 직접 소스 코드 출력; 또는 C-ABI |를 통한 기본 Rust 연결 |
| Kotlin | 생성된 Java에 대한 JVM 외관; 직접 Kotlin 출력 없음 |
| Python | ctypes를 통한 기본 Rust 연결; 직접 Python 출력 없음 |
| Go | cgo를 통한 기본 Rust 연결; 직접 Go 출력 없음 |
| TypeScript | 공개 API에 대한 유형 선언; TypeScript에 대한 입력 프런트엔드 없음 |

구문과 의미는 대상에 따라 다양한 수준으로 지원됩니다. [대상 매트릭스](https://github.com/mamekudz/microJS2XXL/blob/main/TARGETS.json) 및 [변환기 가이드](https://github.com/mamekudz/microJS2XXL/tree/main/docs/compiler)가 관련됩니다. 직접 Swift 출력에는 클래스, 클로저, 컬렉션 및 제한된 UTF-16-RegExp 엔진이 포함됩니다. 확장된 RegExp 기능 및 Apple 장치 승인의 제한은 [Swift-RegExp 계약](https://github.com/mamekudz/microJS2XXL/blob/main/docs/compiler/swift-regexp-018.de-DE.md)에 설명되어 있습니다.

### 파일 패키징 및 브라우저 로더

파일 암호화 및 변환은 별도의 API입니다. `/package`, `/node` 및 `/browser` 항목을 사용하면 인증된 패키징과 WASM 모듈 및 자산과 같은 임의 바이트의 로드가 가능합니다. 암호화되지 않은 사용자 파일은 명시적 로더 규칙을 통해 허용될 수 있습니다. 암호화는 브라우저에서 사용되는 코드나 자산에 대한 완전한 복사 방지 기능을 제공하지 않습니다.

자세한 내용은 [패키징 API 및 파일 형식 계약](https://github.com/mamekudz/microJS2XXL/blob/main/docs/compiler/encrypted-packages.de-DE.md)에서 확인할 수 있습니다.

### 문서화 및 개발

- [한국어 설명서 (PDF)](https://github.com/mamekudz/microJS2XXL/blob/main/docs/microJS2XXL-ko.pdf)
- [릴리스 노트 및 마이그레이션 세부 정보](https://github.com/mamekudz/microJS2XXL/blob/main/RELEASE-NOTES.md)
- [전체 버전 내역](https://github.com/mamekudz/microJS2XXL/blob/main/RELEASES.json) · [GitHub 출시](https://github.com/mamekudz/microJS2XXL/releases)
- [프로젝트 초기화 및 컴파일러 요구사항](https://github.com/mamekudz/microJS2XXL/blob/main/dev/PROJECT-INIT.md)

저장소 작업 복사본에서 `npm run project:init`는 npm 종속성을 설치하고 WSL을 통해 Windows에서 Ubuntu 24.04 x86_64용 지정된 기본 Swift/Rust/Go 도구 체인을 다시 로드합니다. `npm run project:doctor`는 이 상태를 확인합니다. 추가 언어 대상에는 추가 컴파일러가 필요합니다. 이러한 작업은 저장소 개발의 일부이며 모든 npm 사용자의 설치 요구 사항은 아닙니다.

저장소에는 초기화, 예제 및 문서화를 위한 Gulp 작업이 포함되어 있습니다. `npm test`가 테스트를 실행합니다. `npm run verify:targets`는 필수 컴파일러가 설치되면 모국어 대상을 비교합니다. 통과한 변환기 테스트는 전체 응용 프로그램 또는 게임 승인을 대체하지 않습니다.

### 라이센스

MIT. 저작권 © 2026 Meinolf Amekudzi. [라이센스](https://github.com/mamekudz/microJS2XXL/blob/main/LICENSE)를 참조하세요. 타사 프로그램 및 자산을 변환하거나 패키징해도 해당 라이선스는 변경되지 않습니다.
