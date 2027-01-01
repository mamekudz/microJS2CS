export const KeyReferences=new Set(['GeneralIterator','KeyObject','NumberMap','NumberSet','BooleanMap','BooleanSet','KeyMap','KeyValueMap','KeySet','NumberIterator','BooleanIterator','KeyIterator','NumberStep','BooleanStep','KeyStep']);
export const KeyArrays=new Set(['NumberArray','BooleanArray','KeyArray']);
// One signature table drives the checker, closure IR and native adapters.
export const CallbackTypes = Object.create(null);
const annotations = Object.create(null);
const primitives = {num:'Number64', bool:'Boolean', str:'String'};
for (const [resultTag, result] of Object.entries(primitives)) {
    if (result !== 'String') {
        for (let count = 0; count <= 3; count++) {
            const suffix = resultTag === 'num' && count === 1 ? '' : count;
            const name = (resultTag === 'num' ? 'Number' : 'Boolean') + 'Function' + suffix;
            annotations[resultTag + 'fn' + suffix] = name;
            CallbackTypes[name] = { parameters:Array(count).fill('Number64'), result };
        }
    }
    for (const [argTag, arg] of Object.entries(primitives)) {
        if (arg === 'Number64' && result !== 'String') continue;
        const name = arg.replace('64','') + 'To' + result.replace('64','');
        annotations[argTag + resultTag + 'fn'] = name;
        CallbackTypes[name] = { parameters:[arg], result };
    }
}
export const CallbackAnnotations = Object.freeze(annotations);
export const KeyFunctions = new Set(Object.keys(CallbackTypes));
export function CallbackType(parameters, result) {
    for (const name of KeyFunctions) {
        const signature = CallbackTypes[name];
        if (signature.result === result && parameters.length === signature.parameters.length &&
            parameters.every((type,i) => type === signature.parameters[i])) return name;
    }
    return null;
}
export function ToPortableKey(value,fail) {
    if(value.type==='Key')return value;
    const conversion=({'Number64':'Number','Boolean':'Boolean','String':'String'})[value.type] ?? (KeyReferences.has(value.type)?'Reference':KeyArrays.has(value.type)||KeyFunctions.has(value.type)?value.type:null);
    if(!conversion)fail('PORTABLE_KEY_TYPE',value.type);
    return {kind:'KeyBox',type:'Key',conversion,value,effect:value.effect,span:value.span};
}
