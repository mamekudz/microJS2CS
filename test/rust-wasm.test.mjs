import assert from 'node:assert/strict';
import test from 'node:test';
import { ConvertMethodSource, ConvertClass } from 'gulp-mu-js2cs';

for (const target of ['rust', 'wasm']) {
    test(`${target}: generate pure scalars with the existing text API`, () => {
        const output = ConvertMethodSource('Root', 'function(/*#double*/x)/*#double*/{return Math.sqrt(x);}', { target });
        assert.match(output, /fn mu_Root\(mu_value_0: f64\) -> f64/);
        assert.match(output, /\.sqrt\(\)/);
        if (target === 'wasm') assert.match(output, /export_name = "mu_Root"/);
        else assert.doesNotMatch(output, /unsafe/);
    });
    test(`${target}: unsupported effects and classes fail explicitly`, () => {
        for (const source of [
            'function(/*#double*/x)/*#double*/{return x++;}',
            'function(/*#int*/x)/*#int*/{return x;}',
            'function(/*#double*/x)/*#double*/{return this.Adjust(x);}',
            'function(/*#double*/x)/*#double*/{var /*#double*/y=x;return y;}',
            'function(/*#double*/x)/*#double*/{\n/*@ONLY_ANY_OF:CS\nreturn x;\n//@END*/\nreturn x;}'
        ]) assert.throws(() => ConvertMethodSource('Run', source, { target }), { code: 'UNSUPPORTED_TARGET_SUBSET' });
        assert.throws(() => ConvertClass({}, { target }), { code: 'UNSUPPORTED_TARGET_SUBSET' });
    });
    test(`${target}: semantic IR errors remain errors`, () => {
        assert.throws(() => ConvertMethodSource('Run', 'function(/*#double*/x)/*#double*/{return true;}', { target }), { code: 'IR_TYPE_MISMATCH' });
    });
    test(`${target}: structured input retains method provenance`, () => {
        const text = 'function()/*#double*/{return 2.5;}';
        const artifact = { kind: 'mu.annotated-source', schemaVersion: 1, sourceId: 'scalar.js', original: text, text, mappings: [{ generatedStart: 0, generatedEnd: text.length, originalStart: 0, originalEnd: text.length, line: 1, column: 1 }] };
        const sourceMap = [];
        const result = ConvertMethodSource('Scalar', artifact, { target, sourceMap });
        assert.equal(result, ConvertMethodSource('Scalar', text, { target }));
        assert.equal(sourceMap[0].generatedEnd, result.length);
        assert.deepEqual(sourceMap[0].inputMappings, artifact.mappings);
    });
    test(`${target}: Rust keywords and helper names cannot capture source bindings`, () => {
        const output = ConvertMethodSource('match', 'function(/*#double*/mu_js_max,/*#double*/self)/*#double*/{return Math.max(mu_js_max,self);}', { target });
        assert.match(output, /fn mu_match\(mu_value_0: f64, mu_value_1: f64\)/);
        assert.match(output, /mu_js_max\(&\[mu_value_0, mu_value_1\]\)/);
    });
}
test('wasm bool ABI uses i32 with explicit conversion, Rust uses bool', () => {
    const source = 'function(/*#bool*/flag)/*#bool*/{return !flag;}';
    assert.match(ConvertMethodSource('Flip', source, { target: 'wasm' }), /i32::from\(!\(mu_value_0\)\)/);
    assert.match(ConvertMethodSource('Flip', source, { target: 'wasm' }), /let mu_value_0 = mu_value_0 != 0/);
    assert.match(ConvertMethodSource('Flip', source, { target: 'rust' }), /mu_value_0: bool\) -> bool/);
});
