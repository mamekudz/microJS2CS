import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { mkdtemp, mkdir, writeFile, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DownloadVerified, ParseOptions } from '../dev/project-init.mjs';
import { MirrorProject } from '../tools/nasbu/Mirror.mjs';

const bytes = Buffer.from('toolchain fixture');
const entry = { file: 'fixture.tar', url: 'https://example.invalid/fixture.tar', sha256: createHash('sha256').update(bytes).digest('hex') };

test('init rejects conflicting and unknown switches', () => {
    assert.deepEqual(ParseOptions([]), { check: false, npm: true, toolchains: true });
    assert.deepEqual(ParseOptions(['--check', '--npm-only']), { check: true, npm: true, toolchains: false });
    assert.throws(() => ParseOptions(['--npm-only', '--toolchains-only']));
    assert.throws(() => ParseOptions(['--unknown']));
});

test('download verifies bytes, reuses cache and rejects corrupted cache', async () => {
    const root = await mkdtemp(join(tmpdir(), 'js2xxl-init-'));
    try {
        let calls = 0;
        const fetch = async () => { calls++; return new Response(bytes); };
        const path = await DownloadVerified(entry, root, fetch);
        assert.deepEqual(await readFile(path), bytes);
        await DownloadVerified(entry, root, fetch);
        assert.equal(calls, 1);
        await writeFile(path, 'corrupted');
        await assert.rejects(DownloadVerified(entry, root, fetch), /checksum mismatch/);
        assert.equal(calls, 1);
    } finally { await rm(root, { recursive: true, force: true }); }
});

test('failed or corrupt downloads leave no archive or partial file', async () => {
    const root = await mkdtemp(join(tmpdir(), 'js2xxl-init-'));
    try {
        await assert.rejects(DownloadVerified(entry, root, async () => new Response('bad')), /checksum mismatch/);
        await assert.rejects(DownloadVerified(entry, root, async () => new Response('', { status: 503 })), /HTTP 503/);
        await assert.rejects(DownloadVerified(entry, root, async () => { throw Error('offline'); }), /offline/);
        assert.deepEqual(await readdir(root), []);
        await assert.rejects(DownloadVerified({ ...entry, file: '../escape' }, root), /Invalid/);
    } finally { await rm(root, { recursive: true, force: true }); }
});

test('NAS policy excludes generated build and dependencies but preserves source/private/Git data', async () => {
    const root = await mkdtemp(join(tmpdir(), 'js2xxl-nas-policy-'));
    try {
        const source = join(root, 'project'), basePath = join(root, 'mirror');
        await mkdir(basePath);
        for (const [file, text] of Object.entries({ 'build/toolchains014/archive': 'generated', 'build/report.json': '{}', 'node_modules/pkg/index.js': 'dependency', '.microgulp/project-controls.json': 'runtime', '.microgulp/control-session.json': 'runtime', '.microgulp/parameters.json': 'runtime', 'src/index.mjs': 'source', 'docs/ai/evidence/report.json': '{}', '.git/config': 'git' })) {
            const path = join(source, file);
            await mkdir(join(path, '..'), { recursive: true });
            await writeFile(path, text);
        }
        const policy = JSON.parse(await readFile(new URL('../tools/nasbu/policy.json', import.meta.url)));
        await writeFile(join(source, 'gulp-mu-js2xxl-0.18.0.tgz'), 'generated package');
        const result = await MirrorProject({ source, basePath, ...policy,
            progress: () => writeFileSync(join(source, '.microgulp/project-controls.json'), String(Date.now())) });
        assert.equal(result.files, 3);
        await assert.rejects(readFile(join(basePath, 'project/gulp-mu-js2xxl-0.18.0.tgz')), { code: 'ENOENT' });
        const target = join(basePath, 'project');
        assert.equal(await readFile(join(target, 'src/index.mjs'), 'utf8'), 'source');
        await assert.rejects(readFile(join(target, '.microgulp/project-controls.json')), { code: 'ENOENT' });
        await assert.rejects(readFile(join(target, 'build/report.json')), { code: 'ENOENT' });
        await mkdir(join(target, 'build'));
        await writeFile(join(target, 'build/old.bin'), 'old generated data');
        const preview = await MirrorProject({ source, basePath, ...policy, dryRun: true });
        assert.equal(preview.deleted, 2);
        assert.equal(await readFile(join(target, 'build/old.bin'), 'utf8'), 'old generated data');
        await MirrorProject({ source, basePath, ...policy });
        await assert.rejects(readFile(join(target, 'build/old.bin')), { code: 'ENOENT' });
        assert.equal(await readFile(join(target, 'docs/ai/evidence/report.json'), 'utf8'), '{}');
        let changed = false;
        await assert.rejects(MirrorProject({ source, basePath, ...policy, progress: () => {
            if (!changed) { changed = true; writeFileSync(join(source, 'src/index.mjs'), 'changed during backup'); }
        } }), /nas-source-changed/);
    } finally { await rm(root, { recursive: true, force: true }); }
});
