const definitions=[
    ['Object','create',1,'key'],['Object','getPrototypeOf',1,'key'],['Object','setPrototypeOf',2,'key'],['Object','hasOwn',2,'bool'],
    ['Object','defineProperty',3,'key'],['Object','defineProperties',2,'key'],['Object','getOwnPropertyDescriptor',2,'key'],['Object','getOwnPropertyDescriptors',1,'key'],
    ['Object','keys',1,'array'],['Object','getOwnPropertyNames',1,'array'],['Object','getOwnPropertySymbols',1,'array'],
    ['Object','preventExtensions',1,'key'],['Object','isExtensible',1,'bool'],['Object','seal',1,'key'],['Object','freeze',1,'key'],['Object','isSealed',1,'bool'],['Object','isFrozen',1,'bool'],
    ['Reflect','get',2,'key'],['Reflect','set',3,'bool'],['Reflect','has',2,'bool'],['Reflect','deleteProperty',2,'bool'],['Reflect','defineProperty',3,'bool'],
    ['Reflect','getOwnPropertyDescriptor',2,'key'],['Reflect','ownKeys',1,'array'],['Reflect','getPrototypeOf',1,'key'],['Reflect','setPrototypeOf',2,'bool'],
    ['Reflect','preventExtensions',1,'bool'],['Reflect','isExtensible',1,'bool'],['Reflect','apply',3,'key']
];
export const PortableObjectApis=Object.freeze(definitions.map(([owner,name,minimum,result],id)=>Object.freeze({owner,name,minimum,result,id})));
export function GetObjectApi(n){
    if(n.type!=='CallExpression'||n.optional||n.callee.type!=='MemberExpression'||n.callee.computed||n.callee.optional)return null;
    return PortableObjectApis.find(api=>api.owner===n.callee.object.name&&api.name===n.callee.property.name)??null;
}
