import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { resolve, join } from 'node:path';

// Every selected group must actually execute; unavailable compilers are failures.
const groups = {
    'portable-scalar': ['verify-portable-scalar.mjs','verify-portable-arrays.mjs','verify-portable-mutable.mjs','verify-portable-class.mjs','verify-portable-class-write.mjs','verify-portable-class-inheritance.mjs','verify-portable-override.mjs','verify-portable-closure2.mjs','verify-portable-closure3.mjs','verify-portable-copy.mjs','verify-portable-concat-effects.mjs','verify-portable-mapset.mjs','verify-portable-iterators.mjs','verify-portable-mixed-keys.mjs','verify-portable-object-iterators.mjs','verify-portable-prototypes.mjs','verify-portable-reflect.mjs','verify-portable-parameters.mjs','verify-portable-native-bridges.mjs','verify-portable-state.mjs'],
    php: ['verify-php.mjs'],
    rust: ['verify-rust-all.mjs'],
    java: ['verify-java.mjs'],
    native: ['verify-native-core.mjs'],
    bindings: ['verify-bindings.mjs'],
    'swift-inheritance': ['verify-swift-inheritance.mjs'],
    'swift-objects': ['verify-swift-objects.mjs'],
    'swift-collections': ['verify-swift-collections.mjs'],
    'swift-scalar': ['verify-swift-scalar.mjs'],
    'swift-go': ['verify-swift-go.mjs'],
    types: ['verify-types.mjs']
};
const args = process.argv.slice(2);
if (args.length > 1 || (args[0] && !args[0].startsWith('--only='))) throw new Error('Usage: verify-targets.mjs [--only=portable-scalar,php,rust,java,native,bindings,swift-go,swift-scalar,swift-collections,swift-objects,swift-inheritance,types]');
const selected = args.length ? args[0].slice(7).split(',') : Object.keys(groups);
if (selected.some(name => !Object.hasOwn(groups, name)) || new Set(selected).size !== selected.length) throw new Error('Unknown or duplicate target group');
const root = resolve('build/target-acceptance'); mkdirSync(root, { recursive: true });
const version = JSON.parse(readFileSync(new URL('../package.json', import.meta.url))).version;
const report = { version, scope: args.length ? 'selected-groups' : 'all-groups', groups: [] };
for (const [name, scripts] of Object.entries(groups)) {
    if (!selected.includes(name)) { report.groups.push({ name, status: 'not-selected' }); continue; }
    const start = Date.now(); let output = '', status = 'passed';
    for (const script of scripts) {
        try { output += execFileSync(process.execPath, [fileURLToPath(new URL(script, import.meta.url))], { encoding: 'utf8', windowsHide: true, maxBuffer: 16 * 1024 * 1024 }); }
        catch (error) { output += String(error.stdout ?? '') + String(error.stderr ?? '') + '\n' + String(error); status = 'failed'; break; }
    }
    writeFileSync(join(root, name + '.log'), output);
    report.groups.push({ name, status, milliseconds: Date.now() - start, log: name + '.log' });
    console.log(name + ': ' + status);
    writeFileSync(join(root, 'results.json'), JSON.stringify(report, null, 2));
}
report.status = report.groups.some(group => group.status === 'failed') ? 'failed' : args.length ? 'selected-groups-passed' : 'all-groups-passed';
writeFileSync(join(root, 'results.json'), JSON.stringify(report, null, 2));
if (report.status === 'failed') process.exitCode = 1;
