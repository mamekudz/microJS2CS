import assert from 'node:assert/strict';
import test from 'node:test';
import { ConvertMethodSource, ConvertClass } from 'gulp-mu-js2xxl';
import { methods, artifact } from './fixtures/array-parameter-cases.mjs';

test('C++ copies shared array handles while C# retains its array signature', () => {
    assert.match(ConvertMethodSource('Set', methods.Set, { target: 'cpp' }), /Set\(mu_js::array<std::int32_t> s\)/);
    assert.match(ConvertMethodSource('Set', methods.Set), /Set\(int\[\] s\)/);
    assert.match(ConvertMethodSource('Matrix', methods.Matrix, { target: 'cpp' }), /mu_js::array<mu_js::array<std::int32_t>> s/);
    assert.match(ConvertMethodSource('Floating', methods.Floating, { target: 'cpp' }), /mu_js::array<double> s/);
});

test('C++ explicit type mappings retain caller control without a second ampersand', () => {
    for (const type of ['std::vector<std::int32_t>', 'std::vector<std::int32_t>&', 'CustomArray']) {
        const cpp = ConvertMethodSource('Set', methods.Set, { target: 'cpp', cppTypes: { 'int[]': type } });
        assert.ok(cpp.includes('Set(' + type + ' s)'));
    }
});

test('array return values and locals use handles; scalar parameters stay unchanged', () => {
    const cpp = ConvertMethodSource('Make', 'function(/*#int*/n)/*#int[]*/{var /*#int[]*/a=[n];return a;}', { target: 'cpp' });
    assert.match(cpp, /mu_js::array<std::int32_t> Make\(std::int32_t n\)/);
    assert.match(cpp, /mu_js::array<std::int32_t> a/);
    assert.doesNotMatch(cpp, /&/);
});

test('array parameters support rebinding and null defaults without rebinding the caller', () => {
    assert.match(ConvertMethodSource('Run', 'function(/*#int[]*/s){s=[1];s[0]=2;}', { target: 'cpp' }), /s = mu_js::array<std::int32_t>::from/);
    assert.match(ConvertMethodSource('Run', 'function(/*#int[]*/s=null){}', { target: 'cpp' }), /mu_js::array<std::int32_t> s = nullptr/);
    assert.throws(() => ConvertMethodSource('Run', 'function(/*#int[]*/s=[1]){}', { target: 'cpp' }), { code: 'UNSUPPORTED_CPP_COLLECTION_DEFAULT' });
    assert.throws(() => ConvertMethodSource('Run', 'function(/*#int[]*/s){var /*#int[]*/s=[1];}', { target: 'cpp' }), { code: 'UNSUPPORTED_COLLECTION_REDECLARATION' });
    assert.throws(() => ConvertMethodSource('Run', 'function(/*#int[]*/s){s++;}', { target: 'cpp' }), { code: 'UNSUPPORTED_COLLECTION_OPERATOR' });
    assert.match(ConvertMethodSource('Run', 'function(/*#int[]*/s){s=[1];}'), /s = new int\[\]/);
    assert.match(ConvertMethodSource('Run', 'function(/*#int[]*/s=null){}'), /int\[\] s = null/);
});

test('class constructor, methods and callback types consistently copy handles', () => {
    const cpp = ConvertClass(artifact, { target: 'cpp' });
    assert.match(cpp, /Sample\(\[\[maybe_unused\]\] mu_js::array<std::int32_t> s\)/);
    assert.match(cpp, /std::function<void\(mu_js::array<std::int32_t>\)>/);
    assert.match(cpp, /operator\(\)\(mu_js::array<std::int32_t> s\)/);
    assert.match(cpp, /void Set\(mu_js::array<std::int32_t> s\)/);
    assert.doesNotMatch(ConvertClass(artifact), /std::vector|int\[\]&/);
});
