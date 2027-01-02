import test from 'node:test';
import { exceptionCases } from './fixtures/swift-exception-cases.mjs';
import assert from 'node:assert/strict';
import { ConvertMethodSource, ConvertClass } from 'gulp-mu-js2xxl';
import { PrepareClassArtifact } from 'gulp-mu-js2xxl/class';

test('Swift lowers direct standard errors and thrown values as terminal statements', () => {
    for (const name of ['Error', 'RangeError', 'TypeError', 'ReferenceError', 'SyntaxError', 'URIError', 'EvalError']) {
        for (const prefix of ['', 'new ']) {
            const output = ConvertMethodSource('Fail', `function()/*#double*/{throw ${prefix}${name}("bad");}`, { target: 'swift' });
            assert.ok(output.includes(`MuScalar.throwError("${name}", MuScalar.text(`));
            assert.doesNotMatch(output, /Missing scalar return/);
        }
    }
    for (const value of ['"message"', '42', 'null', 'undefined', 'true']) {
        const output = ConvertMethodSource('Fail', `function()/*#double*/{throw ${value};}`, { target: 'swift' });
        assert.match(output, /MuScalar.throwValue\(/);
        assert.doesNotMatch(output, /Missing scalar return/);
    }
});

test('Swift treats throws as terminal in switch cases, branches and closures', () => {
    const output = ConvertMethodSource('Fail', 'function(/*#int*/x)/*#double*/{switch(x){case 0:throw new Error();default:throw new RangeError("bad");}}', { target: 'swift' });
    assert.doesNotMatch(output, /fallthrough/);
    const closure = ConvertMethodSource('Closure', 'function()/*#double*/{const /*#value*/f=()=>{throw new Error("closure");};return f();}', { target: 'swift' });
    assert.match(closure, /MuScalar.throwError/);
    const branch = ConvertMethodSource('Branch', 'function(/*#bool*/b)/*#double*/{if(b)throw new Error("yes");else throw "no";}', { target: 'swift' });
    assert.doesNotMatch(branch, /Missing scalar return/);
});

test('Swift keeps unsupported exception forms and shadowed constructors explicit', () => {
    for (const source of [
        'function(){try{throw {};}catch({message:x=x}){}}',
        'function(/*#value*/RangeError){throw new RangeError("bad");}'
    ]) assert.throws(() => ConvertMethodSource('Probe', source, { target: 'swift' }), SyntaxError);
    const custom = 'class Error { constructor() {} Fail()/*#void*/ { throw new Error(); } }';
    const output = ConvertClass(PrepareClassArtifact(custom, { target: 'swift' }), { target: 'swift' });
    assert.match(output, /Mu_Error.New/);
    assert.doesNotMatch(output, /throwError\("Error"/);
});

for (const [name, source] of Object.entries(exceptionCases)) test('Swift exception lowering: ' + name, () => {
    const output = ConvertMethodSource(name, source, { target: 'swift' });
    if (source.includes('try{')) assert.match(output, /MuJSCompletion.capture/);
    assert.match(output, /throws ->/);
});
