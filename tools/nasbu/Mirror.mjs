// Portable, project-owned NASBU recipe. No dependency on an installed IDE.
import { lstat, readdir, realpath, mkdir, open, readFile, copyFile, rename, unlink, rmdir, utimes } from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import { createHash, randomUUID } from 'node:crypto';
import { resolve, relative, join, dirname, basename, isAbsolute, parse } from 'node:path';
import { homedir } from 'node:os';

export const NASBU_VERSION = 1;
// Never infer exclusions from .gitignore. Local state, assets and Git are included.
export const NASBU_EXCLUDED_NAMES = ['node_modules', '__pycache__'];

function Key(_path) { return process.platform === 'win32' ? _path.toLowerCase() : _path; }
function Inside(_root, _path) { let rel = relative(_root, _path); return rel !== '' && !rel.startsWith('..') && !isAbsolute(rel); }
async function Stat(_path) { try { return await lstat(_path); } catch (_error) { if (_error.code === 'ENOENT') return null; throw _error; } }
async function PlainPath(_path) {
    let path = resolve(_path), root = parse(path).root;
    for (let part of relative(root, path).split(/[\\/]/).filter(Boolean)) {
        root = join(root, part);
        let stat = await Stat(root);
        if (stat?.isSymbolicLink()) throw Error('nas-link-path: ' + root);
    }
}
async function Hash(_file) {
    let hash = createHash('sha256');
    for await (let chunk of createReadStream(_file)) hash.update(chunk);
    return hash.digest('hex');
}
async function Inventory(_root, _exclude, _progress) {
    let rows = new Map();
    async function Walk(_folder, _rel = '') {
        for (let entry of await readdir(_folder, { withFileTypes: true })) {
            let rel = _rel ? _rel + '/' + entry.name : entry.name;
            if (_exclude(entry.name, rel)) continue;
            let full = join(_root, rel), stat = await lstat(full);
            if (stat.isSymbolicLink() || (!stat.isFile() && !stat.isDirectory())) throw Error('nas-unsupported-entry: ' + rel);
            rows.set(rel, { directory: stat.isDirectory(), size: stat.size, mtimeMs: stat.mtimeMs });
            if (rows.size % 500 === 0) _progress?.(0, 'Scanning: ' + rows.size);
            if (stat.isDirectory()) await Walk(full, rel);
        }
    }
    await Walk(_root);
    return rows;
}

/** Copy/verify first, delete only after a complete source inventory and successful copies. */
export async function MirrorProject(_options) {
    let source = resolve(_options.source), basePath = _options.basePath;
    if (!isAbsolute(basePath || '') || resolve(basePath) === parse(resolve(basePath)).root) throw Error('nas-invalid-base-path');
    let folder = _options.folder || basename(source);
    if (!/^[\p{L}\p{N}_. -]+$/u.test(folder) || folder === '.' || folder === '..' || /[. ]$/.test(folder)) throw Error('nas-invalid-project-folder');
    let base = resolve(basePath), destination = join(base, folder);
    await PlainPath(source); await PlainPath(base); await PlainPath(destination);
    source = await realpath(source);
    // The base must already exist: an offline mapped drive must never become a local fallback.
    base = await realpath(base); destination = join(base, folder);
    if (Key(source) === Key(destination) || Inside(Key(source), Key(destination)) || Inside(Key(destination), Key(source)) || Inside(Key(source), Key(base))) throw Error('nas-overlapping-paths');
    if (!(await lstat(base)).isDirectory()) throw Error('nas-base-not-directory');
    let names = new Set((_options.excludeNames || NASBU_EXCLUDED_NAMES).map(Key));
    let suffixes = (_options.excludeRootSuffixes || []).map(Key);
    if (suffixes.some(value => !/^\.[a-z0-9]+$/i.test(value))) throw Error('nas-invalid-root-suffix');
    let paths = (_options.excludePaths || []).map(_path => _path.replaceAll('\\', '/').replace(/\/$/, ''));
    if (paths.some(_path => ! _path || _path.startsWith('/') || _path.split('/').includes('..'))) throw Error('nas-invalid-exclusion');
    // These are active journals, not project configuration or unique recovery material.
    paths.push('.microgulp/execution', '.microgulp/logs', '.microgulp/nasbu.lock',
        '.microgulp/project-controls.json', '.microgulp/project-control.json',
        '.microgulp/control-session.json', '.microgulp/parameters.json');
    let excluded = (_name, _rel) => names.has(Key(_name)) ||
        (!_rel.includes('/') && suffixes.some(suffix => Key(_name).endsWith(suffix))) ||
        paths.some(_path => Key(_rel) === Key(_path) || Key(_rel).startsWith(Key(_path) + '/'));
    let progress = _options.progress || (() => {}), dryRun = _options.dryRun === true;
    let ownerDir = join(base, '.microgulp-nas-owners');
    await PlainPath(ownerDir);
    if (!dryRun) await mkdir(ownerDir, { recursive: true });
    let ownerPath = join(ownerDir, createHash('sha256').update(Key(folder)).digest('hex') + '.json');
    await PlainPath(ownerPath);
    let owner = await Stat(ownerPath);
    if (owner && Key(JSON.parse(await readFile(ownerPath, 'utf8')).source) !== Key(source)) throw Error('nas-target-owned-by-another-project');
    let lock, lockPath = ownerPath + '.lock';
    if (!dryRun) lock = await open(lockPath, 'wx');
    try {
        if (lock) await lock.writeFile(JSON.stringify({ pid: process.pid, source }));
        let sourceRows = await Inventory(source, excluded, progress);
        if (!sourceRows.size) throw Error('nas-empty-source');
        let targetStat = await Stat(destination);
        if (targetStat && !targetStat.isDirectory()) throw Error('nas-target-not-directory');
        let targetRows = targetStat ? await Inventory(destination, () => false, progress) : new Map();
        // Type conflicts require an explicit correction; never remove a target before its replacement is verified.
        for (let [rel, row] of sourceRows) if (targetRows.has(rel) && targetRows.get(rel).directory !== row.directory) throw Error('nas-type-conflict: ' + rel);
        let files = [...sourceRows].filter(([, row]) => !row.directory);
        let result = { source, destination, dryRun, files: files.length, copied: 0, unchanged: 0, deleted: 0, bytes: 0, verification: dryRun ? 'not-run' : 'passed' };
        if (!dryRun) {
            if (!owner) { let file = await open(ownerPath, 'wx'); try { await file.writeFile(JSON.stringify({ version: 1, source, folder })); } finally { await file.close(); } }
            await mkdir(destination, { recursive: true });
            for (let [rel, row] of sourceRows) if (row.directory) await mkdir(join(destination, rel), { recursive: true });
        }
        for (let [index, [rel, row]] of files.entries()) {
            let from = join(source, rel), to = join(destination, rel);
            await PlainPath(from); await PlainPath(to);
            let before = await lstat(from);
            if (before.size !== row.size || before.mtimeMs !== row.mtimeMs) throw Error('nas-source-changed: ' + rel);
            let digest = await Hash(from), target = targetRows.get(rel);
            let same = target && target.size === row.size && await Hash(to) === digest;
            if (same) result.unchanged++;
            else {
                result.copied++; result.bytes += row.size;
                if (!dryRun) {
                    let temporary = to + '.nasbu-' + randomUUID();
                    try {
                        await copyFile(from, temporary);
                        if (await Hash(temporary) !== digest) throw Error('nas-copy-verification-failed: ' + rel);
                        await utimes(temporary, before.atime, before.mtime);
                        await rename(temporary, to);
                    } finally { if (await Stat(temporary)) await unlink(temporary); }
                }
            }
            progress((index + 1) / Math.max(1, files.length) * 0.9, rel);
        }
        // If a source file vanished/appeared/changed while copying, keep all old target files.
        let checked = await Inventory(source, excluded);
        if (checked.size !== sourceRows.size || [...sourceRows].some(([rel, row]) => {
            let current = checked.get(rel); return !current || current.directory !== row.directory || (!row.directory && (current.size !== row.size || current.mtimeMs !== row.mtimeMs));
        })) throw Error('nas-source-changed-before-delete');
        let extra = [...targetRows].filter(([rel]) => !sourceRows.has(rel)).sort(([a], [b]) => b.split('/').length - a.split('/').length);
        for (let [rel, row] of extra) {
            let target = resolve(destination, rel);
            if (!Inside(destination, target)) throw Error('nas-delete-outside-project');
            await PlainPath(target);
            if (!dryRun) {
                let current = await lstat(target);
                if (current.isDirectory() !== row.directory || (!row.directory && (current.size !== row.size || current.mtimeMs !== row.mtimeMs))) throw Error('nas-target-changed: ' + rel);
                if (row.directory) await rmdir(target); else await unlink(target);
            }
            result.deleted++;
        }
        progress(1, dryRun ? 'Mirror preview complete' : 'Mirror verified');
        return result;
    } finally { if (lock) { await lock.close(); await unlink(lockPath); } }
}

export async function RunNasBackup(_source, _policy = {}) {
    let params = JSON.parse(process.env.MICROGULP_PARAMS || '{}');
    let settings = {};
    try { settings = JSON.parse(await readFile(join(homedir(), '.microgulp', 'global-tasks.json'), 'utf8')); } catch (_error) { if (_error.code !== 'ENOENT') throw _error; }
    let api;
    try { api = await import('gulp-mu-gulp-api'); } catch { /* CLI without the optional dashboard API. */ }
    let policy = {};
    try { policy = JSON.parse(await readFile(join(_source, 'tools', 'nasbu', 'policy.json'), 'utf8')); } catch (_error) { if (_error.code !== 'ENOENT') throw _error; }
    let result = await MirrorProject({ excludeNames: policy.excludeNames, excludePaths: policy.excludePaths, excludeRootSuffixes: policy.excludeRootSuffixes, ..._policy, source: _source, basePath: params.basePath || settings.nasBackup?.basePath || 'Z:\\Projects', dryRun: params.dryRun === true,
        progress: (_value, _label) => { if (api?.ReportProgress) api.ReportProgress(_value, _label); } });
    console.log(JSON.stringify(result));
    api?.ReportProgress?.(1, `${result.files} files; ${result.copied} copied; ${result.deleted} deleted; ${result.bytes} Byte`);
    api?.ReportTaskResult?.({ verification: result.dryRun ? 'unverified' : result.verification, artifacts: [result.destination], warnings: result.dryRun ? ['Preview only; no files changed.'] : [] });
    return result;
}
