import {KeyArrays,KeyFunctions,KeyReferences} from '../ir/portable-keys.mjs';
// Direct source printers over the existing typed, bound scalar IR.
// No foreign-language runtime, FFI, AST reparsing or source execution.
export function EmitPortableScalar(_ir, _target, _classReceiver = null) {
    const python = _target === 'python', go = _target === 'go';
    const types = python ? { Number64: 'float', Boolean: 'bool', NumberArray:'list[float]', NumberFunction:'Callable[[float], float]', NumberFunction0:'Callable[[], float]', NumberFunction2:'Callable[[float, float], float]', NumberFunction3:'Callable[[float, float, float], float]' }
        : go ? { Number64: 'float64', Boolean: 'bool', NumberArray:'[]float64', NumberFunction:'func(float64) float64', NumberFunction0:'func() float64', NumberFunction2:'func(float64, float64) float64', NumberFunction3:'func(float64, float64, float64) float64' } : { Number64: 'Double', Boolean: 'Boolean', NumberArray:'MutableList<Double>', NumberFunction:'(Double) -> Double', NumberFunction0:'() -> Double', NumberFunction2:'(Double, Double) -> Double', NumberFunction3:'(Double, Double, Double) -> Double' };
    const names = _ir.symbols.map(s => 'muLocal' + s.id);
    Object.assign(types,{NumberMap:go?'*MuNumberMap':'MuNumberMap',NumberSet:go?'*MuNumberSet':'MuNumberSet',Void:python?'None':go?'':'Unit'});
    Object.assign(types,{BooleanArray:python?'list[bool]':go?'[]bool':'MutableList<Boolean>'});
    for(let count=1;count<=3;count++) {
        const args=Array(count).fill(types.Number64).join(', ');
        types['BooleanFunction'+count]=python?'Callable[['+args+'], bool]':go?'func('+args+') bool':'('+args+') -> Boolean';
    }
    types.BooleanFunction0=python?'Callable[[], bool]':go?'func() bool':'() -> Boolean';
    for(const name of ['BooleanMap','BooleanSet','NumberIterator','BooleanIterator','NumberStep','BooleanStep','KeyMap','KeySet','KeyIterator','KeyStep','KeyObject'])types[name]=(go?'*Mu':'Mu')+name;
    Object.assign(types,{String:'MuString',Key:'MuKey',KeyArray:python?'list[MuKey]':go?'[]MuKey':'MutableList<MuKey>'});
    types.GeneralIterator=go?'*MuGeneralIterator':'MuGeneralIterator';
    const nativeTypes={...types};
    const carriers=new Set([...KeyArrays,...KeyFunctions]);
    for(const t of carriers)types[t]=(go?'*':'')+'MuNative'+t;
    types.ParameterScope=go?'*MuParameterScope':'MuParameterScope';
    const boxCode=(value,type)=>type==='Key'?value:'muKey'+({Number64:'Number',Boolean:'Boolean',String:'String'}[type]??(KeyReferences.has(type)?'Reference':type))+'('+value+')';
    const unboxCode=(value,type)=>type==='Key'?value:'muKeyTo'+({Number64:'Number',Boolean:'Boolean',String:'String'}[type]??type)+'('+value+')';
    const rawArray=(type,values)=>python?'['+values.join(', ')+']':go?nativeTypes[type]+'{'+values.join(', ')+'}':'mutableListOf<'+({NumberArray:'Double',BooleanArray:'Boolean',KeyArray:'MuKey'})[type]+'>('+values.join(', ')+')';
    const wrapArray=(type,value)=>'muNative'+type+'('+value+')';
    const helpers=[];
    let activeReturn=_ir.result,iteratorDepth=0;
    const FreeSymbols=(node,parameters=[])=>{
        const reads=new Set(),bound=new Set(parameters);
        const visit=n=>{if(!n||typeof n!=='object')return;if(['Read','Assign','InvokeValue'].includes(n.kind))reads.add(n.symbol);if(['ParameterRead','ParameterAssign'].includes(n.kind))reads.add(n.scope);if(n.kind==='Initialize')bound.add(n.symbol);if(n.kind==='Closure')n.parameters.forEach(id=>bound.add(id));if(n.kind==='ObjectMethod'){bound.add(n.receiver);bound.add(n.home);bound.add(n.parameterScope);(n.parameters??[]).forEach(id=>bound.add(id));}if(n.kind==='IteratorLoop')n.bindings.forEach(b=>bound.add(b.symbol));for(const v of Object.values(n))if(Array.isArray(v))v.forEach(visit);else visit(v);};visit(node);
        return [...reads].filter(id=>!bound.has(id)&&!fieldIds.has(id));
    };
    const fieldIds = new Set();
    if (_classReceiver) for (let i=0; i<_classReceiver.fields.length; i++) {
        const id=_ir.parameters[i], field=_classReceiver.fields[i];
        fieldIds.add(id);
        if (!python || !_ir.symbols[id].mutable) names[id]='self.'+field;
    }
    const intrinsic = n => (python ? '_mu_' : 'mu') + (python ? n : n[0].toUpperCase() + n.slice(1));
    const HasEffect = n => ['call','write','local-state'].includes(n?.effect);
    const OrderedGo = (nodes, resultType, build) => {
        const values=nodes.map((_,i)=>'muEval'+i);
        return '(func() '+types[resultType]+' { '+nodes.map((n,i)=>values[i]+' := '+Expr(n)+'; ').join('')+'return '+build(values)+' }())';
    };
    const BindingPlan=plan=>{
        const callback=plan.value?(python?'lambda: '+Expr(plan.value):go?'func() MuKey { return '+Expr(plan.value)+' }':'{ '+Expr(plan.value)+' }'):(python?'None':go?'nil':'null');
        const children=plan.children.map(BindingPlan).join(',');
        return 'muBinding('+plan.binding+','+(plan.index??-1)+','+callback+','+(python?'['+children+']':go?'[]*MuBinding{'+children+'}':'listOf<MuBinding>('+children+')')+')';
    };
    const ParameterInitialization=(params,initializers,scopeId,indent)=>{
        const name=names[scopeId];
        const scope=indent+(python?name+' = MuParameterScope(':go?name+' := newMuParameterScope(':'val '+name+' = MuParameterScope(')+params.length+')'+(go?'\n'+indent+'_ = '+name:'');
        const init=initializers.map((init,i)=>indent+'muBindParameter('+name+','+(init.rest?'muRestArguments(muArguments,'+i+')':'muArgument(muArguments,'+i+')')+','+BindingPlan(init.plan)+')').join('\n');
        const validation=params.map((id,i)=>indent+(go?'_ = ':'')+unboxCode('muParameterGet('+name+','+i+')',_ir.symbols[id].type)).join('\n');
        return [scope,init,validation].filter(Boolean).join('\n');
    };
    const Expr = n => {
        const box=value=>boxCode(Expr(value),value.type);
        const unbox=unboxCode;
        switch (n.kind) {
        case 'FunctionReference': return 'muReference_'+n.name;
        case 'ParameterRead': return unbox('muParameterGet('+names[n.scope]+','+n.index+')',n.type);
        case 'ParameterAssign': {const op=({'=':0,'+=':1,'-=':2,'*=':3,'/=':4,'++':n.prefix?1:5,'--':n.prefix?2:6})[n.operator],rhs=python?'lambda: '+box(n.value):go?'func() MuKey { return '+box(n.value)+' }':'{ '+box(n.value)+' }';return unbox('muParameterUpdate('+names[n.scope]+','+n.index+','+op+','+rhs+')',n.type);}
        case 'SuperGet': return 'muSuperGet('+Expr(n.home)+','+Expr(n.receiver)+','+Expr(n.key)+')';
        case 'ObjectPrototype': return 'muObjectPrototype';
        case 'ObjectBuiltin': {const call=v=>{const result='muObjectApi('+n.operation+','+(python?'[':go?'[]MuKey{':'mutableListOf<MuKey>(')+v.join(', ')+(python?']':go?'}':')')+')';return n.type==='Boolean'?'muKeyToBoolean('+result+')':n.type==='KeyArray'?wrapArray('KeyArray','muApiArray('+result+')'):result;};return go?OrderedGo(n.operands,n.type,call):call(n.operands.map(Expr));}
        case 'ObjectUpdate': {
            const rhs=python?'lambda: '+Expr(n.value):go?'func() MuKey { return '+Expr(n.value)+' }':'{ '+Expr(n.value)+' }';
            const call=v=>n.home?'muSuperUpdate('+v[0]+','+v[1]+','+v[2]+','+n.operation+','+rhs+')':'muObjectUpdate('+v.join(', ')+', '+n.operation+', '+rhs+')';
            const nodes=n.home?[n.home,n.object,n.key]:[n.object,n.key];return go?OrderedGo(nodes,'Key',call):call(nodes.map(Expr));
        }
        case 'ObjectCall': {
            const obj=Expr(n.object),key=Expr(n.key),args=n.operands??[],values=args.map(Expr),array=(python?'[':go?'[]MuKey{':'mutableListOf<MuKey>(')+values.join(', ')+(python?']':go?'}':')');
            const resolve=n.home?'muReflectGet(muGetPrototypeOf('+Expr(n.home)+'),muName,muReceiver)':'muObjectResolve(muReceiver,muName)';
            if(python)return '(lambda muReceiver, muName: (lambda muMethod: muInvokeMethod(muMethod,muReceiver,'+array+'))('+resolve+'))('+obj+', '+key+')';
            if(!go)return 'run { val muReceiver = '+obj+'; val muName = '+key+'; val muMethod = '+resolve+'; muInvokeMethod(muMethod,muReceiver,'+array+') }';
            return '(func() MuKey { muReceiver := '+obj+'; muName := '+key+'; muMethod := '+resolve+'; '+values.map((v,i)=>'muArg'+i+' := '+v+'; ').join('')+'return muInvokeMethod(muMethod,muReceiver,[]MuKey{'+values.map((_,i)=>'muArg'+i).join(', ')+'}) }())';
        }
        case 'IteratorSymbol': return python?'MuKey(7)':go?'MuKey{kind:7}':'MuKey(7)';
        case 'KeyUnbox': return unboxCode(Expr(n.value),n.type);
        case 'ObjectIterator': return 'muObjectIterator('+Expr(n.object)+')';
        case 'ArrayIterator': return 'muBridgeArrayIterator('+Expr(n.object)+')';
        case 'Entries': return 'muEntries'+(go?n.object.type:'')+'('+Expr(n.object)+')';
        case 'ArrayObject': {const call=values=>'muKeyReference('+(go?'&MuArrayObject{values: []MuKey{':python?'MuArrayObject([':'MuArrayObject(mutableListOf<MuKey>(')+values.join(', ')+(go?'}}':python?'])':'))')+')';return go?OrderedGo(n.elements,'Key',call):call(n.elements.map(Expr));}
        case 'ObjectNew': return go?OrderedGo(n.pairs,'Key',values=>'muObjectBuild([]MuKey{'+values.join(', ')+'})'):'muObjectBuild('+(python?'[':'mutableListOf<MuKey>(')+n.pairs.map(Expr).join(', ')+(python?']':')')+')';
        case 'ObjectGet': case 'ObjectSet': {
            if(n.home){const base='muGetPrototypeOf('+Expr(n.home)+')';if(python)return '(lambda muReceiver,muName: (lambda muBase: muSuperSet(muBase,muName,'+Expr(n.value)+',muReceiver))('+base+'))('+Expr(n.object)+','+Expr(n.key)+')';if(!go)return 'run { val muReceiver='+Expr(n.object)+'; val muName='+Expr(n.key)+'; val muBase='+base+'; muSuperSet(muBase,muName,'+Expr(n.value)+',muReceiver) }';return '(func() MuKey { muReceiver:='+Expr(n.object)+'; muName:='+Expr(n.key)+'; muBase:='+base+'; return muSuperSet(muBase,muName,'+Expr(n.value)+',muReceiver) }())';}
            const nodes=[n.object,n.key,...(n.kind==='ObjectSet'?[n.value]:[])],call=values=>'mu'+n.kind+'('+values.join(', ')+')';
            return go?OrderedGo(nodes,'Key',call):call(nodes.map(Expr));
        }
        case 'ObjectValueOr': {
            const get='muObjectGet('+Expr(n.object)+', '+Expr(n.key)+')',fallback=Expr(n.fallback),value=unboxCode('muValue',n.type);
            if(python)return '(lambda muValue: '+fallback+' if muValue.Nullish() else '+value+')('+get+')';
            if(!go)return 'run { val muValue = '+get+'; if(muValue.Nullish()) '+fallback+' else '+value+' }';
            return '(func() '+types[n.type]+' { muObj := '+Expr(n.object)+'; muName := '+Expr(n.key)+'; muValue := muObjectGet(muObj,muName); if muValue.Nullish() { return '+fallback+' }; return '+value+' }())';
        }
        case 'KeyValueOr': {
            const fallback=Expr(n.fallback),value=n.type==='Key'?'muValue':'muKeyTo'+({Number64:'Number',Boolean:'Boolean',String:'String'})[n.type]+'(muValue)';
            return python?'(lambda muValue: '+fallback+' if muValue.Nullish() else '+value+')('+Expr(n.value)+')':go?'(func() '+types[n.type]+' { muValue := '+Expr(n.value)+'; if muValue.Nullish() { return '+fallback+' }; return '+value+' }())':'run { val muValue = '+Expr(n.value)+'; if(muValue.Nullish()) '+fallback+' else '+value+' }';
        }
        case 'ObjectMethod': {
            const oldReturn=activeReturn,oldDepth=iteratorDepth;activeReturn='Key';iteratorDepth=0;
            const params=n.parameters??[],indent=python?'        ':'    ';
            const body=[ParameterInitialization(params,n.initializers,n.parameterScope,indent),Statements(n.body.statements,python?2:1)].filter(Boolean).join('\n');activeReturn=oldReturn;iteratorDepth=oldDepth;
            const receiver=names[n.receiver];
            if(python){const captures=FreeSymbols([n.body,...(n.initializers??[])],[n.receiver,n.home,n.parameterScope,...params]),helper='muObjectFn_'+_ir.name+'_'+helpers.length;helpers.push('def '+helper+'('+captures.map(id=>names[id]).join(', ')+'):\n    def muInvoke('+receiver+', muArguments,'+names[n.home]+'):\n'+body+'\n    return muKeyReference(muMethodWithHome(muInvoke))');return helper+'('+captures.map(id=>names[id]).join(', ')+')';}
            return go?'muKeyReference(muMethodWithHome(func('+receiver+' MuKey,muArguments []MuKey,'+names[n.home]+' MuKey) MuKey {\n'+body+'\n}))':'muKeyReference(muMethodWithHome(fun('+receiver+': MuKey,muArguments: MutableList<MuKey>,'+names[n.home]+': MuKey): MuKey {\n'+body+'\n}))';
        }
        case 'KeyBox': return 'muKey'+n.conversion+'('+Expr(n.value)+')';
        case 'KeyNull': return 'muKeyNull()';
        case 'KeyUndefined': return 'muKeyUndefined()';
        case 'KeyObject': return go?'NewMuKeyObject()':'MuKeyObject()';
        case 'KeyEqual': {
            const compare=v=>(n.negated?(python?'not ':'!'):'')+'muKeyStrict('+v.join(', ')+')';
            return go?OrderedGo([n.left,n.right],'Boolean',compare):'('+compare([Expr(n.left),Expr(n.right)])+')';
        }
        case 'StringLength': return Expr(n.object)+'.Length()';
        case 'CollectionNew': return (go?'NewMu':'Mu')+n.type+'('+(n.type.endsWith('Map')?'':n.values.length?Expr(n.values[0])+'.Snapshot()':go?(n.type==='KeySet'?'[]MuKey{}':n.type==='BooleanSet'?'[]bool{}':'[]float64{}'):'')+')';
        case 'IteratorDone': return Expr(n.object)+'.Done';
        case 'IteratorValueOr': {
            const object=Expr(n.object),fallback=Expr(n.fallback);
            const done='muStep.Done'+(n.type==='Key'?(python?' or ':' || ')+'muStep.Value.Nullish()':'');
            return python?'(lambda muStep: '+fallback+' if '+done+' else muStep.Value)('+object+')':go?'(func() '+types[n.type]+' { muStep := '+object+'; if '+done+' { return '+fallback+' }; return muStep.Value }())':'run { val muStep = '+object+'; if('+done+') '+fallback+' else muStep.Value }';
        }
        case 'CollectionCall': {
            const call=values=>{const value=values[0]+'.'+n.method+'('+values.slice(1).join(', ')+')';return KeyArrays.has(n.type)?wrapArray(n.type,value):value;};
            return go && n.type!=='Void'?OrderedGo([n.object,...n.operands],n.type,call):call([n.object,...n.operands].map(Expr));
        }
        case 'CollectionGetOr': {
            const obj=Expr(n.object),key=Expr(n.key),fallback=Expr(n.fallback);
            return python?'(lambda muMap, muKey: muMap.Get(muKey) if muMap.Has(muKey) else '+fallback+')('+obj+', '+key+')':go?'(func() float64 { muMap := '+obj+'; muKey := '+key+'; if muMap.Has(muKey) { return muMap.Get(muKey) }; return '+fallback+' }())':'run { val muMap = '+obj+'; val muKey = '+key+'; if (muMap.Has(muKey)) muMap.Get(muKey) else '+fallback+' }';
        }
        case 'CollectionIdentity': {
            const compare=v=>'('+v[0]+(python?(n.negated?' is not ':' is '):go?(n.negated?' != ':' == '):(n.negated?' !== ':' === '))+v[1]+')';
            return go?OrderedGo([n.left,n.right],'Boolean',compare):compare([Expr(n.left),Expr(n.right)]);
        }
        case 'Constant':
            if(n.type==='String') {
                const units=Array.from({length:n.value.length},(_,i)=>n.value.charCodeAt(i));
                return python?'MuString(['+units.join(',')+'])':go?'muString([]uint16{'+units.join(',')+'})':'muString(intArrayOf('+units.join(',')+'))';
            }
            if (n.type === 'Boolean') return python ? (n.value === 'true' ? 'True' : 'False') : n.value;
            if (n.value === 'Infinity') return python ? "float('inf')" : go ? 'muInfinity()' : 'Double.POSITIVE_INFINITY';
            { const literal = /[.eE]/.test(n.value) ? n.value : n.value + '.0';
              return go ? 'muNumber(' + literal + ')' : literal; }
        case 'Read': return names[n.symbol] + (python && _ir.symbols[n.symbol].mutable ? '[0]' : '');
        case 'Assign': {
            const name=names[n.symbol];
            if(['++','--'].includes(n.operator)) {
                const sign=n.operator==='++'?'+':'-';
                if(python) return '_mu_update('+name+', '+(n.operator==='++'?'1.0':'-1.0')+', '+(n.prefix?'True':'False')+')';
                if(go) return '(func() float64 { old := '+name+'; '+name+' = float64(old '+sign+' 1.0); return '+(n.prefix?name:'old')+' }())';
                return 'run { val old = '+name+'; '+name+' = old '+sign+' 1.0; '+(n.prefix?name:'old')+' }';
            }
            if(!['=','+=','-=','*=','/='].includes(n.operator)) throw new Error('Unsupported portable assignment: '+n.operator);
            if(python) return '_mu_assign('+name+', '+JSON.stringify(n.operator)+', lambda: '+Expr(n.value)+')';
            const old=n.operator==='='?'':go?'old := '+name+'; ':'val old = '+name+'; ';
            const rhs=go?'right := '+Expr(n.value)+'; ':'val right = '+Expr(n.value)+'; ';
            const value=n.operator==='='?'right':n.operator==='/='&&go?'muDiv(old, right)':go?'float64(old '+n.operator[0]+' right)':'old '+n.operator[0]+' right';
            return go ? '(func() '+types[n.type]+' { '+old+rhs+name+' = '+value+'; return '+name+' }())' : 'run { '+old+rhs+name+' = '+value+'; '+name+' }';
        }
        case 'Closure': {
            const params=n.parameters;
            const captures=python?FreeSymbols(n.body,params).map(id=>names[id]+'='+names[id]):[];
            if(!params.length) return 'muNative'+n.type+'('+(python ? '(lambda'+(captures.length?' '+captures.join(', '):'')+': '+Expr(n.body)+')' : go ? '(func() '+types[n.body.type]+' { return '+Expr(n.body)+' })' : '({ '+Expr(n.body)+' })')+')';
            if(python) return 'muNative'+n.type+'((lambda '+[...params.map(id=>names[id]),...captures].join(', ')+': (lambda '+params.map(id=>names[id]).join(', ')+': '+Expr(n.body)+')('+params.map(id=>_ir.symbols[id].mutable?'[float('+names[id]+')]':'float('+names[id]+')').join(', ')+')))';
            if(go) return 'muNative'+n.type+'(func('+params.map(id=>names[id]+' float64').join(', ')+') '+types[n.body.type]+' { return '+Expr(n.body)+' })';
            const declarations=params.filter(id=>_ir.symbols[id].mutable).map(id=>'var '+names[id]+': Double = muInput'+id+'; ').join('');
            return 'muNative'+n.type+'({ '+params.map(id=>(_ir.symbols[id].mutable?'muInput'+id:names[id])+': Double').join(', ')+' -> '+declarations+Expr(n.body)+' })';
        }
        case 'InvokeValue': { const call=values=>names[n.symbol]+(python&&_ir.symbols[n.symbol].mutable?'[0]':'')+'.Invoke('+values.join(', ')+')';if(go&&_ir.symbols[n.symbol].mutable)return OrderedGo([{kind:'Read',symbol:n.symbol,type:_ir.symbols[n.symbol].type},...n.operands],n.type,v=>v[0]+'.Invoke('+v.slice(1).join(', ')+')'); return go && n.operands.some(HasEffect) ? OrderedGo(n.operands,n.type,call) : python && n.type==='Number64' ? 'float('+call(n.operands.map(Expr))+')' : call(n.operands.map(Expr)); }
        case 'InvokeExpression': {
            const call=v=>'('+v[0]+').Invoke('+v.slice(1).join(', ')+')';
            if(go)return OrderedGo([n.callable,...n.operands],n.type,call);
            const value=call([Expr(n.callable),...n.operands.map(Expr)]);return python&&n.type==='Number64'?'float('+value+')':value;
        }
        case 'NumberArray': {const call=values=>wrapArray(n.type,rawArray(n.type,values));return go&&n.elements.some(HasEffect)?OrderedGo(n.elements,n.type,call):call(n.elements.map(Expr));}
        case 'ArrayLength': return Expr(n.array)+'.Length()';
        case 'ArrayCopy': return Expr(n.array)+'.Copy()';
        case 'ArrayBoxKeys': {const values=Expr(n.array)+'.Snapshot()',conversion=n.conversion;return wrapArray('KeyArray',python?'[muKey'+conversion+'(v) for v in '+values+']':go?'(func() []MuKey { values := '+values+'; result := make([]MuKey,len(values)); for i,v := range values { result[i] = muKey'+conversion+'(v) }; return result }())':'('+values+').map { muKey'+conversion+'(it) }.toMutableList()');}
        case 'ArrayUnboxKeys': {const values=Expr(n.array)+'.Snapshot()',conversion=n.type==='NumberArray'?'Number':'Boolean';return wrapArray(n.type,python?'[muKeyTo'+conversion+'(v) for v in '+values+']':go?'(func() '+nativeTypes[n.type]+' { values := '+values+'; result := make('+nativeTypes[n.type]+',len(values)); for i,v := range values { result[i] = muKeyTo'+conversion+'(v) }; return result }())':'('+values+').map { muKeyTo'+conversion+'(it) }.toMutableList()');}
        case 'ArrayConcat': return go?OrderedGo([n.left,n.right],n.type,v=>v[0]+'.Concat('+v[1]+')'):Expr(n.left)+'.Concat('+Expr(n.right)+')';
        case 'FunctionCall': {
            if(!n.advanced){return go && n.operands.some(HasEffect) ? OrderedGo(n.operands,n.type,values=>'mu_impl_'+n.name+'('+values.join(', ')+')') : 'mu_impl_' + n.name + '(' + n.operands.map(Expr).join(', ') + ')';}
            const chunks=n.operands.map((v,i)=>'muArgumentChunk('+Expr(v)+','+(n.spreads[i]?(python?'True':'true'):(python?'False':'false'))+')').join(',');
            const args='muJoinArguments('+(python?'['+chunks+']':go?'[][]MuKey{'+chunks+'}':'listOf<MutableList<MuKey>>('+chunks+')')+')';
            return (go?'mu_impl_':'mu_impl_')+n.name+'('+(python?'*'+args:go?args+'...':'*'+args+'.toTypedArray()')+')';
        }
        case 'InlineCall': {
            const args=n.operands.map((operand,i)=>python && _ir.symbols[n.params[i]].type==='Number64' ? (_ir.symbols[n.params[i]].mutable?'[float('+Expr(operand)+')]':'float('+Expr(operand)+')') : Expr(operand)).join(', ');
            if(python) return '(lambda ' + n.params.map(id=>names[id]).join(', ') + ': ' + Expr(n.body) + ')(' + args + ')';
            if(go) {
                const call=values=>'(func(' + n.params.map(id=>names[id]+' '+types[_ir.symbols[id].type]).join(', ') + ') ' + types[n.type] + ' { return ' + Expr(n.body) + ' })(' + values.join(', ') + ')';
                return n.operands.some(HasEffect) ? OrderedGo(n.operands,n.type,call) : call(n.operands.map(Expr));
            }
            return 'run { ' + n.params.map((id,i)=>(_ir.symbols[id].mutable?'var ':'val ')+names[id]+': '+types[_ir.symbols[id].type]+' = '+Expr(n.operands[i])+'; ').join('') + Expr(n.body) + ' }';
        }
        case 'Unary': return '(' + (python && n.operator === '!' ? 'not ' : n.operator) + Expr(n.operand) + ')';
        case 'Binary':
            if(go && (HasEffect(n.left) || HasEffect(n.right))) return OrderedGo([n.left,n.right],n.type,values=>n.operator==='/' ? 'muDiv('+values.join(', ')+')' : (n.type==='Number64'?'float64':'')+'('+values[0]+' '+({'===':'==','!==':'!=','==':'==','!=':'!='}[n.operator] ?? n.operator)+' '+values[1]+')');
            if (n.operator === '/') return intrinsic('div') + '(' + Expr(n.left) + ', ' + Expr(n.right) + ')';
            return (go && n.type === 'Number64' ? 'float64' : '') + '(' + Expr(n.left) + ' ' + ({'===':'==','!==':'!=','==':'==','!=':'!='}[n.operator] ?? n.operator) + ' ' + Expr(n.right) + ')';
        case 'ShortCircuit': return '(' + Expr(n.left) + ' ' + (python ? (n.operator === '&&' ? 'and' : 'or') : n.operator) + ' ' + Expr(n.right) + ')';
        case 'Intrinsic': { const operands=n.operands ?? [n.operand]; return go && operands.some(HasEffect) ? OrderedGo(operands,n.type,values=>intrinsic(n.operation.slice(7))+'('+values.join(', ')+')') : intrinsic(n.operation.slice(7)) + '(' + operands.map(Expr).join(', ') + ')'; }
        case 'Select':
            if (python) return '(' + Expr(n.consequent) + ' if ' + Expr(n.condition) + ' else ' + Expr(n.alternate) + ')';
            if (!go) return '(if (' + Expr(n.condition) + ') ' + Expr(n.consequent) + ' else ' + Expr(n.alternate) + ')';
            return '(func() ' + types[n.type] + ' { if ' + Expr(n.condition) + ' { return ' + Expr(n.consequent) + ' }; return ' + Expr(n.alternate) + ' }())';
        default: throw new Error('Invalid portable scalar IR expression: ' + n.kind);
        }
    };
    const Statements = (nodes, depth) => nodes.flatMap(n => Statement(n, depth)).join('\n');
    const Statement = (n, depth) => {
        const pad = '    '.repeat(depth);
        switch (n.kind) {
        case 'Break': return pad+'break';
        case 'Continue': return pad+'continue';
        case 'IteratorLoop': {
            const it='muIter'+n.scope,step='muStep'+n.scope;
            const binding=(b,d)=>{const symbol=_ir.symbols[b.symbol],name=names[b.symbol];let value=step+'.Value';if(b.index!==null)value='muPairAt('+value+', muKeyNumber('+(go?'muNumber('+b.index+')':b.index+'.0')+'))';if((n.iterator.type==='GeneralIterator'||b.index!==null)&&symbol.type!=='Key')value=unboxCode(value,symbol.type);const p='    '.repeat(d);return p+(python?name+' = '+(symbol.mutable?'['+value+']':value):go?'var '+name+' '+types[symbol.type]+' = '+value:(symbol.mutable?'var ':'val ')+name+': '+types[symbol.type]+' = '+value)+(go?'\n'+p+'_ = '+name:'');};
            const loopBodyDepth=depth+2;
            if(python)return pad+it+' = '+Expr(n.iterator)+'\n'+pad+'try:\n'+pad+'    while True:\n'+pad+'        '+step+' = '+it+'.Next()\n'+pad+'        if '+step+'.Done: break\n'+n.bindings.map(b=>binding(b,loopBodyDepth)).join('\n')+'\n'+Statements(n.body,loopBodyDepth)+'\n'+pad+'except BaseException:\n'+pad+'    try: muIteratorClose('+it+')\n'+pad+'    except BaseException: pass\n'+pad+'    raise\n'+pad+'finally:\n'+pad+'    muIteratorClose('+it+')';
            if(!go)return pad+'val '+it+' = '+Expr(n.iterator)+'\n'+pad+'try {\n'+pad+'    while (true) {\n'+pad+'        val '+step+' = '+it+'.Next()\n'+pad+'        if ('+step+'.Done) { break }\n'+n.bindings.map(b=>binding(b,loopBodyDepth)).join('\n')+'\n'+Statements(n.body,loopBodyDepth)+'\n'+pad+'    }\n'+pad+'} catch (muError: Throwable) {\n'+pad+'    try { muIteratorClose('+it+') } catch (muIgnored: Throwable) {}\n'+pad+'    throw muError\n'+pad+'} finally { muIteratorClose('+it+') }';
            iteratorDepth++;const body=Statements(n.body,loopBodyDepth);iteratorDepth--;
            return pad+'var '+it+' '+types[n.iterator.type]+' = '+Expr(n.iterator)+'\n'+pad+'muReturned'+n.scope+', muResult'+n.scope+' := (func() (bool, '+types[activeReturn]+') {\n'+pad+'    defer muIteratorGuard('+it+')()\n'+pad+'    for {\n'+pad+'        '+step+' := '+it+'.Next()\n'+pad+'        if '+step+'.Done { break }\n'+n.bindings.map(b=>binding(b,loopBodyDepth)).join('\n')+'\n'+body+'\n'+pad+'    }\n'+pad+'    var muZero '+types[activeReturn]+'; return false, muZero\n'+pad+'})()\n'+pad+'if muReturned'+n.scope+' { return '+(iteratorDepth?'true, ':'')+'muResult'+n.scope+' }';
        }
        case 'Block': return Statements(n.statements, depth);
        case 'Return': return pad + 'return ' + (go&&iteratorDepth?'true, ':'') + Expr(n.value);
        case 'Initialize': {
            const cell=_ir.symbols[n.symbol].mutable;
            return pad + (python ? names[n.symbol] + ': ' + (cell?'list[float]':types[n.value.type]) : go ? 'var ' + names[n.symbol] + ' ' + types[n.value.type] : (cell?'var ':'val ') + names[n.symbol] + ': ' + types[n.value.type]) + ' = ' + (python && cell?'['+Expr(n.value)+']':Expr(n.value)) + (go ? '\n' + pad + '_ = ' + names[n.symbol] : '');
        }
        case 'Evaluate': return pad + Expr(n.value);
        case 'If': {
            const body = Statements(n.consequent, depth + 1) || '    '.repeat(depth + 1) + (python ? 'pass' : '');
            const tail = n.alternate ? Statements(n.alternate, depth + 1) || '    '.repeat(depth + 1) + (python ? 'pass' : '') : null;
            if (python) return pad + 'if ' + Expr(n.condition) + ':\n' + body + (tail !== null ? '\n' + pad + 'else:\n' + tail : '');
            return pad + 'if (' + Expr(n.condition) + ') {\n' + body + '\n' + pad + '}' + (tail !== null ? ' else {\n' + tail + '\n' + pad + '}' : '');
        }
        default: throw new Error('Invalid portable scalar IR statement: ' + n.kind);
        }
    };
    const ordinaryParameters = _ir.parameters.filter(id=>!fieldIds.has(id)).map(id => _classReceiver&&carriers.has(_ir.symbols[id].type)?'muInput'+id+(go?' ':': ')+nativeTypes[_ir.symbols[id].type]:go ? names[id] + ' ' + types[_ir.symbols[id].type] : (!python && _ir.symbols[id].mutable ? 'muInput'+id : names[id]) + ': ' + types[_ir.symbols[id].type]);
    const receiver = _classReceiver ? (python?'self':go?'self *'+_classReceiver.name:'self: '+_classReceiver.name) : null;
    const parameters = _ir.advanced?(python?'*muArguments':go?'muArguments ...MuKey':'vararg muInputArguments: MuKey'):[receiver,...ordinaryParameters].filter(Boolean).join(', ');
    const prefix = python ? 'def mu_' : go ? 'func Mu_' : 'fun mu_';
    const result = python ? ' -> ' : go ? ' ' : ': ';
    const coercionParameters=_ir.parameters.filter(id=>!(_classReceiver&&carriers.has(_ir.symbols[id].type)));
    const carrierCoercions=_classReceiver?_ir.parameters.filter(id=>carriers.has(_ir.symbols[id].type)).map(id=>'    '+(python?names[id]+' = ':go?names[id]+' := ':(_ir.symbols[id].mutable?'var ':'val ')+names[id]+' = ')+(python&&_ir.symbols[id].mutable?'[':'')+'muNative'+_ir.symbols[id].type+'(muInput'+id+')'+(python&&_ir.symbols[id].mutable?']':'')+(go?'\n    _ = '+names[id]:'')).join('\n'):'';
    const coercions = python ? coercionParameters.filter(id => !fieldIds.has(id) && (_ir.symbols[id].type === 'Number64'||_ir.symbols[id].mutable)).map(id => '    ' + names[id] + ' = ' + (_ir.symbols[id].mutable ? '['+(_ir.symbols[id].type==='Number64'?'float('+names[id]+')':names[id])+']' : 'float('+names[id]+')')).join('\n') : !go ? coercionParameters.filter(id=>!fieldIds.has(id) && _ir.symbols[id].mutable).map(id=>'    var '+names[id]+': '+types[_ir.symbols[id].type]+' = muInput'+id).join('\n') : '';
    const cells = python && _classReceiver ? _classReceiver.fields.map((field,i)=>({field,id:_ir.parameters[i]})).filter(({id})=>_ir.symbols[id].mutable).map(({field,id})=>'    '+names[id]+' = '+_classReceiver.cell+'(self, '+JSON.stringify(field)+')').join('\n') : '';
    const body = [carrierCoercions,_ir.advanced?[!python&&!go?'    val muArguments = muInputArguments.toMutableList()':'',ParameterInitialization(_ir.parameters,_ir.initializers,_ir.parameterScope,'    ')].filter(Boolean).join('\n'):coercions, cells, Statements(_ir.body.statements, 1)].filter(Boolean).join('\n');
    const implementation=(helpers.length?helpers.join('\n\n')+'\n\n':'')+(python?'def ':go?'func ':_classReceiver?'fun ':'private fun ')+(_classReceiver?(go?'Mu_':'mu_'):'mu_impl_')+_ir.name+'('+parameters+')'+result+types[_ir.result]+(python?':\n'+body:' {\n'+body+'\n}');
    if(_classReceiver)return implementation;
    const publicParameters=_ir.advanced?parameters:_ir.parameters.map(id=>go?names[id]+' '+nativeTypes[_ir.symbols[id].type]:names[id]+': '+nativeTypes[_ir.symbols[id].type]).join(', ');
    const passed=_ir.advanced?(python?'*muArguments':go?'muArguments...':'*muInputArguments'):_ir.parameters.map(id=>carriers.has(_ir.symbols[id].type)?'muNative'+_ir.symbols[id].type+'('+names[id]+')':names[id]).join(', ');
    const call='mu_impl_'+_ir.name+'('+passed+')';
    const value=carriers.has(_ir.result)?call+'.Raw()':call;
    const referencable=!_ir.advanced&&_ir.parameters.length<=3&&_ir.parameters.every(id=>_ir.symbols[id].type==='Number64')&&(_ir.result==='Number64'||_ir.result==='Boolean');
    const fnType=_ir.result==='Boolean'?'BooleanFunction'+_ir.parameters.length:['NumberFunction0','NumberFunction','NumberFunction2','NumberFunction3'][_ir.parameters.length];
    const reference=referencable&&go?'\n\nvar muReference_'+_ir.name+' *MuNative'+fnType+'\nfunc init(){muReference_'+_ir.name+' = muNative'+fnType+'(mu_impl_'+_ir.name+')}':referencable?'\n\n'+(python?'muReference_':go?'var muReference_':'private val muReference_')+_ir.name+' = muNative'+fnType+'('+(go?'mu_impl_':python?'mu_impl_':'::mu_impl_')+_ir.name+')':'';
    return implementation+'\n\n'+prefix+_ir.name+'('+publicParameters+')'+result+nativeTypes[_ir.result]+(python?':\n    return '+value:' {\n    return '+value+'\n}')+reference;
}
