import assert from 'node:assert/strict';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {LanguageRegistry,LanguageVariants} from '../src/languages.mjs';
import {SelectSource} from '../src/source.mjs';

const root=resolve(process.argv[2]??'../microVary/implementations/javascript/src');
const {ComposeModels}=await import(pathToFileURL(join(root,'inheritance.mjs')));
const {SelectMethodSource}=await import(pathToFileURL(join(root,'class-source.mjs')));
let checks=0;
for(const language of LanguageRegistry)for(const other of LanguageRegistry) {
    const models={A:{modelInfo:{properties:{chosen:{type:'double',default:1,variants:[language.tag]}}}}};
    const variants=LanguageVariants({language:other.id,tags:['Custom']});
    const plan=ComposeModels(models,{variants});
    assert.equal(Object.hasOwn(plan.properties,'chosen'),language.id===other.id);
    const text=`//@ONLY_ANY_OF:${language.tag}\nselected();\n//@END`;
    assert.equal(SelectMethodSource(text,variants).includes('selected();'),language.id===other.id);
    checks+=2;
}
for(const language of LanguageRegistry)for(const other of LanguageRegistry)for(const kind of ['ONLY','NEVER'])for(const match of ['ANY','ALL']) {
    const variants=LanguageVariants({language:other.id,tags:['Custom']});
    const text=`//@${kind}_${match}_OF:${language.tag},Custom\nselected();\n//@END`;
    const selected=SelectSource(text,variants);
    const converter=[selected.source,...selected.raw.values()].join('\n').includes('selected();');
    const vary=SelectMethodSource(text,variants,'declared').includes('selected();');
    assert.equal(vary,converter);checks++;
}
const variants=LanguageVariants({language:'javascript',profile:'browser',tags:['Custom']});
const all='//@ONLY_ALL_OF:JS,WJS\nselected();\n//@END';
assert.equal(SelectMethodSource(all,variants).includes('selected();'),false);
assert.equal(SelectMethodSource(all,variants,'declared').includes('selected();'),true);
console.log(JSON.stringify({status:'passed',checks,scope:'muVary property variants and converter-compatible ONLY/NEVER ANY/ALL opt-in',legacyAllPreserved:true}));
