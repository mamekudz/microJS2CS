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


test('Rust/Wasm correction oracles retain the four reported JavaScript results', () => {
    const results = CorrectionOracle();
    const oracle = new Map(correctionCases.map((fixture, index) => [fixture.name, results[index]]));
    assert.equal(oracle.get('OptionalFind'), '4');
    assert.equal(oracle.get('OptionalSome'), 'false');
    assert.equal(oracle.get('ReverseCopy'), '[[3,4],[1,2]]');
    assert.equal(oracle.get('OwnLength'), '30');
});

test('Rust/Wasm array search defaults distinguish holes, NaN and missing receivers', () => {
    const results = CorrectionOracle();
    const oracle = new Map(correctionCases.map(({name}, i) => [name, results[i]]));
    assert.equal(oracle.get('OptionalIncludesDefault'), 'true');
    assert.equal(oracle.get('SearchAnnotated'), '[true,2,3]');
    assert.equal(oracle.get('SearchHoles'), '[true,2,true,2,null]');
    assert.equal(oracle.get('SearchEquality'), '[true,-1,1,false,1]');
    assert.equal(oracle.get('SearchOnce'), '[1,1,null,2]');
});
