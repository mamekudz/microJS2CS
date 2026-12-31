import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {resolve,join} from 'node:path';
import {LanguageRegistry,LanguageVariants} from '../src/languages.mjs';
const root=resolve(process.argv[2]??'../gulp-mu-build-filter');
const Filter=createRequire(import.meta.url)(join(root,'index.js'));
let checks=0;
for(const language of LanguageRegistry)for(const other of LanguageRegistry)for(const kind of ['ONLY','NEVER'])for(const match of ['ANY','ALL']) {
    const cmd=`BUILD_${kind}_AT_${match}_VARIANTS`;
    const text=`/*-- @<${cmd}:${language.tag} --*/\nselected();\n/*-- @>${cmd} --*/\nalways();`;
    const output=Filter({text,strict:true,outputProfile:'annotated-v1',variants:LanguageVariants({language:other.id}).join(',')});
    const included=kind==='ONLY'?language.id===other.id:language.id!==other.id;
    assert.equal(output.includes('selected();'),included);assert.ok(output.includes('always();'));checks++;
}
console.log(JSON.stringify({status:'passed',filterVersion:createRequire(import.meta.url)(join(root,'package.json')).version,checks,scope:'Generic build tags; existing filter read only'}));
