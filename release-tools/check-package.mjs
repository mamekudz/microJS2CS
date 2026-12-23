import assert from 'node:assert/strict';
import {readFileSync, mkdtempSync, rmSync, existsSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';

export const REQUIRED = ['RELEASES.json', 'COMPATIBILITY.json', 'RELEASE-NOTES.md'];

export function FormatGMT(instant = new Date()) {
    return instant.toISOString().slice(0, 16).replace('T', ' ');
}

export function ValidateHistory(_manifest, _releases) {
    assert.deepEqual(Object.keys(_releases), ['releases'], 'Unexpected release metadata');
    assert.ok(Array.isArray(_releases.releases) && _releases.releases.length, 'Missing release history');
    let previous;
    for (const release of _releases.releases) {
        assert.deepEqual(Object.keys(release), ['main', 'minor', 'revision', 'date', 'beta', 'info']);
        const parts = [release.main, release.minor, release.revision];
        assert.ok(parts.every(n => Number.isSafeInteger(n) && n >= 0), 'Invalid version component');
        if (previous) {
            const index = parts.findIndex((n, k) => previous[k] !== n);
            assert.ok(index >= 0 && previous[index] > parts[index], 'Expected unique descending versions');
        } else {
            assert.equal(parts.join('.'), _manifest.version, 'Release version mismatch');
        }
        previous = parts;
        assert.match(release.date, /^(?!0000)\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/);
        const instant = new Date(release.date.replace(' ', 'T') + ':00Z');
        assert.ok(Number.isFinite(instant.getTime()) && FormatGMT(instant) === release.date, 'Invalid GMT date');
        assert.equal(typeof release.beta, 'boolean', 'Missing beta classification');
        const suffix = '<context="release info"/>';
        assert.ok(Array.isArray(release.info) && release.info.length && release.info.every(text =>
            typeof text === 'string' && text.endsWith(suffix) && text.slice(0, -suffix.length).trim() &&
            !text.slice(0, -suffix.length).includes('<context')), 'Invalid release notes');
    }
}

export function ValidateMetadata(_manifest, _releases, _compatibility) {
    ValidateHistory(_manifest, _releases);
    assert.equal(_compatibility.schemaVersion, 1, 'Unknown compatibility schema');
    assert.ok(Array.isArray(_compatibility.combinations), 'Missing compatibility list');
    for (const combo of _compatibility.combinations) {
        assert.equal(combo.status, 'passed');
        assert.ok(combo.id && combo.scope && combo.environment && combo.evidence && combo.limitations?.length, 'Incomplete evidence');
        assert.ok(Object.keys(combo.packages ?? {}).length >= 2, 'Not a version combination');
        for (const version of Object.values(combo.packages)) assert.match(version, /^\d+\.\d+\.\d+$/, 'Use exact tested versions, not ranges');
        for (const [name, version] of Object.entries(combo.packages)) {
            if (name.startsWith('gulp-mu-')) assert.match(_compatibility.artifacts?.[`${name}@${version}`]?.sha256 ?? '', /^[a-f0-9]{64}$/, 'Missing tested artifact hash');
        }
    }
}

// Read regular entries from npm's gzip/ustar archive without extracting paths.
export function ReadArchive(_path) {
    const tar = gunzipSync(readFileSync(_path));
    const entries = new Map();
    for (let offset = 0; offset + 512 <= tar.length;) {
        const header = tar.subarray(offset, offset + 512);
        if (header.every(value => value === 0)) break;
        const string = (start, end) => header.subarray(start, end).toString('utf8').replace(/\0.*$/s, '');
        const sizeText = string(124, 136).trim();
        assert.match(sizeText, /^[0-7]+$/, 'Unsupported tar size');
        const size = parseInt(sizeText, 8);
        assert.ok(Number.isSafeInteger(size) && offset + 512 + size <= tar.length, 'Truncated tar entry');
        const prefix = string(345, 500);
        const name = (prefix ? prefix + '/' : '') + string(0, 100);
        if (header[156] === 0 || header[156] === 48) {
            assert.ok(!entries.has(name), 'Duplicate tar entry');
            entries.set(name, tar.subarray(offset + 512, offset + 512 + size));
        }
        offset += 512 + Math.ceil(size / 512) * 512;
    }
    return entries;
}

export function ValidateEntries(_entries, _root) {
    for (const name of ['package.json', ...REQUIRED]) assert.ok(_entries.has('package/' + name), 'Archive missing ' + name);
    const json = name => JSON.parse(_entries.get('package/' + name).toString('utf8'));
    const manifest = json('package.json');
    ValidateMetadata(manifest, json('RELEASES.json'), json('COMPATIBILITY.json'));
    const local = JSON.parse(readFileSync(join(_root, 'package.json'), 'utf8'));
    assert.equal(manifest.name, local.name); assert.equal(manifest.version, local.version);
    for (const name of REQUIRED) assert.deepEqual(_entries.get('package/' + name), readFileSync(join(_root, name)), 'Stale archived ' + name);
    return {name: manifest.name, version: manifest.version, releaseNotesIncluded: true};
}

export function CheckArchive(_archive, _root = process.cwd()) {
    return ValidateEntries(ReadArchive(_archive), _root);
}

export function CheckPackage(_root = process.cwd()) {
    const npm = process.env.npm_execpath;
    assert.ok(npm && existsSync(npm), 'Run through npm run check:release, or pass --archive');
    const temporary = mkdtempSync(join(tmpdir(), 'mu-release-check-'));
    try {
        // A surrounding npm pack --dry-run exports its option to children. This
        // inner pack must still create a temporary archive for byte inspection.
        const output = execFileSync(process.execPath, [npm, 'pack', '--ignore-scripts=true', '--dry-run=false', '--json', '--pack-destination', temporary], {cwd: _root, encoding: 'utf8', windowsHide: true});
        const normalized = output.replace(/\r\n/g, '\n');
        const jsonStart = normalized.lastIndexOf('\n[\n');
        const report = JSON.parse(jsonStart < 0 ? normalized : normalized.slice(jsonStart + 1))[0];
        assert.equal(report.filename, `${report.name.replace('@', '').replace('/', '-')}-${report.version}.tgz`);
        return CheckArchive(join(temporary, report.filename), _root);
    } finally { rmSync(temporary, {recursive: true, force: true}); }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    const result = process.argv[2] === '--archive' ? CheckArchive(resolve(process.argv[3])) : CheckPackage();
    console.log(JSON.stringify(result));
}
