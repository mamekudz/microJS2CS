import assert from 'node:assert/strict';
import test from 'node:test';
import { ConvertMethodSource, ConvertClass } from 'gulp-mu-js2xxl';
import { collectionCases, collectionClass, RunCollectionCase, RunCollectionClass } from './fixtures/collection-reference-cases.mjs';

// These tests validate the reference fixtures and conversion coverage, not
// native conformance. verify:collection-references is the differential gate.
for (const probe of collectionCases) {
    test('collection reference fixture: ' + probe.name, () => {
        assert.equal(RunCollectionCase(probe), probe.expected);
        for (const [name, source] of Object.entries(probe.methods)) {
            for (const target of ['cpp', 'cs']) assert.ok(ConvertMethodSource(name, source, { target, static: true }).length);
        }
    });
}
test('collection class fixture uses shared caller state in JavaScript', () => {
    assert.equal(RunCollectionClass(), 7);
    for (const target of ['cpp', 'cs']) assert.ok(ConvertClass(collectionClass, { target }).length);
});
