// Executable examples shared by documentation verification and handbook authoring.
export const examples = {
    csharp: `import { ConvertMethodSource } from "gulp-mu-js2xxl";
const source = "function(/*#double*/value)/*#double*/" +
    "{ return value * 2; }";
console.log(ConvertMethodSource("Scale", source));`,
    wasmBuild: `import { ConvertMethodSource } from "gulp-mu-js2xxl";
import { writeFile } from "node:fs/promises";
const source = "function(/*#double*/value)/*#double*/" +
    "{ return value * 2; }";
await writeFile("module.rs",
    ConvertMethodSource("Scale", source, { target: "wasm" }));`,
    wasmRun: `import { readFile } from "node:fs/promises";
const { instance } = await WebAssembly.instantiate(
    await readFile("module.wasm"), {});
console.log(instance.exports.mu_Scale(3)); // 6`,
    swift: `import { ConvertMethodSource, SwiftRuntimeSource }
    from "gulp-mu-js2xxl";
import { readFile, writeFile } from "node:fs/promises";
const source = "function(/*#double*/value)/*#double*/" +
    "{ return value * 2; }";
const runtime = await readFile(SwiftRuntimeSource, "utf8");
const method = ConvertMethodSource("Scale", source, { target: "swift" });
await writeFile("Scale.swift", runtime + "\\n" + method +
    "\\nprint(mu_Scale(3))\\n");`,
    encryption: `import { GenerateKey, EncryptBytes, DecryptBytes }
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
}`,
    plaintext: `import { LoadBytes } from "gulp-mu-js2xxl/browser";
const file = new File(['{"name":"User room"}'], "room.json",
    { type: "application/json" });
const result = await LoadBytes(file, { policy: "allow-plaintext" });
console.log(result.authenticated); // false
console.log(JSON.parse(new TextDecoder().decode(result.bytes)).name);
// User room`
};
