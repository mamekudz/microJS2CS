import test from 'node:test';
import assert from 'node:assert/strict';
import {ConvertMethodSource} from 'gulp-mu-js2xxl';
import {regexpMethods,regexpRejected} from './fixtures/swift-regexp-cases.mjs';

test('Direct Swift RegExp fixtures lower through the public converter API',()=>{
    for(const [name,source] of Object.entries({...regexpMethods,...regexpRejected})) {
        assert.match(ConvertMethodSource(name,source,{target:'swift'}),/public func mu_/);
    }
    const output=ConvertMethodSource('Probe','function()/*#value*/{return /a/g.exec("ba");}',{target:'swift'});
    assert.match(output,/MuScalar.regexp/);
});
test('Direct Swift rejects unsupported literal flags and preserves local RegExp bindings',()=>{
    for(const flags of ['u','v','d'])assert.throws(()=>ConvertMethodSource('Flags','function()/*#value*/{return /a/'+flags+';}',{target:'swift'}),{code:flags==='v'?'SOURCE_SYNTAX':'SWIFT_REGEXP_FLAGS'});
    const output=ConvertMethodSource('Shadow','function()/*#value*/{const /*#value*/RegExp=()=>7;return RegExp();}',{target:'swift'});
    assert.doesNotMatch(output,/MuScalar.regexp/);
});
