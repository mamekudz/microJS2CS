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
    test(`${target}: compound writes to instance and static fields use the declared storage type`, () => {
        for (const op of ['&=', '|=', '^=', '<<=', '>>=', '>>>=']) {
            const source = `function(/*#double*/mask)/*#int*/{return this.flags ${op} mask;}`;
            const options = {target, className:'Bits', types:{flags:'int'}};
            const own = ConvertMethodSource('Apply', source, options);
            assert.equal(own.split(target==='cpp'?'this->flags':'this.flags').length-1, 2);
            assert.match(own, target==='cpp'?/mu_js::checked_int32/:/MuJs\.Runtime\.CheckedInt32/);
            const shared = ConvertMethodSource('Apply', source, {...options,static:true,staticMembers:['flags']});
            assert.equal(shared.split(target==='cpp'?'Bits::flags':'Bits.flags').length-1, 2);
            assert.doesNotMatch(shared, /this[.\-]/);
        }
    });
    test(`${target}: property receiver and RHS are evaluated once, in order`, () => {
        const source = 'function()/*#double*/{return this.Choose().flags ^= this.Change();}';
        const text = ConvertMethodSource('Apply', source, {
            target, className:'Bits', types:{flags:'double'},
            methodSignatures:{Choose:{returnType:'Bits',parameters:[]}}
        });
        assert.equal(text.match(/Choose\(\)/g)?.length, 1);
        assert.equal(text.match(/Change\(\)/g)?.length, 1);
        assert.ok(text.indexOf('Choose()') < text.indexOf('flags'));
        assert.ok(text.indexOf('flags') < text.indexOf('Change()'));
        assert.ok(text.indexOf('Change()') < text.lastIndexOf('flags'));
        const collision = ConvertMethodSource('Mix', 'function(/*#Bits*/obj,/*#int*/muShiftTemporary0){obj.flags|=muShiftTemporary0;}', {
            target, className:'Bits', types:{'obj.flags':'int'}
        });
        assert.match(collision, /(?:auto|var) muShiftTemporary1 = obj;/);
    });
    test(`${target}: indexed assignments retain receiver, index and RHS order`, () => {
        for (const op of ['&=', '|=', '^=', '<<=', '>>=', '>>>=']) {
            const output = ConvertMethodSource('Apply', 'function(/*#int*/i)/*#double*/{return this.Data()[i++]' + op + 'this.Mask();}', {
                target, methodSignatures:{Data:{returnType:'double[]',parameters:[]}}
            });
            for (const token of ['Data()', 'i++', 'Mask()']) assert.equal(output.split(token).length, 2);
            assert.ok(output.indexOf('Data()') < output.indexOf('i++'));
            assert.ok(output.indexOf('i++') < output.indexOf('Mask()'));
            assert.match(output, /checked_int32\(i\+\+\)|CheckedInt32\(i\+\+\)/);
        }
    });
    test(`${target}: dynamic property keys dispatch only to declared numeric fields`, () => {
        const output = ConvertMethodSource('Apply', 'function(/*#Owner*/o,/*#string*/k)/*#double*/{return o[k] ^= 1;}', {
            target, referenceTypes:['Owner'], types:{'o.bits':'int','o.wide':'double','o.title':'string',other:'int'}
        });
        assert.match(output, /[.>]bits/);
        assert.match(output, /[.>]wide/);
        assert.doesNotMatch(output, /title|other/);
        assert.match(output, /KeyNotFoundException|out_of_range/);
        assert.equal(output.split(' = k;').length, 2);
    });
    test(`${target}: reject incompatible indices and element types`, () => {
        for (const [type,key] of [['int[]','"x"'],['List<bool>','1'],['Dictionary<string,int>','42'],['Dictionary<int,string>','2']]) {
            assert.throws(() => ConvertMethodSource('Bad','function(/*#'+type+'*/a){a['+key+']|=2;}',{target}),
                {code:'UNSUPPORTED_BITWISE_ASSIGNMENT_TARGET'});
        }
    });
    test(`${target}: reject unknown receivers, untyped keys and nonnumeric property writes`, () => {
        for (const [source,types] of [
            ['this.unknown',{}], ['this.flags',{flags:'bool'}], ['this.flags',{flags:'string'}],
            ['this[key]',{flags:'int'}], ['this.Get().flags',{flags:'int'}], ['this.data[0]',{data:'bool[]'}]
        ]) {
            assert.throws(()=>ConvertMethodSource('Bad', 'function(){'+source+'|=3;}', {target,types}),
                {code:'UNSUPPORTED_BITWISE_ASSIGNMENT_TARGET'});
        }
    });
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
            for (const source of [`function(/*#string[]*/a){a[0]${op}3;}`,`function(/*#bool*/a){a${op}3;}`]) {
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
        assert.throws(() => ConvertMethodSource('Element','function(/*#bool[]*/a)/*#double*/{return a[0]>>=1;}',{target}),{code:'UNSUPPORTED_SHIFT_ASSIGNMENT_TARGET'});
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
