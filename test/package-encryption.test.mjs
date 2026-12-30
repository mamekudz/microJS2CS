import test from "node:test";
import assert from "node:assert/strict";
import { createDecipheriv, hkdfSync, randomBytes } from "node:crypto";
import { gzipSync } from "node:zlib";
import { createServer } from "node:http";
import { once } from "node:events";
import { mkdtemp, readFile, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { GenerateKey, ImportKey, EncryptBytes, DecryptBytes, InspectPackage, IsEncryptedPackage,
    PACKAGE_MIME_TYPE } from "gulp-mu-js2xxl/package";
import { LoadBytes } from "gulp-mu-js2xxl/browser";
import { EncryptFile, DecryptFile } from "gulp-mu-js2xxl/node";

const metadata = { keyId: "test-key", packageId: "sample", release: "1", contentType: "application/octet-stream" };
const options = () => ({ key: GenerateKey(), metadata });
const code = expected => error => error.code === expected;

test("gzip Content-Length measures the wire representation, including real Fetch decoding", async () => {
    const config = options(), plain = randomBytes(16 * 1024 * 1024);
    const packed = await EncryptBytes(plain, config), gzip = gzipSync(packed);
    assert.ok(gzip.length > plain.length + 60 + 4096 + 16);
    const headers = { "content-encoding": "gzip", "content-length": String(gzip.length), "content-type": PACKAGE_MIME_TYPE };
    const loaded = await LoadBytes(new Response(packed, { headers }), { key: config.key, expected: metadata, maxBytes: plain.length });
    assert.deepEqual(loaded.bytes, new Uint8Array(plain));
    const server = createServer((request, response) => { response.writeHead(200, headers); response.end(gzip); });
    server.listen(0, "127.0.0.1"); await once(server, "listening");
    try {
        const actual = await LoadBytes(`http://127.0.0.1:${server.address().port}/package`, { key: config.key, expected: metadata, maxBytes: plain.length });
        assert.deepEqual(actual.bytes, new Uint8Array(plain));
    } finally { server.closeAllConnections(); await new Promise(resolve => server.close(resolve)); }
});

test("encoded responses retain stream, plaintext, authentication and context boundaries", async () => {
    for (const encoding of ["gzip", "br", "GZip, br"]) {
        let cancelled = false;
        const response = new Response(new ReadableStream({ pull(c) { c.enqueue(new Uint8Array(5000)); }, cancel() { cancelled = true; } }),
            { headers: { "content-encoding": encoding, "content-length": "1" } });
        await assert.rejects(LoadBytes(response, { maxBytes: 1 }), code("SIZE_LIMIT"));
        assert.equal(cancelled, true);
    }
    const config = options(), packed = await EncryptBytes(new Uint8Array([7, 8]), config);
    const response = bytes => new Response(bytes, { headers: { "content-encoding": "gzip", "content-length": "9999999999" } });
    await assert.rejects(LoadBytes(response(packed), { key: config.key, maxBytes: 1 }), code("SIZE_LIMIT"));
    await assert.rejects(LoadBytes(response(packed), { key: config.key, expected: { release: "wrong" } }), code("CONTEXT_MISMATCH"));
    const damaged = packed.slice(); damaged[damaged.length - 1] ^= 1;
    await assert.rejects(LoadBytes(response(damaged), { key: config.key, policy: "allow-plaintext" }), code("AUTHENTICATION_FAILED"));
    await assert.rejects(LoadBytes(response(new Uint8Array([1, 2])), { policy: "allow-plaintext", maxBytes: 1 }), code("SIZE_LIMIT"));
    assert.equal((await LoadBytes(response(new Uint8Array([1])), { policy: "allow-plaintext", maxBytes: 1 })).authenticated, false);
    await assert.rejects(LoadBytes(response(new Uint8Array([1]))), code("ENCRYPTED_PACKAGE_REQUIRED"));
    const controller = new AbortController(); let cancelled = false;
    const pending = LoadBytes(new Response(new ReadableStream({ cancel() { cancelled = true; } }), { headers: { "content-encoding": "gzip" } }), { signal: controller.signal });
    controller.abort(); await assert.rejects(pending, { name: "AbortError" }); assert.equal(cancelled, true);
    await assert.rejects(LoadBytes(new Response(null, { status: 403, headers: { "content-encoding": "gzip" } })), code("HTTP_ERROR"));
    for (const encoding of ["identity", "IDENTITY, identity"])
        await assert.rejects(LoadBytes(new Response(packed, { headers: { "content-encoding": encoding, "content-length": "9999999999" } })), code("SIZE_LIMIT"));
    await assert.rejects(LoadBytes(new Response(packed, { headers: { "content-encoding": "gzip", "content-length": "invalid" } })), code("SIZE_LIMIT"));
});

test("arbitrary bytes, empty files, typed subviews and imported keys round trip", async () => {
    const config = options();
    const imported = await ImportKey(config.key);
    assert.equal(imported.extractable, false);
    for (const input of [new Uint8Array(), Uint8Array.from({ length: 65537 }, (_, i) => i % 256),
        new DataView(new Uint8Array([9, 1, 2, 8]).buffer, 1, 2)]) {
        const packed = await EncryptBytes(input, config);
        const restored = await DecryptBytes(packed, { key: imported, expected: metadata });
        assert.deepEqual(restored.bytes, new Uint8Array(input.buffer, input.byteOffset, input.byteLength));
        assert.equal(restored.authenticated, true);
        assert.equal(InspectPackage(packed).authenticated, false);
        assert.equal(IsEncryptedPackage(packed), true);
    }
});

test("independent Node crypto implementation decrypts the specified wire format", async () => {
    const config = options();
    const plain = new TextEncoder().encode("Independent interoperability check");
    const packed = await EncryptBytes(plain, config);
    const headerLength = 60 + new DataView(packed.buffer).getUint16(10);
    const key = hkdfSync("sha256", config.key, packed.subarray(16, 48),
        new TextEncoder().encode("mu-js2xxl/package/v1/aes-256-gcm"), 32);
    const decipher = createDecipheriv("aes-256-gcm", key, packed.subarray(48, 60));
    decipher.setAAD(packed.subarray(0, headerLength));
    decipher.setAuthTag(packed.subarray(-16));
    assert.deepEqual(Buffer.concat([decipher.update(packed.subarray(headerLength, -16)), decipher.final()]), Buffer.from(plain));
});

test("fresh salts and IVs, strict framing and header authentication", async () => {
    const config = options();
    const first = await EncryptBytes(new Uint8Array([1, 2, 3]), config);
    const second = await EncryptBytes(new Uint8Array([1, 2, 3]), config);
    assert.notDeepEqual(first.subarray(16, 60), second.subarray(16, 60));
    for (const offset of [16, 48, first.length - 17, first.length - 1]) {
        const changed = first.slice(); changed[offset] ^= 1;
        await assert.rejects(DecryptBytes(changed, config), code("AUTHENTICATION_FAILED"));
    }
    const changed = first.slice();
    const text = new TextDecoder().decode(changed.subarray(60));
    changed[60 + text.indexOf("sample")] = "S".charCodeAt(0);
    await assert.rejects(DecryptBytes(changed, config), code("AUTHENTICATION_FAILED"));
    await assert.rejects(DecryptBytes(first, { key: GenerateKey() }), code("AUTHENTICATION_FAILED"));
    await assert.rejects(DecryptBytes(first, { key: config.key, expected: { release: "2" } }), code("CONTEXT_MISMATCH"));
    await assert.rejects(DecryptBytes(first.subarray(0, -1), config), code("INVALID_PACKAGE"));
    await assert.rejects(DecryptBytes(new Uint8Array([...first, 0]), config), code("INVALID_PACKAGE"));
    for (const [offset, expected] of [[8, "UNSUPPORTED_VERSION"], [9, "UNSUPPORTED_ALGORITHM"]]) {
        const invalid = first.slice(); invalid[offset] = 99;
        assert.throws(() => InspectPackage(invalid), code(expected));
    }
});

test("plaintext opt-in never masks authentication failures or an encrypted MIME declaration", async () => {
    const config = options();
    const plain = new Uint8Array([1, 2]);
    await assert.rejects(LoadBytes(plain), code("ENCRYPTED_PACKAGE_REQUIRED"));
    assert.equal((await LoadBytes(plain, { policy: "allow-plaintext" })).authenticated, false);
    assert.equal((await LoadBytes(new Blob([plain]), { policy: "allow-plaintext" })).encrypted, false);
    await assert.rejects(LoadBytes(new Response(plain, { headers: { "content-type": PACKAGE_MIME_TYPE } }),
        { policy: "allow-plaintext" }), code("ENCRYPTED_PACKAGE_REQUIRED"));
    const packed = await EncryptBytes(plain, config);
    let calls = 0;
    const loaded = await LoadBytes(new Response(packed), { expected: metadata, resolveKey(id, info) {
        calls++; assert.equal(id, metadata.keyId); assert.equal(info.authenticated, false); return config.key;
    } });
    assert.equal(calls, 1); assert.deepEqual(loaded.bytes, plain);
    await assert.rejects(LoadBytes(packed), code("KEY_REQUIRED"));
    packed[packed.length - 1] ^= 1;
    await assert.rejects(LoadBytes(packed, { policy: "allow-plaintext", key: config.key }), code("AUTHENTICATION_FAILED"));
});

test("bounded streaming, cancellation, HTTP errors and caller input snapshots", async () => {
    let cancelled = false;
    const response = new Response(new ReadableStream({ pull(controller) { controller.enqueue(new Uint8Array(5000)); },
        cancel() { cancelled = true; } }));
    await assert.rejects(LoadBytes(response, { maxBytes: 1 }), code("SIZE_LIMIT"));
    assert.equal(cancelled, true);
    await assert.rejects(LoadBytes(new Response(null, { status: 403 })), code("HTTP_ERROR"));
    const controller = new AbortController(); controller.abort();
    await assert.rejects(LoadBytes(new Uint8Array(), { signal: controller.signal }), { name: "AbortError" });
    const config = options();
    const packed = await EncryptBytes(new Uint8Array([7]), config);
    const result = await LoadBytes(packed, { resolveKey() { packed.fill(0); return config.key; } });
    assert.deepEqual(result.bytes, new Uint8Array([7]));
    await assert.rejects(EncryptBytes(new Uint8Array(2), { ...config, maxBytes: 1 }), code("SIZE_LIMIT"));
    await assert.rejects(ImportKey(new Uint8Array(31)), code("INVALID_KEY"));
    await assert.rejects(EncryptBytes(new Uint8Array(), { ...config, metadata: { ...metadata, url: "unused" } }), code("INVALID_METADATA"));
});

test("file adapters preserve originals, refuse overwrites and do not write failed decryptions", async () => {
    const root = await mkdtemp(join(tmpdir(), "mu-package-test-"));
    try {
        const input = join(root, "input"), output = join(root, "encrypted"), restored = join(root, "restored");
        const plain = Buffer.from([0, 255, 7]); const config = options();
        await writeFile(input, plain);
        await EncryptFile(input, output, config);
        await assert.rejects(EncryptFile(input, output, config), { code: "EEXIST" });
        await assert.rejects(DecryptFile(output, restored, { key: GenerateKey() }), code("AUTHENTICATION_FAILED"));
        await assert.rejects(readFile(restored), { code: "ENOENT" });
        await DecryptFile(output, restored, config);
        assert.deepEqual(await readFile(restored), plain); assert.deepEqual(await readFile(input), plain);
    } finally { await rm(root, { recursive: true, force: true }); }
});

test("preflight limits avoid key resolution, resolver errors propagate and pending reads abort", async () => {
    const config = options();
    const packed = await EncryptBytes(new Uint8Array(10), config);
    let resolved = false;
    await assert.rejects(LoadBytes(packed, { maxBytes: 9, resolveKey() { resolved = true; return config.key; } }), code("SIZE_LIMIT"));
    assert.equal(resolved, false);
    const denied = new Error("Access denied");
    await assert.rejects(LoadBytes(packed, { resolveKey() { throw denied; } }), error => error === denied);
    const controller = new AbortController();
    let cancelled = false;
    const response = new Response(new ReadableStream({ cancel() { cancelled = true; } }));
    const pending = LoadBytes(response, { signal: controller.signal });
    controller.abort();
    await assert.rejects(pending, { name: "AbortError" });
    assert.equal(cancelled, true);
    await assert.rejects(LoadBytes(new Response(packed, { headers: { "content-length": "9999999999" } })), code("SIZE_LIMIT"));
    const empty = await EncryptBytes(new Uint8Array(), { ...config, maxBytes: 0 });
    assert.equal((await DecryptBytes(empty, { key: config.key, maxBytes: 0 })).bytes.length, 0);
});
