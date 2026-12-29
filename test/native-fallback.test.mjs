import assert from 'node:assert/strict';
import test from 'node:test';
import {ConvertMethodSource,SelectSource} from 'gulp-mu-js2xxl';
const Wrap = body => `function(/*#int*/x)/*#double*/{\n/*@ONLY_ANY_OF:CS,CPP\n${body}\n//@END*/\nreturn x+0.5;\n}`;
for(const target of ['cs','cpp']) {
 const context={target,variants:[target==='cs'?'CS':'CPP']};
 test(`${target}: omit only the final fallback after an unconditional native return`,()=>{
  const source=Wrap('return x + 0.5;');
  const result=ConvertMethodSource('Run',source,context);
  assert.equal((result.match(/return /g)||[]).length,1);
  assert.equal(Function('return ('+source+')')()(3),3.5);
  assert.match(SelectSource(source,['JS']).source,/return x\+0.5/);
 });
 for(const body of ['if (x > 0) return x;','while (x > 0) { return x; }','Touch();','// return x;\nTouch();','const char* text = "return x;";']) {
  test(`${target}: retain reachable or unproven fallback: ${body}`,()=>{
   assert.match(ConvertMethodSource('Run',Wrap(body),context),/return \(\(double\)\(x\) \+ \(double\)\(0\.5\)\);/);
  });
 }
 test(`${target}: conditional enclosing statement does not eliminate outer fallback`,()=>{
  const source='function(/*#int*/x)/*#double*/{if(x>0){\n/*@ONLY_ANY_OF:CS,CPP\nreturn x;\n//@END*/\n}\nreturn 0.5;\n}';
  assert.match(ConvertMethodSource('Run',source,context),/return 0\.5;/);
 });
}
