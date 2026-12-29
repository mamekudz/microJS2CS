import assert from 'node:assert/strict';
import test from 'node:test';
import { SelectSource, ConvertMethodSource } from 'gulp-mu-js2xxl';

const cases = [
    ['CS,3D', ['CS'], false],
    ['CS,3D', ['3D'], false],
    ['CS,3D', ['CS','3D'], true],
    ['CS,3D', ['CS','3D','DEBUG'], true],
    ['CS,3D', ['JS','2D'], false],
    ['CS', ['CS','3D'], true],
    ['CS,3D', [], false],
];
for (const [tags, selection, all] of cases) {
    for (const prefix of ['//', '/*']) {
        for (const mode of ['ONLY_ALL_OF','NEVER_ALL_OF','ONLY_ANY_OF','NEVER_ANY_OF']) {
            test(`${mode} ${prefix} ${tags} selected=${selection}`, () => {
                const any = tags.split(',').some(tag => selection.includes(tag));
                const active = {ONLY_ALL_OF:all, NEVER_ALL_OF:!all, ONLY_ANY_OF:any, NEVER_ANY_OF:!any}[mode];
                const source = `${prefix}@${mode}:${tags}\n    nativeCall();\n//@END${prefix === '/*' ? '*/' : ''}\ncommon();`;
                const result = SelectSource(source, selection);
                assert.deepEqual([...result.raw.values()], active ? ['    nativeCall();'] : []);
                assert.equal(result.source, active ? '__muNative0();\ncommon();' : 'common();');
            });
        }
    }
}
test('shared CS/JS blocks stay shared and preserve the following statement', () => {
    const source = '//@ONLY_ALL_OF:CS,JS\nshared();\n//@END\nafter();';
    const result = SelectSource(source, ['CS','JS','DEBUG']);
    assert.equal(result.raw.size, 0);
    assert.equal(result.source, 'shared();\nafter();');
    assert.equal(SelectSource(source, ['CS']).source, 'after();');
});
test('default UCS selection excludes a native block requiring U3D', () => {
    const source = 'function(){\n/*@ONLY_ALL_OF:UCS,U3D\nNativeOnly();\n//@END*/\nShared();\n}';
    const result = ConvertMethodSource('Run', source);
    assert.doesNotMatch(result, /NativeOnly/);
    assert.match(result, /Shared\(\)/);
});
