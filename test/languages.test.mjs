import {test} from 'node:test';
import assert from 'node:assert/strict';
import {LanguageRegistry,ResolveLanguage,LanguageVariants} from '../src/languages.mjs';
import {SelectSource} from '../src/source.mjs';
test('language IDs and aliases are unambiguous and immutable',()=>{
    const ids=new Set();
    for(const entry of LanguageRegistry)for(const id of [entry.id,...entry.aliases]){assert.ok(!ids.has(id));ids.add(id);assert.equal(ResolveLanguage(id.toUpperCase()),entry);}
    assert.throws(()=>LanguageRegistry[0].aliases.push('other'),TypeError);
    assert.equal(ResolveLanguage('C#').id,'csharp');
    assert.throws(()=>ResolveLanguage('wasm'),{code:'UNKNOWN_LANGUAGE_ID'});
    assert.throws(()=>ResolveLanguage('UCS'),{code:'UNKNOWN_LANGUAGE_ID'});
});
test('profiles and artifacts become explicit legacy-compatible variant tags',()=>{
    assert.deepEqual(LanguageVariants({language:'cs',profile:'unity',tags:['Desktop','Desktop']}),['CS','UCS','Desktop']);
    assert.deepEqual(LanguageVariants({language:'js',profile:'browser'}),['JS','WJS']);
    assert.deepEqual(LanguageVariants({language:'rust',artifact:'webassembly'}),['RUST','WASM']);
    assert.throws(()=>LanguageVariants({language:'python',profile:'unity'}),{code:'UNKNOWN_LANGUAGE_PROFILE'});
    assert.throws(()=>LanguageVariants({language:'python',tags:['a,b']}),TypeError);
    const selected=SelectSource('//@ONLY_ALL_OF:JS,WJS\nvisible\n//@END\n//@NEVER_ANY_OF:JS\nhidden\n//@END',LanguageVariants({language:'javascript',profile:'browser'}));
    assert.match(selected.source,/visible/);assert.doesNotMatch(selected.source,/hidden/);
});
