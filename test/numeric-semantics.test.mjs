import assert from 'node:assert/strict';
import test from 'node:test';
import { ConvertMethodSource } from 'gulp-mu-js2xxl';
import { methods, sfc, int32Values } from './fixtures/numeric-cases.mjs';

test('ToInt32 vectors agree with an independent truncation/modulo reference', () => {
    const convert = Function('return (' + methods.ToInt32 + ')')();
    for (const value of int32Values) {
        let expected = 0;
        if (Number.isFinite(value) && value !== 0) {
            const low = BigInt.asIntN(32, BigInt(Math.trunc(value)));
            expected = Number(low);
        }
        assert.equal(convert(value), expected, String(value));
    }
});

for (const target of ['cs', 'cpp']) {
    test(`${target}: compound bitwise assignments preserve old value and single RHS evaluation`, () => {
        for (const name of Object.keys(methods).filter(n => n.startsWith('BitAssign'))) {
            const output = ConvertMethodSource(name, methods[name], {target});
            assert.doesNotMatch(output, /[&|^]=/);
            assert.match(output, /ToInt32|to_int32/);
        }
        assert.equal(Function('return ('+methods.BitAssignOrder+')')()(14),2);
        assert.equal(Function('return ('+methods.BitAssignNested+')')()(14),1);
        assert.equal(Function('return ('+methods.BitAssignOnce+')')()(7,1),200007);
        for (const op of ['&=','|=','^=']) {
            for (const source of [`function(/*#double[]*/a){a[0]${op}3;}`,`function(/*#bool*/a){a${op}3;}`]) {
                assert.throws(()=>ConvertMethodSource('Bad',source,{target}),{code:'UNSUPPORTED_BITWISE_ASSIGNMENT_TARGET'});
            }
        }
    });
    test(`${target}: compound shifts use Number coercion and preserve assignment order`, () => {
        for (const name of Object.keys(methods).filter(n => n.startsWith('ShiftAssign'))) {
            const output = ConvertMethodSource(name, methods[name], { target });
            assert.doesNotMatch(output, /(?:<<|>>|>>>)=/);
            assert.match(output, /ToInt32|to_int32|UnsignedShift|unsigned_shift/);
        }
        assert.equal(Function('return (' + methods.ShiftAssignOrder + ')')()(128),64);
        assert.equal(Function('return (' + methods.ShiftAssignNested + ')')()(128),128);
        assert.equal(Function('return (' + methods.ShiftAssignOnce + ')')()(7,1),200014);
        const collision = ConvertMethodSource('Collision',methods.ShiftAssignCollision,{target});
        assert.match(collision,/double muShiftTemporary2 = muShiftTemporary0/);
    });
    test(`${target}: compound shifts reject unsupported lvalues explicitly`, () => {
        assert.throws(() => ConvertMethodSource('Element','function(/*#double[]*/a)/*#double*/{return a[0]>>=1;}',{target}),{code:'UNSUPPORTED_SHIFT_ASSIGNMENT_TARGET'});
        assert.throws(() => ConvertMethodSource('Boolean','function(/*#bool*/a)/*#double*/{return a>>=1;}',{target}),{code:'UNSUPPORTED_SHIFT_ASSIGNMENT_TARGET'});
    });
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

test('C# narrows numeric array/list indices exactly, including nested and rectangular arrays',()=>{
    for (const name of ['ArrayComputed','ArrayWrite','ArrayDoubleIndex','ArrayIndexOnce','ArrayNested','ListComputed']) {
        assert.match(ConvertMethodSource(name,methods[name]),/\[MuJs.Runtime.CheckedInt32\(/);
    }
    const rectangular=ConvertMethodSource('Rect','function(/*#double[,]*/a,/*#int*/i)/*#double*/{return a[i-1][i+1];}');
    assert.match(rectangular,/\[MuJs.Runtime.CheckedInt32\(.*\), MuJs.Runtime.CheckedInt32\(/);
    assert.doesNotMatch(ConvertMethodSource('Dict',methods.DictionaryKey),/CheckedInt32/);
    assert.match(ConvertMethodSource('Cpp',methods.ArrayDoubleIndex,{target:'cpp'}),/checked_int32/);
});
