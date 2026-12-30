import test from 'node:test';
import assert from 'node:assert/strict';
import { ConvertClass, ConvertMethodSource } from 'gulp-mu-js2xxl';
import { PrepareClassArtifact } from 'gulp-mu-js2xxl/class';
import { correctionClasses, correctionCases, correctionThrows, CorrectionOracle } from './fixtures/rust-corrections-cases.mjs';

test('Rust/Wasm corrections lower all regression fixtures through public APIs', () => {
    assert.equal(CorrectionOracle()[correctionCases.findIndex(c => c.name === 'ConditionalKeys')], '["present"]');
    for (const target of ['rust', 'wasm']) {
        const options = { target, rustCompatibility: true, rustDynamicValues: true, rustClosures: true, rustInstanceTypes: Object.keys(correctionClasses) };
        for (const source of Object.values(correctionClasses)) assert.ok(ConvertClass(PrepareClassArtifact(source, { bases: correctionClasses }), options));
        for (const fixture of correctionCases) assert.ok(ConvertMethodSource(fixture.name, fixture.source, options));
        for (const [name, source] of Object.entries(correctionThrows)) assert.doesNotMatch(ConvertMethodSource(name, source, options), /mu_SyntaxError_new_value/);
    }
});
