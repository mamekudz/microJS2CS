import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PrepareClassArtifact} from '../src/prepare-class.mjs';
import {ConvertClass} from '../src/class.mjs';

const source='class Point { constructor(/*#double*/x,/*#bool*/ok){this.x=x;this.ok=ok;} Read(/*#double*/v)/*#double*/{return this.x+v;} Active()/*#bool*/{return this.ok;} }';
const artifact=PrepareClassArtifact(source,{types:{x:'double',ok:'bool'}});
test('prepared scalar data classes emit native classes for all portable targets',()=>{
    for(const target of ['python','kotlin','go']) {
        const output=ConvertClass(artifact,{target});
        assert.match(output,/MuClass_Point/);
        assert.match(output,/Field0/);
        assert.match(output,/Read/);
    }
});
test('unsupported class behavior is rejected explicitly',()=>{
    const invalid=[
        'class Point { constructor(/*#double*/x){this.x=x;} Read()/*#double*/{[this.x]=[1];return 1;} }',
        'class Point { constructor(/*#double*/x){if(x) this.x=x;} }',
        'class Point { constructor(/*#double*/x){this.x=x;} Read()/*#double*/{return this["x"];} }',
        'class Point { constructor(/*#double*/x){this.x=x;} static Read()/*#double*/{return 1;} }',
        'class Point extends Base { constructor(/*#double*/x){this.x=x;} }',
        'class Point { constructor(/*#double*/x){this.x=x;} x()/*#double*/{return 1;} }'
    ];
    for(const text of invalid) for(const target of ['python','kotlin','go']) assert.throws(()=>ConvertClass({metadata:{className:'Point',types:{x:'double'}},swiftClass:{source:text}},{target}),{code:'PORTABLE_CLASS_PROFILE'});
});
test('injected field names cannot collide with user identifiers',()=>{
    const text='class Point { constructor(/*#double*/x){this.x=x;} Read(/*#double*/muFieldParam0,/*#double*/_muFieldParam0)/*#double*/{return this.x+muFieldParam0+_muFieldParam0;} }';
    const prepared=PrepareClassArtifact(text,{types:{x:'double'}});
    for(const target of ['python','kotlin','go']) assert.doesNotThrow(()=>ConvertClass(prepared,{target}));
});
test('prepared bases support inherited fields while mismatched overrides are rejected',()=>{
    const base='class Base {constructor(/*#double*/x){this.x=x;} Read()/*#double*/{return this.x;}}';
    const child='class Point extends Base {constructor(/*#double*/x,/*#double*/y){super(x);this.y=y;} Sum()/*#double*/{return this.x+this.y;}}';
    const prepared=PrepareClassArtifact(child,{types:{x:'double',y:'double'},bases:{Base:base}});
    for(const target of ['python','kotlin','go']) {
        const output=ConvertClass(prepared,{target});
        assert.match(output,/MuClass_Base/);
        assert.match(output,/MuClass_Point/);
        const overridden=PrepareClassArtifact('class Point extends Base {constructor(/*#double*/x){super(x);} Read(/*#double*/v)/*#double*/{return v;}}',{types:{x:'double'},bases:{Base:base}});
        assert.throws(()=>ConvertClass(overridden,{target}),{code:'PORTABLE_CLASS_PROFILE'});
    }
});
test('super method calls require a known numeric base signature',()=>{
    const base='class Base {constructor(/*#double*/x){this.x=x;} Read(/*#double*/v)/*#double*/{return this.x+v;}}';
    for(const target of ['python','kotlin','go']) {
        const valid=PrepareClassArtifact('class Point extends Base {constructor(/*#double*/x){super(x);} Read(/*#double*/v)/*#double*/{return super.Read(v)+1;}}',{types:{x:'double'},bases:{Base:base}});
        assert.doesNotThrow(()=>ConvertClass(valid,{target}));
        const invalid=PrepareClassArtifact('class Point extends Base {constructor(/*#double*/x){super(x);} Read(/*#double*/v)/*#double*/{return super.Missing(v);}}',{types:{x:'double'},bases:{Base:base}});
        assert.throws(()=>ConvertClass(invalid,{target}),{code:'PORTABLE_CLASS_PROFILE'});
    }
});
