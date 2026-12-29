import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawn } from "node:child_process";
import { GenerateKey, EncryptBytes, DecryptBytes } from "../src/package/index.mjs";

// Dedicated headless profile, loopback-only fixtures, no user browser session.
const executable = process.env.MU_TEST_BROWSER || "C:/Program Files/Google/Chrome/Application/chrome.exe";
const profile = await mkdtemp(join(tmpdir(), "mu-package-browser-"));
const key = GenerateKey();
const metadata = { keyId: "fixture", packageId: "empty-wasm", release: "test", contentType: "application/wasm" };
const wasm = new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0]);
const packed = await EncryptBytes(wasm, { key, metadata });
const server = createServer(async (request, response) => {
    try {
        if (request.url === "/") { response.setHeader("content-type", "text/html"); response.end("<!doctype html><title>Package verification</title>"); }
        else if (request.url === "/fixture") { response.setHeader("content-type", "application/vnd.mu-js2xxl.encrypted"); response.end(packed); }
        else if (["/index.mjs", "/browser.mjs"].includes(request.url)) {
            response.setHeader("content-type", "text/javascript");
            response.end(await readFile(new URL("../src/package" + request.url, import.meta.url)));
        } else { response.statusCode = 404; response.end(); }
    } catch { response.statusCode = 500; response.end(); }
});
await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
const browser = spawn(executable, ["--headless=new", "--disable-gpu", "--no-first-run", "--disable-background-networking",
    "--remote-debugging-port=0", "--user-data-dir=" + profile, "about:blank"], { windowsHide: true, stdio: "ignore" });
let socket;
let launchError;
browser.on("error", error => { launchError = error; });
try {
    let port;
    for (let i = 0; i < 100; i++) {
        if (launchError) throw launchError;
        try { port = Number((await readFile(join(profile, "DevToolsActivePort"), "utf8")).split("\n")[0]); break; } catch {}
        await new Promise(resolve => setTimeout(resolve, 100));
    }
    assert.ok(port, "Browser debugging endpoint unavailable");
    const tabs = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
    socket = new WebSocket(tabs.find(tab => tab.type === "page").webSocketDebuggerUrl);
    await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
    let serial = 0;
    const pending = new Map();
    socket.onmessage = event => {
        const message = JSON.parse(event.data), item = pending.get(message.id);
        if (item) { pending.delete(message.id); clearTimeout(item.timer); message.error ? item.reject(message.error) : item.resolve(message.result); }
    };
    const call = (method, params = {}) => new Promise((resolve, reject) => {
        const id = ++serial;
        const timer = setTimeout(() => { pending.delete(id); reject(Error("Browser command timeout: " + method)); }, 15000);
        pending.set(id, { resolve, reject, timer }); socket.send(JSON.stringify({ id, method, params }));
    });
    const origin = `http://127.0.0.1:${server.address().port}`;
    await call("Page.navigate", { url: origin });
    let loaded = false;
    for (let i = 0; i < 100; i++) {
        const check = await call("Runtime.evaluate", { expression: `location.origin === ${JSON.stringify(origin)} && document.readyState === 'complete'`, returnByValue: true });
        if (check.result.value) { loaded = true; break; }
        await new Promise(resolve => setTimeout(resolve, 50));
    }
    assert.ok(loaded);
    const result = await call("Runtime.evaluate", { awaitPromise: true, returnByValue: true, expression: `(async () => {
        const {LoadBytes} = await import('/browser.mjs');
        const {EncryptBytes} = await import('/index.mjs');
        const key = new Uint8Array(${JSON.stringify([...key])});
        const metadata = ${JSON.stringify(metadata)};
        const module = await LoadBytes('/fixture', {key, expected: metadata});
        await WebAssembly.instantiate(module.bytes, {});
        const file = await LoadBytes(new File([new Uint8Array([4,5])], 'level.bin'), {policy:'allow-plaintext'});
        if (file.authenticated || file.bytes[0] !== 4) throw Error('Plaintext policy');
        const damaged = new Uint8Array(await (await fetch('/fixture')).arrayBuffer()); damaged[damaged.length-1] ^= 1;
        let rejected = false;
        try { await LoadBytes(damaged, {key, policy:'allow-plaintext'}); } catch(error) { rejected = error.code === 'AUTHENTICATION_FAILED'; }
        if (!rejected) throw Error('Authentication failure was not enforced');
        const bytes = await EncryptBytes(module.bytes, {key, metadata});
        return {browser:navigator.userAgent, package:[...bytes], tests:4};
    })()` });
    assert.ok(!result.exceptionDetails, JSON.stringify(result.exceptionDetails));
    const value = result.result.value;
    assert.deepEqual((await DecryptBytes(new Uint8Array(value.package), { key, expected: metadata })).bytes, wasm);
    console.log(JSON.stringify({ browser: value.browser, checks: value.tests + 1, passed: true }));
    await call("Browser.close");
} finally {
    key.fill(0);
    socket?.close();
    if (browser.exitCode === null) browser.kill();
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
    // Chromium subprocesses can hold profile files briefly after shutdown.
    await rm(profile, { recursive: true, force: true, maxRetries: 20, retryDelay: 100 });
}
