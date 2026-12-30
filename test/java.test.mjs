import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {ConvertMethodSource,ConvertClass,JavaRuntimeSource,SelectSource} from 'gulp-mu-js2xxl';
import {PrepareClassArtifact} from 'gulp-mu-js2xxl/class';
import {languageCases,counterSource,counterTypes,stoneSource,stoneTypes,RunLanguageCase} from './fixtures/rust-language-cases.mjs';

for(const c of languageCases)test('Java: '+c.name,()=>{
    assert.ok(Object.is(RunLanguageCase(c),c.expected));
    assert.match(ConvertMethodSource(c.name,c.source,{target:'java',javaGlobals:{TABLE:'MuJs.sequence("double[]",MuJs.number(7))'}}),/public static MuJs.Value/);
});
test('Java runtime URL and class API',()=>{
    assert.match(readFileSync(JavaRuntimeSource,'utf8'),/public final class MuJs/);
    assert.match(ConvertClass(PrepareClassArtifact(counterSource,{types:counterTypes,fields:['active']}),{target:'java'}),/mu_Counter_constructor_value/);
    assert.match(ConvertClass(PrepareClassArtifact(stoneSource,{types:stoneTypes}),{target:'java',javaGlobals:{MODELS:'mu_models()'}}),/mu_ModelStone_Hit/);
});
test('Java rejects unsupported contracts before compilation',()=>{
    for(const [body,code] of [
        ['var /*#int[]*/a=[1];var /*#value*/f=x=>x;','JAVA_LOCAL_FUNCTION_SIGNATURE'],
        ['var /*#int[]*/a=[1];a.some(function(x){return x;});','JAVA_PREDICATE_REQUIRED'],
        ['var /*#int[]*/a=[1];a.some(async x=>x);','JAVA_PREDICATE_REQUIRED'],
        ['var /*#int[]*/a=[1];a.some(x=>{var y=1;return y;});','JAVA_PREDICATE_VAR'],
        ['var /*#string*/a="ab";for(const x of a){}','JAVA_SEQUENCE_REQUIRED'],
        ['var /*#int[]*/a=[1];for(const a of a){}','IR_UNINITIALIZED_BINDING'],
        ['var /*#int[]*/a=[1];a.push?.(2);','JAVA_OPTIONAL_INTRINSIC'],
        ['var /*#Dictionary<string,double>*/a={};Object.assign(a,{get x(){return 1;}});','UNSUPPORTED_PROPERTY'],
        ['return TABLE[0];','JAVA_UNBOUND_NAME'],
        ['const /*#double*/x=1;x++;return x;','IR_CONST_ASSIGNMENT'],
        ['var /*#int[]*/a=[,1];return 0;','SPARSE_ARRAY'],
        ['return Math.pow(1);','UNSUPPORTED_MATH_ARITY'],
        ['return new a.B();','UNSUPPORTED_CONSTRUCTOR']
    ])assert.throws(()=>ConvertMethodSource('Bad','function()/*#double*/{'+body+'}',{target:'java'}),{code});
    assert.throws(()=>ConvertMethodSource('Bad','function(/*#double*/x=y,/*#double*/y=2)/*#double*/{return x;}',{target:'java'}),{code:'IR_UNINITIALIZED_BINDING'});
});
test('JAVA native variants are separate and preserve target selection',()=>{
    const source='function()/*#double*/{\n/*@ONLY_ANY_OF:JAVA\nreturn MuJs.number(7);\n//@END*/\n//@ONLY_ANY_OF:JS\nreturn 7;\n//@END\n}';
    assert.equal(SelectSource(source,['JAVA']).raw.size,1);
    assert.equal(SelectSource(source,['JS']).raw.size,0);
    assert.match(ConvertMethodSource('Native',source,{target:'java'}),/return MuJs.number\(7\);/);
    assert.throws(()=>ConvertMethodSource('Native',source.replace(':JAVA',':RUST'),{target:'java'}),{code:'MISSING_JAVA_VARIANT'});
});
