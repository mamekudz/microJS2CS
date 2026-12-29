import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {ConvertMethodSource,ConvertClass} from 'gulp-mu-js2xxl';
const root=resolve(process.argv[2]??'..');
const Filter=createRequire(import.meta.url)(resolve(root,'gulp-mu-build-filter/index.js'));
const {GenerateClass}=await import(pathToFileURL(resolve(root,'microVary/implementations/javascript/src/class-generator.mjs')));
const original='function(/*#int*/value)/*#double*/{\r\n/*-- @<BUILD_ONLY_AT_RELEASES:Development --*/\r\nreturn 42;\r\n/*-- @>BUILD_ONLY_AT_RELEASES --*/\r\nreturn 42;\r\n}';
const options={outputProfile:'structured-v1',sourceId:'fixtures/measure.js',release:'Production'};
const artifact=Filter({text:original,...options});
assert.equal(artifact.schemaVersion,1);
assert.equal(artifact.mappings[1].line,5); // Identical removed/retained lines must not be confused.
assert.equal(artifact.mappings[1].originalStart,original.lastIndexOf('return 42;'));
assert.equal(artifact.text,Filter({text:original,release:'Production',outputProfile:'annotated-v1'}));
const roundtrip=JSON.parse(JSON.stringify(artifact));
const direct=[];assert.equal(ConvertMethodSource('Measure',roundtrip,{sourceMap:direct}),ConvertMethodSource('Measure',artifact.text));
assert.equal(direct[0].sourceId,options.sourceId);
const models={Sample:{modelInfo:{id:1,methodes:{Measure:{kind:'function',source:artifact.text,sourceArtifact:roundtrip}}}}};
const generated=GenerateClass(models);
assert.deepEqual(JSON.parse(JSON.stringify(generated.sourceOrigins.Sample_Measure)),roundtrip);
for(const target of ['cs','cpp']){
 const sourceMap=[];
 const result=ConvertClass(generated,{target,types:{_landscape:'int',_conf:'int'},sourceMap});
 assert.ok(result.includes('Sample_Measure'));
 assert.equal(sourceMap.find(m=>m.method==='Sample_Measure').inputMappings[1].line,5);
}
const bad=structuredClone(roundtrip);bad.mappings[1].originalStart=0;
assert.throws(()=>ConvertMethodSource('Measure',bad),{code:'INVALID_SOURCE_ARTIFACT'});
assert.throws(()=>GenerateClass({Sample:{modelInfo:{id:1,methodes:{Measure:{kind:'function',source:artifact.text,sourceArtifact:bad}}}}}),{code:'INVALID_SOURCE_ARTIFACT'});
const unsupported=Filter({text:'function(){eval("x");}',...options});
assert.throws(()=>ConvertMethodSource('Bad',unsupported),e=>e.origin?.sourceId===options.sourceId&&e.origin.precision==='method');
const stream=Filter(options);stream.end({path:'input.js',isNull:()=>false,isBuffer:()=>true,isStream:()=>false,contents:Buffer.from(original)});
for await(const file of stream){assert.deepEqual(file.muSourceArtifact,artifact);assert.equal(file.contents.toString(),artifact.text);}
console.log('Structured source: CRLF, duplicate lines, JSON, Gulp, µVary, C#/C++ generation, diagnostics and invalid maps passed.');
