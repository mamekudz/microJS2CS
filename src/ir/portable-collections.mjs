import {ToPortableKey} from './portable-keys.mjs';
const kinds=['NumberMap','NumberSet','BooleanMap','BooleanSet','KeyMap','KeyValueMap','KeySet'];
export const IsNumberCollection=type=>kinds.includes(type);
export const IsIterator=type=>['NumberIterator','BooleanIterator','KeyIterator','GeneralIterator'].includes(type);
export const IsStep=type=>['NumberStep','BooleanStep','KeyStep'].includes(type);
export const CollectionElement=type=>type.startsWith('Key')||type==='GeneralIterator'?'Key':type.startsWith('Boolean')?'Boolean':'Number64';
const iteratorType=type=>type.startsWith('Key')?'KeyIterator':type.startsWith('Boolean')?'BooleanIterator':'NumberIterator';
const symbolIterator=c=>c.type==='MemberExpression' && c.computed && !c.optional && c.property.type==='MemberExpression' && !c.property.computed && c.property.object.name==='Symbol' && c.property.property.name==='iterator';
export function AsPortableIterator(object,make,fail) {
    if(IsIterator(object.type))return object;
    if(['NumberArray','BooleanArray','KeyArray'].includes(object.type))return {...make('ArrayIterator','GeneralIterator',{object}),effect:'call'};
    if(object.type==='Key')return {...make('ObjectIterator','GeneralIterator',{object}),effect:'call'};
    if(IsNumberCollection(object.type)&&object.type.endsWith('Map'))return {...make('Entries','GeneralIterator',{object}),effect:'call'};
    if(IsNumberCollection(object.type)&&object.type.endsWith('Set'))return {...make('CollectionCall',iteratorType(object.type),{object,method:'KeyIterator',operands:[]}),effect:'call'};
    fail('PORTABLE_ITERATOR_TYPE',object.type);
}
export function SnapshotIterator(object,make,fail,expected) {
    if(['NumberArray','BooleanArray','KeyArray'].includes(object.type))return make('ArrayCopy',object.type,{array:object});
    const iterator=AsPortableIterator(object,make,fail);
    const type=['KeyIterator','GeneralIterator'].includes(iterator.type)?'KeyArray':iterator.type==='BooleanIterator'?'BooleanArray':'NumberArray';
    const snapshot={...make('CollectionCall',type,{object:iterator,method:'Remaining',operands:[]}),effect:'call'};
    if(type==='KeyArray'&&['NumberArray','BooleanArray'].includes(expected))return {...make('ArrayUnboxKeys',expected,{array:snapshot}),effect:'call'};
    return snapshot;
}
export function CollectionEligible(n, eligible) {
    if(n.type==='CallExpression'&&n.callee.type==='MemberExpression'&&n.callee.object.type==='Super')return false;
    if(n.type==='CallExpression' && !n.optional && !n.arguments.length && symbolIterator(n.callee))return eligible(n.callee.object);
    if(n.type==='NewExpression') return n.callee.type==='Identifier' && (n.callee.name==='Map' && n.arguments.length===0 || n.callee.name==='Set' && n.arguments.length<=1 && n.arguments.every(eligible));
    if(n.type==='CallExpression' && !n.optional && n.callee.type==='MemberExpression' && !n.callee.computed && !n.callee.optional) {
        const c=n.callee;
        if(c.object.name==='Array' && c.property.name==='from' && n.arguments.length===1) {
            return eligible(n.arguments[0]);
        }
        return ['get','set','add','has','delete','clear','keys','values','next','entries'].includes(c.property.name) && eligible(c.object) && n.arguments.every(eligible);
    }
    if(n.type==='LogicalExpression' && n.operator==='??') {
        const a=n.left;
        if(a.type==='MemberExpression'&&a.object.type==='Super'||a.type==='CallExpression'&&a.callee.type==='MemberExpression'&&a.callee.object.type==='Super')return false;
        if(a.type==='MemberExpression' && !a.optional)return eligible(a.object) && eligible(n.right) && (!a.computed||eligible(a.property));
        return a.type==='CallExpression' && !a.optional && a.arguments.length===1 && a.callee.type==='MemberExpression' && !a.callee.computed && !a.callee.optional && a.callee.property.name==='get' && eligible(a.callee.object) && eligible(a.arguments[0]) && eligible(n.right);
    }
    return false;
}
export function LowerCollection(n,{child,make,require,shadowed,fail,expected}) {
    if(n.type==='CallExpression' && symbolIterator(n.callee)) {
        if(shadowed('Symbol'))fail('PORTABLE_COLLECTION_SHADOWED','Symbol');
        const object=child(n.callee.object);
        if(object.type==='Key')return {...make('ObjectCall','Key',{object,key:make('IteratorSymbol','Key',{})}),effect:'call'};
        return AsPortableIterator(object,make,fail);
    }
    if(n.type==='NewExpression') {
        if(shadowed(n.callee.name))fail('PORTABLE_COLLECTION_SHADOWED',n.callee.name);
        if(expected==='KeyValueMap' && n.callee.name==='Map')return make('CollectionNew','KeyValueMap',{values:[]});
        const values=n.arguments.map(a=>child(a,expected==='KeySet'?'KeyArray':expected==='BooleanSet'?'BooleanArray':undefined));
        const key=expected==='KeyMap'||expected==='KeySet'||values[0]?.type==='KeyArray';
        if(key && values.length && ['NumberArray','BooleanArray'].includes(values[0].type))values[0]=make('ArrayBoxKeys','KeyArray',{array:values[0],conversion:values[0].type==='NumberArray'?'Number':'Boolean'});
        const bool=expected==='BooleanMap'||expected==='BooleanSet'||values[0]?.type==='BooleanArray';
        if(values.length)require(values[0].type,key?'KeyArray':bool?'BooleanArray':'NumberArray',n);
        return make('CollectionNew',(key?'Key':bool?'Boolean':'Number')+n.callee.name,{values});
    }
    if(n.type==='LogicalExpression' && n.operator==='??') {
        if(n.left.type==='MemberExpression') {
            const object=child(n.left.object),fallback=child(n.right,object.type==='KeyStep'?'Key':undefined);
            if(object.type==='Key'){
                const key=n.left.computed?child(n.left.property,'Key'):ToPortableKey(make('Constant','String',{value:n.left.property.name}),fail);
                return {...make('ObjectValueOr',fallback.type,{object,key,fallback}),effect:'call'};
            }
            if(!IsStep(object.type))fail('PORTABLE_ITERATOR_STEP',object.type);
            const type=CollectionElement(object.type);require(fallback.type,type,n);
            return {...make('IteratorValueOr',type,{object,fallback}),effect:'call'};
        }
        let key=child(n.left.arguments[0]);const object=child(n.left.callee.object,['Key','String'].includes(key.type)?'KeyMap':key.type==='Boolean'?'BooleanMap':undefined),fallback=child(n.right);
        if(object.type==='Key')return {...make('KeyValueOr',fallback.type,{value:{...make('ObjectCall','Key',{object,key:ToPortableKey(make('Constant','String',{value:'get'}),fail),operands:[ToPortableKey(key,fail)]}),effect:'call'},fallback}),effect:'call'};
        if(object.type==='KeyValueMap'){
            const value={...make('CollectionCall','Key',{object,method:'Lookup',operands:[ToPortableKey(key,fail)]}),effect:'call'};
            return {...make('KeyValueOr',fallback.type,{value,fallback}),effect:'call'};
        }
        if(!['NumberMap','BooleanMap','KeyMap'].includes(object.type))fail('PORTABLE_COLLECTION_TYPE',object.type);
        if(object.type==='KeyMap')key=ToPortableKey(key,fail);
        require(key.type,CollectionElement(object.type),n);require(fallback.type,'Number64',n);
        return {...make('CollectionGetOr','Number64',{object,key,fallback}),effect:'call'};
    }
    if(n.type!=='CallExpression' || n.callee.type!=='MemberExpression')return null;
    if(n.callee.object.name==='Array' && n.callee.property.name==='from') {
        if(shadowed('Array'))fail('PORTABLE_COLLECTION_SHADOWED','Array');
        return SnapshotIterator(child(n.arguments[0]),make,fail,expected);
    }
    if(!['get','set','add','has','delete','clear','keys','values','next','entries'].includes(n.callee.property.name))return null;
    const method=n.callee.property.name,operands=n.arguments.map(a=>child(a));
    const hinted=IsNumberCollection(expected)?expected:n.callee.object.type==='NewExpression' && ['Key','String','Boolean'].includes(operands[0]?.type)?(operands[0].type==='Boolean'?'Boolean':'Key')+n.callee.object.callee.name:undefined;
    const object=child(n.callee.object,hinted);
    if(object.type==='Key'){
        return {...make('ObjectCall','Key',{object,key:ToPortableKey(make('Constant','String',{value:method}),fail),operands:operands.map(o=>ToPortableKey(o,fail))}),effect:'call'};
    }
    if(method==='get'){
        if(object.type!=='KeyValueMap'||operands.length!==1)fail('PORTABLE_COLLECTION_SIGNATURE',method);
        return {...make('CollectionCall','Key',{object,method:'Lookup',operands:[ToPortableKey(operands[0],fail)]}),effect:'call'};
    }
    if(method==='entries'){
        if(!IsNumberCollection(object.type)||operands.length)fail('PORTABLE_ITERATOR_SIGNATURE',method);
        return {...make('Entries','GeneralIterator',{object}),effect:'call'};
    }
    if(method==='next') {
        if(!IsIterator(object.type)||operands.length)fail('PORTABLE_ITERATOR_SIGNATURE',method);
        return {...make('CollectionCall',['KeyIterator','GeneralIterator'].includes(object.type)?'KeyStep':object.type==='BooleanIterator'?'BooleanStep':'NumberStep',{object,method:'Next',operands}),effect:'call'};
    }
    if(!IsNumberCollection(object.type))fail('PORTABLE_COLLECTION_TYPE',object.type);
    if(method==='keys'||method==='values') {
        if(operands.length)fail('PORTABLE_ITERATOR_SIGNATURE',method);
        const bool=object.type.startsWith('Boolean')&&(method==='keys'||object.type==='BooleanSet');
        const key=object.type==='KeyValueMap'||object.type.startsWith('Key')&&(method==='keys'||object.type==='KeySet');
        return {...make('CollectionCall',key?'KeyIterator':bool?'BooleanIterator':'NumberIterator',{object,method:method==='keys'?'KeyIterator':'ValueIterator',operands}),effect:'call'};
    }
    const arity={set:2,add:1,has:1,delete:1,clear:0}[method];
    if(operands.length!==arity || method==='set' && !object.type.endsWith('Map') || method==='add' && !object.type.endsWith('Set'))fail('PORTABLE_COLLECTION_SIGNATURE',method);
    if(operands.length && object.type.startsWith('Key'))operands[0]=ToPortableKey(operands[0],fail);
    if(method==='set'&&object.type==='KeyValueMap')operands[1]=ToPortableKey(operands[1],fail);
    operands.forEach((operand,i)=>{
        const type=i===0?CollectionElement(object.type):object.type==='KeyValueMap'?'Key':'Number64';
        // Indexed reads are boxed. Check the value once at the typed collection boundary.
        if(operand.type==='Key' && type!=='Key')operands[i]=make('KeyUnbox',type,{value:operand});
        require(operands[i].type,type,n);
    });
    return {...make('CollectionCall',method==='set'||method==='add'?object.type:method==='clear'?'Void':'Boolean',{object,method:method[0].toUpperCase()+method.slice(1),operands}),effect:'call'};
}
