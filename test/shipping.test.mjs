import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CompileSource } from 'gulp-mu-js2xxl/compiler';
import { ShippingCents, quotes } from '../examples/shipping/rates.mjs';

test('shipping prices and thresholds agree with the fixture', () => {
    for (const [grams, subtotal, express, expected] of quotes) {
        assert.equal(ShippingCents(grams, subtotal, express), expected);
    }
});

test('one annotated shipping policy converts to all direct targets', () => {
    const targets = ['cs', 'cpp', 'rust', 'wasm', 'java', 'swift', 'python', 'kotlin', 'go'];
    const { outputs } = CompileSource(ShippingCents.toString(), { targets });
    assert.deepEqual(outputs.map(o => o.target), targets);
    for (const { methods } of outputs) {
        assert.deepEqual(methods.map(m => m.name), ['ShippingCents']);
        assert.match(methods[0].source, /ShippingCents/);
    }
});
