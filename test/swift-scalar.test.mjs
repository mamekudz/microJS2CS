import test from 'node:test';
import assert from 'node:assert/strict';
import { ConvertMethodSource, ConvertClass, SwiftRuntimeSource } from 'gulp-mu-js2xxl';
import { methods, rejected } from './fixtures/swift-scalar-cases.mjs';

test('Direct Swift scalar methods use a Swift companion runtime', () => {
    assert.ok(SwiftRuntimeSource.pathname.endsWith('/MuScalar.swift'));
    for (const [name, source] of Object.entries(methods)) {
        const output = ConvertMethodSource(name, source, { target: 'swift' });
        assert.ok(output.includes('public func mu_' + name));
        assert.doesNotMatch(output, /extern|mu_native_|MuNativeABI|rustc/);
    }
});
test('Direct Swift rejects unsupported source and class contracts', () => {
    for (const source of rejected) assert.throws(() => ConvertMethodSource('Probe', source, { target: 'swift' }), SyntaxError);
    assert.throws(() => ConvertClass({}, { target: 'swift' }), { code: 'SWIFT_CLASSES_UNSUPPORTED' });
});
