import assert from 'node:assert/strict';
import test from 'node:test';
import {GenerateClass} from 'gulp-mu-vary/class-generator';
import {ConvertClass,ConvertMethodSource} from 'gulp-mu-js2xxl';

test('C++ retains unused constructor and lifecycle parameters with maybe_unused',()=>{
 const artifact=GenerateClass({Sample:{modelInfo:{id:1}}});
 const options={types:{_landscape:'int',_conf:'int'}};
 const cpp=ConvertClass(artifact,{...options,target:'cpp'});
 assert.match(cpp,/OxydObject\(\[\[maybe_unused\]\] std::int32_t _landscape\)/);
 assert.match(cpp,/\[\[maybe_unused\]\] std::int32_t _conf/);
 const cs=ConvertClass(artifact,options);
 assert.match(cs,/OxydObject\(int _landscape\)/);
 assert.doesNotMatch(cs,/maybe_unused/);
});
test('C++ keeps unused defaults, names and parameter order without evaluating them',()=>{
 const source='function(/*#int*/unused=7,/*#int*/used=2)/*#int*/{return used;}';
 assert.match(ConvertMethodSource('Run',source,{target:'cpp'}),/Run\(\[\[maybe_unused\]\] std::int32_t unused = 7, std::int32_t used = 2\)/);
 assert.match(ConvertMethodSource('Run',source),/Run\(int unused = 7, int used = 2\)/);
});
test('parameters used only in native code remain named and unannotated',()=>{
 const source='function(/*#int*/value)/*#int*/{\n/*@ONLY_ANY_OF:CPP\nreturn value;\n//@END*/\nreturn 0;\n}';
 const cpp=ConvertMethodSource('Run',source,{target:'cpp'});
 assert.match(cpp,/Run\(std::int32_t value\)/);
 assert.doesNotMatch(cpp,/maybe_unused/);
});
test('pure IR C++ path also preserves unused parameters without C# attributes',()=>{
 const source='function(/*#double*/unused,/*#double*/used)/*#double*/{return used;}';
 assert.match(ConvertMethodSource('Run',source,{target:'cpp'}),/\[\[maybe_unused\]\] double unused, double used/);
 assert.doesNotMatch(ConvertMethodSource('Run',source),/maybe_unused/);
});
