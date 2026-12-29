import test from 'node:test';
import assert from 'node:assert/strict';
import {ConvertMethodSource} from 'gulp-mu-js2xxl';
const text='function()/*#double*/{return 2.5;}';
const artifact={kind:'mu.annotated-source',schemaVersion:1,sourceId:'method.js',original:text,text,mappings:[{generatedStart:0,generatedEnd:text.length,originalStart:0,originalEnd:text.length,line:1,column:1}]};
test('structured method output stays string with opt-in method provenance',()=>{
 const sourceMap=[];
 const result=ConvertMethodSource('Run',artifact,{sourceMap});
 assert.equal(result,ConvertMethodSource('Run',text));
 assert.equal(sourceMap[0].precision,'method');assert.equal(sourceMap[0].generatedEnd,result.length);
 assert.deepEqual(sourceMap[0].inputMappings,artifact.mappings);
});
for(const mutate of [x=>x.schemaVersion=2,x=>x.text+=' ',x=>x.mappings[0].line=2,x=>x.mappings[0].originalStart=-1,x=>x.mappings=[]])test('reject invalid artifact '+mutate,()=>{
 const value=structuredClone(artifact);mutate(value);
 assert.throws(()=>ConvertMethodSource('Run',value),{code:'INVALID_SOURCE_ARTIFACT'});
});
