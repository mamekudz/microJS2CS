import test from 'node:test';
import assert from 'node:assert/strict';
import { compileSource } from 'gulp-mu-xxl2js';
import { ConvertProject, ProjectDiagnostic } from 'gulp-mu-js2xxl';
import { CompileXXL2JS } from 'gulp-mu-js2xxl/compiler';

const targets = ['cs','cpp','java','swift','php','rust','wasm','kotlin','python','go'];
const source = 'public class Scale { public double Twice(double value) => value * 2.0; }';

test('one class declaration reaches all ten generators on both paths', async () => {
    const input = compileSource(source, {language:'cs'});
    const results = [];
    for (const via of ['javascript','typescript']) {
        const { contract, outputs } = await CompileXXL2JS(input, {source, via, targets});
        assert.equal(contract.schemaVersion, 1);
        assert.equal(contract.symbols[0].members[0].result, 'double');
        assert.deepEqual(outputs.map(o => o.target), targets);
        for (const out of outputs) {
            assert.equal(out.classes[0].name, 'Scale');
            assert.match(out.classes[0].source, out.target === 'swift' ? /__mu_Scale_member_0/ : /Twice/);
        }
        results.push(outputs);
    }
    assert.deepEqual(results[0], results[1]);
});

test('native signature types survive TypeScript-only handoff, including duplicate parameter names', async () => {
    const source = `public static class Numbers {
        public static int Signed(int value) => value;
        public static uint Unsigned(uint value) => value;
        public static double Real(double value) => value;
    }`;
    const result = compileSource(source, {language:'cs',targets:['typescript']});
    const {contract,outputs} = await CompileXXL2JS(JSON.parse(JSON.stringify(result)), {source, targets:['cs','swift']});
    assert.equal(contract.via, 'typescript');
    assert.deepEqual(contract.symbols.map(s => s.parameters[0].type), ['int','uint','double']);
    assert.deepEqual(contract.symbols.map(s => s.result), ['int','uint','double']);
    assert.match(outputs[0].methods[1].source, /uint Unsigned\(uint value\)/);
    assert.match(outputs[1].methods[1].source, /UInt32/);
    result.outputs[0].code = result.outputs[0].code.replace('/*#uint*/','');
    await assert.rejects(CompileXXL2JS(result), {code:'XXL2JS_TYPE_MISMATCH',stage:'handoff'});
});

test('complete class metadata includes field, accessor pair and constructor', async () => {
    const source = "public class Counter {\n    public double Value { get; set; }\n    public Counter(double value) { Value = value; }\n    public double Add(double n) { Value += n; return Value; }\n}";
    const { contract, outputs } = await ConvertProject({source, via:'typescript', targets:['swift','php']});
    assert.deepEqual(contract.symbols[0].members.map(m => m.kind), ['field','get','set','constructor','method']);
    assert.equal(contract.symbols[0].members[0].type, 'double');
    assert.match(outputs[1].classes[0].source,/mu_set_Value/);
});

test('original C# error positions and backend declaration anchors are distinct', async () => {
    const sourceId = 'Logic.cs';
    await assert.rejects(ConvertProject({sourceId, source:'public class C {\n public decimal Bad(decimal x)=>x;\n}'}),
        {name:'ProjectDiagnostic',code:'UNSUPPORTED_TYPE',stage:'frontend',sourceId,line:2,column:9,locationBasis:'frontend'});
    const source = 'public static class C {\r\n // Bad()\r\n public static double Good(double x)=>x;\r\n public static uint Bad(uint n)=>n / 2u;\r\n}';
    await assert.rejects(ConvertProject({sourceId, source, targets:['cs','php']}), error => {
        assert.ok(error instanceof ProjectDiagnostic && error.cause instanceof SyntaxError);
        assert.equal(error.code,'PORTABLE_INTEGER_PROFILE');
        assert.deepEqual([error.stage,error.sourceId,error.target,error.symbol,error.line,error.column,error.locationBasis],
            ['backend',sourceId,'php','Bad',4,21,'declaration']);
        return true;
    });
});

test('invalid inputs never fall back to another path or run user code', async () => {
    await assert.rejects(ConvertProject({source,targets:['php','php']}), {code:'UNSUPPORTED_TARGET'});
    await assert.rejects(CompileXXL2JS(null), {code:'INVALID_XXL2JS_RESULT'});
    const input = compileSource('export function Echo(/*#int*/x)/*#int*/{return x;}',{language:'js',targets:['js']});
    await assert.rejects(CompileXXL2JS(input,{via:'typescript'}), {code:'INVALID_XXL2JS_OUTPUT'});
    input.outputs[0].code += '\nglobalThis.__muInvalidModule = true;';
    await assert.rejects(CompileXXL2JS(input), {stage:'handoff'});
    assert.equal(globalThis.__muInvalidModule, undefined);
});

test('language aliases normalize before frontend selection and default file naming', async () => {
    const input = compileSource(source, {language:'cs',targets:['javascript']});
    for (const [expected, suffix, aliases] of [
        ['csharp', 'cs', ['csharp','cs','CS','c#','C#',' CSharp ']],
        ['typescript','ts',['ts','TS','TypeScript']],
        ['javascript','mjs',['js','JS','JavaScript']]
    ]) {
        for (const language of aliases) {
            const frontend = (text, options) => {
                if (text !== source) return compileSource(text, options);
                assert.equal(options.language, expected);
                assert.equal(options.fileName, 'input.' + suffix);
                return {...input, inputLanguage:expected};
            };
            const result = await ConvertProject({source, language, frontend});
            assert.equal(result.contract.language, expected);
        }
    }
    const viaTS = await ConvertProject({source, language:'C#', via:'TS', targets:['C++','rs','WebAssembly']});
    assert.equal(viaTS.contract.via,'typescript');
    assert.deepEqual(viaTS.outputs.map(o=>o.target),['cpp','rust','wasm']);
    await assert.rejects(ConvertProject({source,targets:['C#','cs']}), {code:'UNSUPPORTED_TARGET'});
    for (const language of ['php','c++','unknown','']) {
        await assert.rejects(ConvertProject({source,language}), {
            code:'UNSUPPORTED_INPUT_LANGUAGE',stage:'input'
        });
    }
});
