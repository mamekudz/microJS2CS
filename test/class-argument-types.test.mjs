import assert from 'node:assert/strict';
import test from 'node:test';
import {ConvertClass, ConvertMethodSource} from 'gulp-mu-js2xxl';
import {composition, classOptions} from './fixtures/rust-class-cases.mjs';

for (const target of ['cs', 'cpp']) {
    test(`${target}: class arithmetic arguments use the declared int boundary`, () => {
        const code = ConvertClass(composition, {...classOptions, target});
        assert.match(code, target === 'cs'
            ? /Base_Change\(MuJs\.Runtime\.CheckedInt32\(/
            : /Base_Change\(mu_js::checked_int32\(/);
    });
    test(`${target}: foreign methods do not inherit own-class signatures`, () => {
        const code = ConvertMethodSource('Run', 'function(/*#Other*/other,/*#double*/x){other.Change(x+1);}', {
            target, className: 'Own', cppTypes: {Other: 'Other*'}, methodSignatures: {Change: {parameters: [{type: 'int'}]}}
        });
        assert.doesNotMatch(code, /CheckedInt32|checked_int32/);
    });
    test(`${target}: foreign integer arguments require the matching receiver path`, () => {
        const code = ConvertMethodSource('Run', 'function(/*#Other*/a,/*#Other*/b,/*#double*/x){a.Change(x+1);b.Change(x+1);}', {
            target, className: 'Own', referenceTypes: ['Other'],
            methodSignatures: {'a.Change': {returnType:'void', parameters:[{name:'value',type:'int'}]}}
        });
        assert.equal(code.match(/CheckedInt32|checked_int32/g)?.length, 1);
        assert.match(code, /a(?:\.|->)Change\((MuJs\.Runtime\.CheckedInt32|mu_js::checked_int32)/);
    });
}
