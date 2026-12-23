import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, mkdtempSync, writeFileSync, rmSync, mkdirSync, existsSync, readdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join, dirname} from 'node:path';
import {spawnSync} from 'node:child_process';
import {ValidateMetadata, ValidateEntries, ReadArchive} from './check-package.mjs';
const root = new URL('../../', import.meta.url);
const read = name => JSON.parse(readFileSync(new URL(name, root), 'utf8'));
const manifest = read('package.json'), releases = read('RELEASES.json'), compatibility = read('COMPATIBILITY.json');

test('current metadata retains legacy history fields and exact evidence', () => {
    ValidateMetadata(manifest, releases, compatibility);
});
test('wrong package/version, empty notes, malformed beta and duplicate releases fail', () => {
    for (const mutate of [r => r.package = 'other', r => r.releases[0].revision++, r => r.releases[0].info = [], r => r.releases[0].beta = 'false', r => r.releases.push(r.releases[0])]) {
        const changed = structuredClone(releases); mutate(changed);
        assert.throws(() => ValidateMetadata(manifest, changed, compatibility));
    }
});
test('version ranges and missing artifact evidence never count as a tested combination', () => {
    for (const mutate of [c => c.combinations[0].packages['gulp-mu-vary'] = '^0.3.1', c => delete c.artifacts['gulp-mu-vary@0.3.1']]) {
        const changed = structuredClone(compatibility); mutate(changed);
        assert.throws(() => ValidateMetadata(manifest, releases, changed));
    }
});
test('missing release file in an archive fails despite a valid source file', () => {
    assert.throws(() => ValidateEntries(new Map([['package/package.json', Buffer.from(JSON.stringify(manifest))]]), '.'), /Archive missing RELEASES/);
});
test('stale archived release content fails even with matching package/version', () => {
    const directory = mkdtempSync(join(tmpdir(), 'mu-release-regression-'));
    try {
        const entries = new Map();
        for (const name of ['package.json', 'RELEASES.json', 'COMPATIBILITY.json', 'RELEASE-NOTES.md']) {
            const bytes = readFileSync(new URL(name, root)); writeFileSync(join(directory, name), bytes); entries.set('package/' + name, bytes);
        }
        ValidateEntries(entries, directory);
        const changed = structuredClone(releases); changed.releases[0].info.push('Stale archive<context="release info"/>');
        entries.set('package/RELEASES.json', Buffer.from(JSON.stringify(changed)));
        assert.throws(() => ValidateEntries(entries, directory), /Stale archived/);
    } finally { rmSync(directory, {recursive:true, force:true}); }
});
test('non-gzip input is rejected rather than mistaken for an empty archive', () => {
    assert.throws(() => ReadArchive(new URL('../../package.json', import.meta.url)));
});

test('real npm dry-run succeeds with notes and blocks when the allowlist omits them', () => {
    const npm = [process.env.npm_execpath, join(dirname(process.execPath), 'node_modules/npm/bin/npm-cli.js'), '/usr/share/nodejs/npm/bin/npm-cli.js'].find(path => path && existsSync(path));
    assert.ok(npm, 'npm CLI is required for the packaging regression');
    const directory = mkdtempSync(join(tmpdir(), 'mu-release-lifecycle-'));
    try {
        for (const name of ['RELEASES.json', 'COMPATIBILITY.json', 'RELEASE-NOTES.md']) writeFileSync(join(directory, name), readFileSync(new URL(name, root)));
        mkdirSync(join(directory, 'release-tools'));
        writeFileSync(join(directory, 'release-tools/check-package.mjs'), readFileSync(new URL('./check-package.mjs', import.meta.url)));
        const fixture = {name:manifest.name, version:manifest.version, files:['RELEASES.json','COMPATIBILITY.json','RELEASE-NOTES.md','release-tools'], scripts:{prepack:'node release-tools/check-package.mjs'}};
        const run = () => spawnSync(process.execPath, [npm, 'pack', '--dry-run', '--json'], {cwd:directory, encoding:'utf8', windowsHide:true});
        writeFileSync(join(directory, 'package.json'), JSON.stringify(fixture));
        let result = run(); assert.equal(result.status, 0, result.stdout + result.stderr);
        assert.ok(!readdirSync(directory).some(name => name.endsWith('.tgz')), 'Dry run must not leave an archive in the project');
        fixture.files = fixture.files.filter(name => name !== 'RELEASES.json');
        writeFileSync(join(directory, 'package.json'), JSON.stringify(fixture));
        result = run(); assert.notEqual(result.status, 0);
        assert.match(result.stdout + result.stderr, /Archive missing RELEASES.json/);
    } finally { rmSync(directory, {recursive:true, force:true}); }
});

test('all entries enforce ordered fields, calendar dates and note suffixes', () => {
    for (const edit of [
        r => r.status = 'prepared', r => r.migration = {}, r => delete r.date,
        r => { const beta = r.beta; delete r.beta; r.beta = beta; },
        r => r.info = ['Missing tag'], r => r.info = ['<context="release info"/>'],
        r => r.info = ['Note<context="release note"/>'], r => r.main = '1',
        ...[null, '', '2026-02-29 12:00', '2026-12-22 24:00', '2026-12-22 19:38Z',
            '2026-12-22T19:38', '2026-12-22 19:38:00', '2026-12-22'].map(value => r => r.date = value)
    ]) {
        const copy = structuredClone(releases);
        edit(copy.releases.at(-1));
        assert.throws(() => ValidateMetadata(manifest, copy, compatibility));
    }
    const reversed = structuredClone(releases);
    [reversed.releases[1], reversed.releases[2]] = [reversed.releases[2], reversed.releases[1]];
    assert.throws(() => ValidateMetadata(manifest, reversed, compatibility));
});

test('winter and summer inputs yield GMT in different host time zones', () => {
    for (const TZ of ['UTC', 'Europe/Berlin', 'America/New_York']) {
        const script = "import {FormatGMT} from '" + new URL('./check-package.mjs', import.meta.url).href +
            "'; console.log(FormatGMT(new Date('2026-12-22T20:38:00+01:00')), FormatGMT(new Date('2026-07-01T01:15:00+02:00')))";
        const result = spawnSync(process.execPath, ['--input-type=module', '-e', script], {env:{...process.env, TZ}, encoding:'utf8'});
        assert.equal(result.status, 0, result.stderr);
        assert.equal(result.stdout.trim(), '2026-12-22 19:38 2026-06-30 23:15');
    }
});
