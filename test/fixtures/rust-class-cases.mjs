import {readFileSync} from 'node:fs';
const Fn = source => ({kind:'function',source});
export const models = {
    Base: {modelInfo:{id:1,isVirtual:true,properties:{value:{type:'int',default:1}},methodes:{
        Change:Fn('function(/*#int*/v){this.value=v;}'),
        OnCommand:Fn('function(/*#int*/v=7)/*#int*/{return v+this.value;}')
    }}},
    Left:{modelInfo:{id:2,isVirtual:true,inherits:['Base'],properties:{other:{type:'int',default:2}}}},
    Right:{modelInfo:{id:3,isVirtual:true,inherits:['Base'],properties:{other:{type:'int',default:3}}}},
    Concrete:{modelInfo:{id:4,inherits:['Left','Right'],methodes:{
        OnIntoLife:Fn('function()/*#bool*/{this.Base_Change(this.other+3);this.OnCommand=this.Base_OnCommand;return true;}'),
        OnIntoMorph:Fn('function()/*#bool*/{return this.value>0;}')
    }}}
};
// Generated through µVary; the unit test checks this inert fixture against the
// live composer. Native package-consumer gates need no hidden dev dependency.
export const composition=JSON.parse(readFileSync(new URL('./rust-class-artifact.json',import.meta.url),'utf8'));
export const classOptions={types:{_landscape:'int',_conf:'int'}};
