import { spawnSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { createReadStream, createWriteStream, existsSync } from 'node:fs';
import { mkdir, open, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';

const ROOT = fileURLToPath(new URL('../', import.meta.url));

export function ParseOptions(_args) {
    const allowed = ['--check', '--npm-only', '--toolchains-only'];
    if (_args.some(arg => !allowed.includes(arg)) || new Set(_args).size !== _args.length ||
        (_args.includes('--npm-only') && _args.includes('--toolchains-only'))) {
        throw Error('Usage: project-init.mjs [--check] [--npm-only | --toolchains-only]');
    }
    return { check: _args.includes('--check'), npm: !_args.includes('--toolchains-only'), toolchains: !_args.includes('--npm-only') };
}

export async function HashFile(_path) {
    const hash = createHash('sha256');
    for await (const chunk of createReadStream(_path)) hash.update(chunk);
    return hash.digest('hex');
}

export async function DownloadVerified(_entry, _directory, _fetch = fetch) {
    if (!/^https:\/\//.test(_entry.url) || !/^[a-f0-9]{64}$/.test(_entry.sha256) ||
        !/^[\w.-]+$/.test(_entry.file)) throw Error('Invalid toolchain manifest entry');
    await mkdir(_directory, { recursive: true });
    const target = join(_directory, _entry.file);
    if (existsSync(target)) {
        if (await HashFile(target) !== _entry.sha256) throw Error('Archive checksum mismatch: ' + target);
        console.log('Verified cached archive: ' + _entry.file);
        return target;
    }
    const temporary = target + '.' + randomUUID() + '.partial';
    try {
        console.log('Downloading: ' + _entry.url);
        const response = await _fetch(_entry.url, { signal: AbortSignal.timeout(30 * 60 * 1000) });
        if (!response.ok || !response.body) throw Error('Download failed: HTTP ' + response.status);
        await pipeline(Readable.fromWeb(response.body), createWriteStream(temporary, { flags: 'wx' }));
        if (await HashFile(temporary) !== _entry.sha256) throw Error('Downloaded archive checksum mismatch: ' + _entry.file);
        await rename(temporary, target);
        return target;
    } finally { await rm(temporary, { force: true }); }
}

function _Run(_command, _args, _options = {}) {
    const result = spawnSync(_command, _args, { cwd: ROOT, windowsHide: true, encoding: 'utf8', ..._options });
    if (result.error || result.status !== 0) throw Error(`${_command} failed (${result.status}): ${result.error?.message ?? result.stderr ?? ''}`);
    return (result.stdout ?? '').trim();
}

export async function InitializeProject(_args = process.argv.slice(2)) {
    const options = ParseOptions(_args);
    const manifest = JSON.parse(await readFile(new URL('./toolchains.json', import.meta.url), 'utf8'));
    const directory = join(ROOT, manifest.directory);
    const wsl = process.platform === 'win32' ? process.env.MU_NATIVE_WSL || 'Ubuntu' : null;
    const native = (_command, _args = []) => wsl
        ? _Run('wsl.exe', ['-d', wsl, '--exec', _command, ..._args]) : _Run(_command, _args);
    const nativePath = _path => wsl ? native('wslpath', ['-a', _path]) : _path;
    // Validate the host before npm or download changes.
    if (options.toolchains) {
        const os = native('cat', ['/etc/os-release']);
        if (!/^ID="?ubuntu"?$/m.test(os) || !/^VERSION_ID="?24\.04"?$/m.test(os) || native('uname', ['-m']) !== 'x86_64') {
            throw Error('Pinned toolchains require Ubuntu 24.04 x86_64 (Windows: WSL distribution MU_NATIVE_WSL or Ubuntu).');
        }
        native('bash', ['-c', 'command -v tar >/dev/null && command -v xz >/dev/null && command -v gcc >/dev/null']);
    }
    await mkdir(join(ROOT, 'build'), { recursive: true });
    const lockPath = join(ROOT, 'build', 'project-init.lock');
    const lock = await open(lockPath, 'wx');
    try {
        if (options.npm) {
            if (options.check) _Run(process.execPath, ['--input-type=module', '-e', 'for (const x of ["acorn","gulp","gulp-mu-gulp-api","typescript"]) import.meta.resolve(x)']);
            else if (process.platform === 'win32') {
                // Fixed command text only; no user input is interpolated into cmd.exe.
                _Run(process.env.ComSpec || 'cmd.exe', ['/d', '/s', '/c', 'npm install --no-audit --no-fund'], { stdio: 'inherit' });
            } else _Run('npm', ['install', '--no-audit', '--no-fund'], { stdio: 'inherit' });
        }
        if (options.toolchains) {
            await mkdir(directory, { recursive: true });
            const base = nativePath(directory);
            for (const entry of manifest.archives) {
                const compiler = base + '/' + entry.executable;
                let ready = false;
                try { ready = native(compiler, entry.args).includes(entry.version); } catch { /* Missing compiler is installed below. */ }
                if (!ready) {
                    if (options.check) throw Error('Missing or incompatible toolchain: ' + entry.id);
                    if (existsSync(join(directory, entry.directory))) throw Error('Existing toolchain cannot run; check OS libraries/version before reinstalling: ' + compiler);
                    await DownloadVerified(entry, directory);
                    native('bash', [nativePath(fileURLToPath(new URL('./install-toolchain.sh', import.meta.url))), base, entry.id, entry.file, entry.directory]);
                }
                const version = native(compiler, entry.args);
                if (!version.includes(entry.version)) throw Error('Unexpected compiler version: ' + version);
                console.log(version);
            }
            const environment = {
                ...(wsl ? { MU_NATIVE_WSL: wsl } : {}),
                MU_SWIFTC: base + '/' + manifest.archives[0].executable,
                MU_NATIVE_RUSTC: base + '/' + manifest.archives[1].executable,
                MU_GO: base + '/' + manifest.archives[2].executable
            };
            if (!options.check) {
                const quote = value => "'" + value.replaceAll("'", "''") + "'";
                await writeFile(join(ROOT, 'build', 'toolchain-env.ps1'), Object.entries(environment).map(([key, value]) => `$env:${key} = ${quote(value)}`).join('\n') + '\n');
                const shellQuote = value => "'" + value.replaceAll("'", "'\\''") + "'";
                await writeFile(join(ROOT, 'build', 'toolchain-env.sh'), Object.entries(environment).map(([key, value]) => `export ${key}=${shellQuote(value)}`).join('\n') + '\n');
            }
        }
        console.log('Project initialization checks passed. Other target compilers remain separate prerequisites (see dev/PROJECT-INIT.md).');
    } finally { await lock.close(); await rm(lockPath); }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    InitializeProject().catch(error => { console.error(error.message); process.exitCode = 1; });
}
