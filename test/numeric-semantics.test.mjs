import assert from 'node:assert/strict';
import test from 'node:test';
import { ConvertMethodSource } from 'gulp-mu-js2cs';
import { methods, sfc } from './fixtures/numeric-cases.mjs';

for (const target of ['cs', 'cpp']) {
    test(`${target}: numeric fixtures compile through the public text API`, () => {
        for (const [name, source] of Object.entries(methods)) assert.ok(ConvertMethodSource(name, source, { target }));
        const output = ConvertMethodSource('Sfc', sfc, { target });
        assert.match(output, target === 'cpp' ? /mu_js::unsigned_shift/ : /MuJs.Runtime.UnsignedShift/);
        assert.match(output, /\(double\)\(a\) \+ \(double\)\(b\)/);
        assert.doesNotMatch(output, /std::max|std::sign|>>>/);
    });
    test(`${target}: nested assignment retains grouping and standalone assignment remains legal`, () => {
        const output = ConvertMethodSource('Assignment', methods.Assignment, { target });
        assert.match(output, /while \(\(\(i = .*\) > 0\)\)/);
        assert.match(ConvertMethodSource('Store', methods.Store, { target }), /\na = /);
        assert.equal(Function('return (' + methods.Assignment + ')')()(5), 4);
    });
    test(`${target}: int storage checks range after Number arithmetic`, () => {
        assert.match(ConvertMethodSource('Add', 'function(/*#int*/a)/*#int*/{return a+1;}', { target }), /checked_int32|CheckedInt32/);
    });
}
