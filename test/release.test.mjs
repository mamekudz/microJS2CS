import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("package and lockfile versions match the authoritative release", async () => {
    const Read = async (_file) => JSON.parse(await readFile(new URL("../" + _file, import.meta.url), "utf8"));
    const { releases: [release] } = await Read("RELEASES.json");
    const version = [release.main, release.minor, release.revision].join(".");
    const pkg = await Read("package.json");
    const lock = await Read("package-lock.json");
    assert.equal(pkg.version, version);
    assert.equal(lock.version, version);
    assert.equal(lock.packages[""].version, version);
});
