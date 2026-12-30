import test from 'node:test';
import assert from 'node:assert/strict';
import { ConvertMethodSource } from 'gulp-mu-js2xxl';
import { methods, rejected, runtimeRejected } from './fixtures/swift-collection-cases.mjs';

test('Direct Swift lowers UTF16 and collection fixtures through the public API', () => {
    for (const [name,source] of Object.entries({...methods,...runtimeRejected})) assert.ok(ConvertMethodSource(name,source,{target:'swift'}));
    const output=ConvertMethodSource('Raw','function()/*#string*/{return "\uD800\\0";}',{target:'swift'});
    assert.match(output,/MuScalar.text\(\[55296,0\]\)/);
});
test('Direct Swift rejects unsupported collection and string forms', () => {
    for (const source of rejected) assert.throws(()=>ConvertMethodSource('Probe',source,{target:'swift'}),SyntaxError);
    assert.throws(()=>ConvertMethodSource('Key','function(/*#Dictionary<Map,int>*/x){}',{target:'swift'}),{code:'SWIFT_UNSUPPORTED_KEY_TYPE'});
});
