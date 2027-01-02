import test from 'node:test';
import assert from 'node:assert/strict';
import {compileSource} from 'gulp-mu-xxl2js';
import {AnalyzeProject, ConvertProject, CompileXXL2JS, DescribeNativeType} from 'gulp-mu-js2xxl';
import {FrontendLanguages, ResolveFrontendLanguage} from 'gulp-mu-js2xxl/languages';

test('frontend registry is shared, immutable and input-only',()=>{
    assert.equal(FrontendLanguages.schemaVersion,1);
    for(const entry of FrontendLanguages.languages) {
        for(const name of [entry.id,...entry.aliases,...entry.extensions])
            assert.equal(ResolveFrontendLanguage(name.toUpperCase()),entry.id);
    }
    assert.throws(()=>FrontendLanguages.languages.pop(),TypeError);
    assert.throws(()=>ResolveFrontendLanguage('php'),{code:'UNSUPPORTED_INPUT_LANGUAGE'});
});

test('native types retain generic, enum, collection, nullable and array nesting',()=>{
    const enums={State:{underlying:'uint',values:{Ready:1,End:4294967295}}};
    const t=DescribeNativeType('Box<System.Collections.Generic.Dictionary<string,List<State?[]>>>',enums);
    assert.equal(t.kind,'generic');
    const dict=t.arguments[0];
    assert.equal(dict.kind,'collection');
    const nullable=dict.arguments[1].arguments[0].element;
    assert.equal(nullable.kind,'nullable');
    assert.equal(nullable.element.values.End,4294967295);
    assert.throws(()=>DescribeNativeType('Dictionary<int>'),{code:'INVALID_NATIVE_TYPE'});
    assert.throws(()=>DescribeNativeType('List<int> trailing'),{code:'INVALID_NATIVE_TYPE'});
    assert.throws(()=>DescribeNativeType('State',{State:{underlying:'uint',values:{Bad:-1}}}),{code:'INVALID_ENUM'});
});

test('link functions and classes across files and preserve declaration ownership',async()=>{
    const files={
        'src/use.ts':'import { Reader } from "./reader.js";\nexport class User { Echo(x:number):number { return new Reader().Read(x); }}',
        'src/reader.ts':'export class Reader { Read(x:number):number {return x;} }'
    };
    const r=await ConvertProject({files,language:'ts',via:'ts',targets:['php','swift']});
    assert.deepEqual(r.outputs[0].classes.map(c=>c.name),['Reader','User']);
    assert.deepEqual(r.contract.symbols[0].dependencies,['src/reader.ts#Reader']);
    assert.equal(r.contract.symbols[0].original.line,2);
    const missing=await AnalyzeProject({files:{'src/use.ts':files['src/use.ts']},language:'ts',targets:['php','swift']});
    assert.ok(!missing.compatible && missing.targets.every(t=>t.diagnostics[0].code==='MODULE_NOT_FOUND'));
    await assert.rejects(ConvertProject({files:{'a.ts':files['src/reader.ts'],'b.ts':files['src/reader.ts']},language:'ts'}),
        {stage:'link',sourceId:'b.ts',code:'DUPLICATE_PROJECT_SYMBOL'});
});

test('multiple independent C# units reach both generators with canonical aliases',async()=>{
    const files={'A.cs':'public static class A {public static int First(int value)=>value;}',
        'B.cs':'public static class B {public static uint Second(uint value)=>value;}'};
    const result=await ConvertProject({files,language:'c-sharp',targets:['GoLang','Kotlin']});
    assert.deepEqual(result.contract.symbols.map(s=>s.sourceId),Object.keys(files));
    assert.deepEqual(result.outputs[0].methods.map(m=>m.name),['First','Second']);
});

test('a linked C# frontend supplies native metadata, symbol ids and exact source spans',async()=>{
    const files={'Domain.cs':'// ü\r\npublic enum Status : uint { Ready = 1 }',
        'Read.cs':'// example\r\npublic static uint Bad(uint n) => n / 2;'};
    const source=files['Read.cs'];
    const span=text=>({sourceId:'Read.cs',start:source.indexOf(text),end:source.indexOf(text)+text.length});
    let calls=0;
    async function projectFrontend(req){
        calls++;
        assert.deepEqual(req.files,files);
        assert.equal(req.registry.schemaVersion,1);
        const js='export function Bad(/*#uint*/n)/*#uint*/{return n / 2;}';
        const result=compileSource(js,{language:'js',targets:['js']});
        result.inputLanguage='csharp';
        result.declarations[0].native='Status';
        result.project={schemaVersion:1,enums:{Status:{underlying:'uint',values:{Ready:1}}},symbols:[
            {name:'Bad',id:'Domain.Bad',location:span('Bad'),mappings:[{offset:js.indexOf('n / 2')-js.indexOf('function'),...span('n / 2')}]}
        ]};
        return result;
    }
    const report=await AnalyzeProject({files,projectFrontend,targets:['php','Swift','python']});
    assert.equal(calls,1);
    assert.equal(report.contract.declarations[0].descriptor.kind,'enum');
    assert.equal(report.contract.symbols[0].id,'Domain.Bad');
    assert.deepEqual(report.targets.map(t=>t.compatible),[false,true,false]);
    const d=report.targets[0].diagnostics[0];
    assert.deepEqual([d.code,d.sourceId,d.line,d.column,d.locationBasis],
        ['PORTABLE_INTEGER_PROFILE','Read.cs',2,source.split('\n')[1].indexOf('n / 2')+1,'expression']);
    const input=await projectFrontend({files,registry:FrontendLanguages});
    assert.equal(JSON.parse(JSON.stringify(d)).message,d.message);
    const symbol=input.project.symbols[0];
    delete symbol.id;
    await assert.rejects(CompileXXL2JS(input,{files}),{code:'INVALID_PROJECT_METADATA'});
    symbol.id='Domain.Bad';
    input.project.symbols[0].location.end=999;
    await assert.rejects(CompileXXL2JS(input,{files}),{code:'INVALID_PROJECT_LOCATION'});
});

test('preflight normalizes aliases, accepts uint and rejects unsupported integer expressions',async()=>{
    const r=await AnalyzeProject({language:'cs',source:'public static class D {public static uint Echo(uint n)=>n;}',
        targets:['py','PHP8','GoLang','kt']});
    assert.equal(r.compatible,true);
    assert.deepEqual(r.targets.map(t=>t.target),['python','php','go','kotlin']);
    assert.ok(!Object.hasOwn(r,'outputs'));
});

test('linking checks syntax before removing import statements',async()=>{
    await assert.rejects(ConvertProject({language:'ts',files:{'a.ts':"import { X from './b';"}}),
        {code:'INVALID_PROJECT_SYNTAX',stage:'link',sourceId:'a.ts'});
});
