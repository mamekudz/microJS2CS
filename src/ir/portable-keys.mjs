export const KeyReferences=new Set(['GeneralIterator','KeyObject','NumberMap','NumberSet','BooleanMap','BooleanSet','KeyMap','KeySet','NumberIterator','BooleanIterator','KeyIterator','NumberStep','BooleanStep','KeyStep']);
export const KeyArrays=new Set(['NumberArray','BooleanArray','KeyArray']);
export const KeyFunctions=new Set(['NumberFunction0','NumberFunction','NumberFunction2','NumberFunction3','BooleanFunction0','BooleanFunction1','BooleanFunction2','BooleanFunction3']);
export function ToPortableKey(value,fail) {
    if(value.type==='Key')return value;
    const conversion=({'Number64':'Number','Boolean':'Boolean','String':'String'})[value.type] ?? (KeyReferences.has(value.type)?'Reference':KeyArrays.has(value.type)||KeyFunctions.has(value.type)?value.type:null);
    if(!conversion)fail('PORTABLE_KEY_TYPE',value.type);
    return {kind:'KeyBox',type:'Key',conversion,value,effect:value.effect,span:value.span};
}
