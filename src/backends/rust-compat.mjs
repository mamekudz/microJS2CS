import {CompileRustRegExp} from './rust-regexp.mjs';
import {BindingNames, ValidateLocalArrow} from './core-contract.mjs';

// Checked reference-value lowering for the existing annotated compatibility API.
// Collection clones copy handles, never the underlying storage.
export function EmitRustCompatibility(node, options) {
    const {name,source,before,metadata,parameters,result,fail,context,raw}=options;
    const wasm=context.target==='wasm';
    let serial=0,label=0,initializing=null;
    let localPrefix='mu_local_';while(source.includes(localPrefix))localPrefix+='x_';
    const parents=new WeakMap();
    const parentTree=n=>{for(const value of Object.values(n)){for(const child of Array.isArray(value)?value:[value])if(child?.type){parents.set(child,n);parentTree(child);}}};
    parentTree(node);
    const scopes=[new Map()], variables=[],captureScopes=[];
    const quote=s=>JSON.stringify(s);
    const text=s=>'mu_js::text(&['+Array.from({length:s.length},(_,i)=>s.charCodeAt(i)+'u16').join(',')+'])';
    const resolveType=kind=>context.rustTypes?.[kind]??kind;
    const typeOf=id=>resolveType(metadata.types[id.name]??before(id)??(context.rustDynamicValues?'value':'double'));
    const bindingNames=n=>BindingNames(n,()=>fail('RUST_UNSUPPORTED_PATTERN',n.type));
    const declare=(id,kind,type,scope=scopes.at(-1))=>{
        if(scope.has(id.name)){if(kind==='var'&&['var','parameter'].includes(scope.get(id.name).kind))return scope.get(id.name);fail('RUST_DUPLICATE_BINDING',id.name);}
        const value={name:localPrefix+serial++,type,kind,ready:kind==='var'||kind==='parameter'};scope.set(id.name,value);variables.push(value);return value;
    };
    const lookup=name=>{for(let i=scopes.length-1;i>=0;i--)if(scopes[i].has(name))return scopes[i].get(name);return null;};
    const checked=(value,type)=>'mu_js::convert('+value+', '+quote(resolveType(type))+')';
    const load=v=>context.rustClosures?'mu_js::read_cell(&'+v.name+')':v.name+'.clone()';
    const store=(v,value)=>context.rustClosures?'*'+v.name+'.borrow_mut() = '+checked(value,v.type):v.name+' = '+checked(value,v.type);
    const initialize=(v,value)=>context.rustClosures?'let mut '+v.name+' = mu_js::cell('+value+');':'let mut '+v.name+' = '+value+';';
    const read=n=>{const v=lookup(n.name);if(!v)return null;if(!v.ready&&!context.rustClosures)fail('IR_UNINITIALIZED_BINDING',n.name);for(const capture of captureScopes)if(capture.outer.has(v))capture.bindings.add(v);return v;};
    const memberName=n=>n.computed?n.property.value:n.property.name;
    const owner=n=>(n.object.type==='ThisExpression' && context.staticMembers?.includes(memberName(n)) && !context.rustStaticInitialization)?'mu_'+context.className+'_statics()':expr(n.object);
    const key=n=>n.computed?expr(n.property):text(n.property.name);
    const type=n=>{
        if(n.type==='ObjectExpression')return before(n)??'';
        if(n.type==='ThisExpression')return context.className??'';
        if(n.type==='ChainExpression')return type(n.expression);
        if(n.type==='ArrayExpression')return before(n)??(n.elements.length&&n.elements.every(e=>e?.type==='Literal'&&typeof e.value==='number')?'double[]':'');
        if(n.type==='NewExpression')return before(n)??n.callee.name??'';
        if(n.type==='ConditionalExpression')return type(n.consequent)||type(n.alternate);
        if(n.type==='LogicalExpression')return type(n.left)||type(n.right);
        if(n.type==='Literal'&&typeof n.value==='string')return 'string';
        if(n.type==='CallExpression'){if(n.callee.name==='String')return 'string';if(n.callee.type==='MemberExpression'){const m=memberName(n.callee);if(['filter','slice','splice','sort','fill'].includes(m))return type(n.callee.object);if(m==='split')return 'string[]';if(['padStart','padEnd','join','charAt'].includes(m))return 'string';if(['map','flat','flatMap','from','matchAll','match'].includes(m))return 'value[]';}}
        if(n.type==='Identifier')return lookup(n.name)?.type??metadata.types[n.name]??'';
        if(n.type==='MemberExpression'){
            const direct=metadata.types[memberName(n)];if(direct)return direct;
            if(n.computed){const parent=type(n.object);if(['Uint8Array','Uint16Array','Uint32Array'].includes(parent))return 'double';if(parent.endsWith('[,]'))return parent.slice(0,-3)+'[]';if(parent.endsWith('[]'))return parent.slice(0,-2);const generic=/^(List|Dictionary|Queue|Stack)<(.*)>$/.exec(parent);if(generic)return SplitTypes(generic[2]).at(-1);}
        }
        return '';
    };
    const params=parameters.map((p,i)=>{const id=node.params[i].type==='AssignmentPattern'?node.params[i].left:node.params[i];if(id.type==='Identifier')return declare(id,'parameter',resolveType(p.type),scopes[0]);return {pattern:id,type:'value',bindings:bindingNames(id).map(n=>declare(n,'parameter',resolveType(metadata.types[n.name]??before(n)??'value'),scopes[0]))};});
    const collect=n=>{
        if(!n||typeof n!=='object')return;
        if(['FunctionExpression','ArrowFunctionExpression','FunctionDeclaration'].includes(n.type))return;
        if(n.type==='VariableDeclaration'&&n.kind==='var')for(const d of n.declarations)for(const id of bindingNames(d.id))declare(id,'var',typeOf(id),scopes[0]);
        for(const v of Object.values(n)){if(Array.isArray(v))v.forEach(collect);else if(v&&typeof v==='object')collect(v);}
    };
    collect(node.body);
    const location=n=>{
        if(n.type==='Identifier'){
            const v=read(n);if(!v)fail('RUST_UNBOUND_NAME',n.name);if(v.kind==='const')fail('IR_CONST_ASSIGNMENT',n.name);
            return {setup:context.rustClosures&&v.kind!=='var'&&v.kind!=='parameter'?'let _ = mu_js::read_cell(&'+v.name+');':'',old:load(v),put:x=>store(v,x)};
        }
        if(n.type==='MemberExpression'){
            if((metadata.types[memberName(n)]??'').startsWith('const '))fail('IR_CONST_ASSIGNMENT',memberName(n));
            const owner='mu_receiver_'+serial++,index='mu_index_'+serial++;
            const receiver=(n.object.type==='ThisExpression' && context.staticMembers?.includes(memberName(n)) && !context.rustStaticInitialization)?'mu_'+context.className+'_statics()':expr(n.object);
            return {setup:'let '+owner+' = '+receiver+'; let '+index+' = '+key(n)+'; ',old:owner+'.get(&'+index+')',put:x=>owner+(context.rustDynamicValues?'.dynamic_set(':'.set(')+index+'.clone(), '+checked(x,type(n)||'value')+')'};
        }
        fail('UNSUPPORTED_ASSIGNMENT_TARGET');
    };
    const callbackParameters=(patterns,types)=>{
        const bindings=patterns.flatMap((p,i)=>bindingNames(p).map(id=>declare(id,'parameter',resolveType(p.type==='Identifier'?types[i]:(before(id)??metadata.types[id.name]??'value')))));
        return inputs=>bindings.map(v=>initialize(v,'mu_js::Value::Uninitialized')).join('')+patterns.map((p,i)=>bindPattern(p,inputs[i])).join('');
    };
    const ownedClosure=n=>{
        if(!context.rustClosures)fail('RUST_LOCAL_FUNCTION_ESCAPE');
        if(n.async||n.generator||n.id||n.params.some(p=>!['Identifier','ArrayPattern','ObjectPattern','AssignmentPattern'].includes(p.type)))fail('RUST_LOCAL_FUNCTION_SIGNATURE');
        const dynamic=n.type==='FunctionExpression';
        const capture={dynamic,outer:new Set(scopes.flatMap(scope=>[...scope.values()])),bindings:new Set(),receiver:false};captureScopes.push(capture);
        const outerResult=callbackResult,outerControls=controls.splice(0);callbackResult='value';predicateDepth++;scopes.push(new Map());
        const bind=callbackParameters(n.params,n.params.map(p=>metadata.types[p.name]??before(p)??'value'));const parameterCode=bind(n.params.map((_,i)=>'mu_closure_args.get('+i+').cloned().unwrap_or(mu_js::Value::Undefined)'));
        const body=n.body.type==='BlockStatement'?block(n.body.body)+'mu_js::Value::Undefined':expr(n.body,'value');
        scopes.pop();predicateDepth--;callbackResult=outerResult;controls.push(...outerControls);captureScopes.pop();
        for(const v of capture.bindings)if(v===initializing)fail('RUST_RECURSIVE_LOCAL_FUNCTION');
        const captured=[...capture.bindings];
        return 'mu_js::managed_function(vec!['+captured.map(v=>v.name+'.clone()').join(',')+'],'+(capture.receiver&&!dynamic?'mu_this.clone()':'mu_js::Value::Undefined')+','+dynamic+',vec![],|mu_env,mu_this,mu_closure_args|{'+captured.map((v,i)=>'let '+v.name+'=mu_env.cells['+i+'].clone();').join('')+parameterCode+body+'})';
    };
    const args=n=>n.some(a=>a.type==='SpreadElement')?'{let mut mu_spread_args=vec![];'+n.map(a=>a.type==='SpreadElement'?'mu_spread_args.extend('+expr(a.argument)+'.iterable_values());':'mu_spread_args.push('+expr(a)+');').join('')+'mu_spread_args}':'vec!['+n.map(a=>expr(a)).join(', ')+']';
    const sequenceElement=n=>{
        const kind=resolveType(type(n));
        if(['Uint8Array','Uint16Array','Uint32Array'].includes(kind))return 'double';if(context.rustDynamicValues&&(!kind||kind==='value'))return 'value';
        if(kind.endsWith('[]'))return kind.slice(0,-2);
        if(kind.startsWith('List<'))return kind.slice(5,-1);
        fail('RUST_SEQUENCE_REQUIRED',kind);
    };
    // Continuations keep the rest of a chain inside its short-circuit branch.
    const chain=(n,next=v=>v)=>{
        if(n.type==='MemberExpression')return chain(n.object,v=>{
            const receiver='mu_chain_'+serial++;
            const access=!context.rustDynamicValues&&!n.computed&&memberName(n)==='length'?receiver+'.length()':receiver+(context.rustDynamicValues?'.dynamic_get(&':'.property(&')+key(n)+')';
            return '{ let '+receiver+' = '+v+'; '+(n.optional?'if '+receiver+'.is_nullish() { mu_js::Value::Undefined } else { ':'')+next(access)+(n.optional?' }':'')+' }';
        });
        if(n.type==='CallExpression'&&n.callee.type==='MemberExpression'&&context.rustClosures){
            const m=n.callee;
            const sequenceSearch=/\[\]$|^List</.test(type(m.object))&&['includes','indexOf','at'].includes(memberName(m));
            if(!sequenceSearch&&/\[\]$|^(List|Queue|Stack)</.test(type(m.object))&&!m.computed)fail('RUST_OPTIONAL_INTRINSIC');
            return chain(m.object,v=>{const receiver='mu_chain_receiver_'+serial++,fn='mu_chain_method_'+serial++;
                const invocation=next(fn+'.call_with('+receiver+'.clone(),'+args(n.arguments)+')');
                const body='let '+fn+'='+receiver+'.property(&'+key(m)+');'+(n.optional?'if '+fn+'.is_nullish(){mu_js::Value::Undefined}else{'+invocation+'}':invocation);
                return '{let '+receiver+'='+v+';'+(m.optional?'if '+receiver+'.is_nullish(){mu_js::Value::Undefined}else{'+body+'}':body)+'}';});
        }
        if(n.type==='CallExpression')return chain(n.callee,v=>{
            if(n.callee.type==='MemberExpression'&&['some','filter','map','includes','push','pop','shift','indexOf','removeAt'].includes(memberName(n.callee))&&/\[\]$|^List</.test(type(n.callee.object)))fail('RUST_OPTIONAL_INTRINSIC');
            if(n.callee.type==='MemberExpression'&&!n.callee.computed&&/\[\]$|^(List|Queue|Stack)</.test(type(n.callee.object)))fail('RUST_UNSUPPORTED_SEQUENCE_METHOD',memberName(n.callee));
            const callable='mu_chain_'+serial++;
            return '{ let '+callable+' = '+v+'; '+(n.optional?'if '+callable+'.is_nullish() { mu_js::Value::Undefined } else { ':'')+next(callable+'.call('+args(n.arguments)+')')+(n.optional?' }':'')+' }';
        });
        return next(expr(n));
    };
    let predicateDepth=0;
    const predicate=(n,element,collection,output='value')=>{
        if(n?.type==='Identifier'&&['Boolean','Number','String'].includes(n.name))return '|v,_,_|'+(n.name==='Boolean'?'mu_js::Value::Bool(v.boolean())':n.name==='Number'?'mu_js::number(mu_js::js_number(&v))':'mu_js::js_string(&v)');
        if(n?.type==='MemberExpression'&&n.object.name==='Number'&&['isFinite','isNaN','isInteger','isSafeInteger'].includes(memberName(n)))return '|v,_,_|mu_js::number_test('+quote(memberName(n))+',&v)';
        if(n?.type!=='ArrowFunctionExpression'||n.async||n.params.length>3||n.params.some(p=>!['Identifier','ArrayPattern','ObjectPattern','AssignmentPattern'].includes(p.type)))fail('RUST_PREDICATE_REQUIRED');
        // These closures are synchronous and cannot escape. Borrowed captures
        // therefore see writes and do not introduce ownership cycles.
        const inspect=n=>{if(n.type==='VariableDeclaration'&&n.kind==='var')fail('RUST_PREDICATE_VAR');for(const v of Object.values(n))for(const c of Array.isArray(v)?v:[v])if(c?.type)inspect(c);};
        inspect(n.body);
        scopes.push(new Map());const bind=callbackParameters(n.params,[element,'double',collection]);const parameterCode=bind(['mu_item','mu_index','mu_array']);
        const outerControls=controls.splice(0);predicateDepth++;
        const outerResult=callbackResult;callbackResult=output;
        const body=n.body.type==='BlockStatement'?block(n.body.body)+'\nmu_js::Value::Undefined':expr(n.body,output);
        callbackResult=outerResult;
        predicateDepth--;controls.push(...outerControls);scopes.pop();
        return '|mu_item, mu_index, mu_array| { '+parameterCode+' '+body+' }';
    };
    const collectionCallback=(n,types,output)=>{
        if(n?.type!=='ArrowFunctionExpression'||n.async||n.params.length>types.length||n.params.some(p=>!['Identifier','ArrayPattern','ObjectPattern','AssignmentPattern'].includes(p.type)))fail('RUST_PREDICATE_REQUIRED');
        const inspect=node=>{if(node.type==='VariableDeclaration'&&node.kind==='var')fail('RUST_PREDICATE_VAR');for(const v of Object.values(node))for(const child of Array.isArray(v)?v:[v])if(child?.type)inspect(child);};inspect(n.body);
        scopes.push(new Map());const bind=callbackParameters(n.params,n.params.map((p,i)=>metadata.types[p.name]??before(p)??types[i]));const parameterCode=bind(types.map((_,i)=>'mu_callback_'+i));
        const outerControls=controls.splice(0),outerResult=callbackResult;predicateDepth++;callbackResult=output;
        const body=n.body.type==='BlockStatement'?block(n.body.body)+'\nmu_js::Value::Undefined':expr(n.body,output);
        predicateDepth--;callbackResult=outerResult;controls.push(...outerControls);scopes.pop();
        return '|'+types.map((_,i)=>'mu_callback_'+i).join(',')+'|{'+parameterCode+body+'}';
    };
    let callbackResult='value';
    const localCall=(binding,n)=>{
        const fn=binding.localFunction;
        if(fn.active)fail('RUST_RECURSIVE_LOCAL_FUNCTION');
        if(n.arguments.some(a=>a.type==='SpreadElement'))fail('RUST_LOCAL_FUNCTION_ARGUMENTS');
        const values=n.arguments.map((a,i)=>expr(a,metadata.types[fn.node.params[i]?.name]??(fn.node.params[i]&&before(fn.node.params[i]))??''));
        const kinds=fn.node.params.map((p,i)=>resolveType((metadata.types[p.name]??before(p)??(n.arguments[i]&&type(n.arguments[i])))||'value'));
        const input='mu_call_args_'+serial++;
        const outerScopes=scopes.splice(0,scopes.length,...fn.scopes.map(s=>new Map(s))),outerControls=controls.splice(0),outerResult=callbackResult;
        scopes.push(new Map());fn.active=true;predicateDepth++;callbackResult='value';
        const bindings=fn.node.params.map((p,i)=>declare(p,'parameter',kinds[i]));
        const body=fn.node.body.type==='BlockStatement'?block(fn.node.body.body)+'\nmu_js::Value::Undefined':expr(fn.node.body);
        predicateDepth--;callbackResult=outerResult;fn.active=false;scopes.splice(0,scopes.length,...outerScopes);controls.push(...outerControls);
        return '{ let '+input+': Vec<mu_js::Value> = vec!['+values.join(',')+']; (|| { '+bindings.map((v,i)=>initialize(v,checked(input+'.get('+i+').cloned().unwrap_or(mu_js::Value::Undefined)',v.type))).join(' ')+' '+body+' })() }';
    };
    const expr=(n,expected='')=>{
        const marker=n&&before(n);
        const value=expression(n,resolveType(expected));
        const parent=n&&parents.get(n);
        const access=(parent?.type==='MemberExpression'&&parent.object===n)||(parent?.type==='CallExpression'&&parent.callee===n);
        return marker?.startsWith('(')&&!access?'mu_js::cast('+value+', '+quote(marker.slice(1,-1))+')':value;
    };
    const expression=(n,expected='')=>{
        if(!n)return 'mu_js::Value::Undefined';
        switch(n.type){
        case 'SequenceExpression':return '{'+n.expressions.slice(0,-1).map(e=>'let _='+expr(e)+';').join('')+expr(n.expressions.at(-1),expected)+'}';
        case 'TemplateLiteral':return n.quasis.reduce((s,q,i)=>s+'let mu_text=mu_js::binary("+",mu_text,'+text(q.value.cooked)+');'+(n.expressions[i]?'let mu_text=mu_js::binary("+",mu_text,mu_js::js_string(&'+expr(n.expressions[i])+'));':''),'{let mu_text=mu_js::text(&[]);')+'mu_text}';
        case 'FunctionExpression':case 'ArrowFunctionExpression':return ownedClosure(n);
        case 'ChainExpression':return chain(n.expression);
        case 'Literal':
            if(n.regex)return CompileRustRegExp(n.regex.pattern,n.regex.flags,fail);
            if(typeof n.value==='bigint'){if(!context.rustDynamicValues||n.value>=(1n<<127n))fail('RUST_BIGINT_RANGE');return 'mu_js::Value::BigInt('+n.value.toString()+'_i128)';}
            return n.value===null?'mu_js::Value::Null':typeof n.value==='string'?text(n.value):typeof n.value==='boolean'?'mu_js::Value::Bool('+n.value+')':'mu_js::number('+(Number.isFinite(n.value)?String(n.value)+'_f64':'f64::INFINITY')+')';
        case 'Identifier':{
            const local=read(n);if(local){if(local.localFunction)fail('RUST_LOCAL_FUNCTION_ESCAPE',n.name);return load(local);}
            if(n.name==='undefined')return 'mu_js::Value::Undefined';
            if(n.name==='NaN'||n.name==='Infinity')return 'mu_js::number(f64::'+(n.name==='NaN'?'NAN':'INFINITY')+')';
            if(n.name===context.className)return context.rustStaticInitialization?'mu_this.clone()':'mu_'+context.className+'_statics()';
            if(context.rustFunctions?.[n.name])return 'mu_js::Value::dynamic_function(|receiver,args|'+context.rustFunctions[n.name]+'(receiver,args))';
            if(context.rustGlobals?.[n.name])return context.rustGlobals[n.name];
            if(context.staticTypes?.includes(n.name))return 'mu_'+n.name+'_statics()';
            if(metadata.types[n.name])return context.rustGlobals?.[n.name]??n.name+'.clone()';
            fail('RUST_UNBOUND_NAME',n.name);break;
        }
        case 'ThisExpression':for(const capture of [...captureScopes].reverse()){if(capture.dynamic)break;capture.receiver=true;}return 'mu_this.clone()';
        case 'ArrayExpression':{
            const kind=resolveType(before(n)??((expected&&expected!=='value'?expected:context.rustDynamicValues?'value[]':type(n)))).replace(/^new /,'');if(!kind || !/\[\]$|^(List|Queue|Stack)</.test(kind))fail('MISSING_ARRAY_TYPE');
            const elem=kind.endsWith('[]')?kind.slice(0,-2):kind.slice(kind.indexOf('<')+1,-1);
            const items='mu_array_'+serial++;
            return '{let mut '+items+'=vec![];'+n.elements.map(e=>{if(!e){if(context.rustDynamicValues)return items+'.push(mu_js::Value::Hole);';fail('SPARSE_ARRAY');}return e.type==='SpreadElement'?items+'.extend('+expr(e.argument)+'.iterable_values());':items+'.push('+expr(e,elem)+');';}).join('')+'mu_js::sequence('+quote(kind)+','+items+')}';
        }
        case 'ObjectExpression':{
            const kind=resolveType(before(n)??((expected&&expected!=='value'?expected:'')||(context.rustDynamicValues?'Dictionary<string,value>':'')));if(!kind.startsWith('Dictionary<'))fail('MISSING_OBJECT_TYPE');
            const parts=SplitTypes(kind.slice(11,-1));
            const result='mu_literal_'+serial++;
            return '{let '+result+'=mu_js::dictionary('+quote(kind)+',vec![]);'+n.properties.map(p=>{
                if(p.type==='SpreadElement')return 'mu_js::copy_properties('+result+'.clone(),'+expr(p.argument)+');';
                if(p.type!=='Property'||p.kind!=='init')fail('UNSUPPORTED_PROPERTY');
                const k=p.key.name??String(p.key.value);if(!p.computed&&parts[0]!=='string'&&!/^-?\d+$/.test(k))fail('INVALID_DICTIONARY_KEY');
                const key=p.computed?expr(p.key):parts[0]==='string'?text(k):'mu_js::number('+Number(k)+'_f64)';
                return result+'.set('+key+','+expr(p.value,parts[1])+');';
            }).join('')+result+'}';
        }
        case 'MemberExpression':{
            const field=memberName(n);
            if(n.object.name==='Math'&&field==='random'){if(!context.rustRandom)fail('RUST_RANDOM_HOST_REQUIRED');return 'mu_js::Value::function(|_|'+context.rustRandom+'())';}
            if(n.object.name==='Math'&&field==='PI')return 'mu_js::number(std::f64::consts::PI)';
            // Runtime property dispatch distinguishes Map/Set from ordinary size fields.
            if(field==='size'&&!n.computed)return expr(n.object)+'.property(&'+text('size')+')';
            if(field==='length'&&!n.computed&&!context.rustDynamicValues){if(n.object.type==='CallExpression'&&n.object.callee.object?.name==='Object'&&memberName(n.object.callee)==='keys')return 'mu_js::number('+expr(n.object.arguments[0])+'.keys().len() as f64)';return expr(n.object)+'.length()';}
            return owner(n)+(context.rustDynamicValues?'.dynamic_get(&':'.get(&')+key(n)+')';
        }
        case 'BinaryExpression':
            if(n.operator==='in')return '{let mu_key='+expr(n.left)+';let mu_owner='+expr(n.right)+';mu_js::Value::Bool(mu_owner.contains(&mu_js::js_string(&mu_key)))}';
            if(n.operator==='instanceof'){const known=new Set([context.className,...(context.rustInstanceTypes??[])]);if(n.right.type!=='Identifier'||!known.has(n.right.name)||lookup(n.right.name))fail('RUST_INSTANCEOF_CLASS_REQUIRED');return expr(n.left)+'.instance_of('+quote(n.right.name)+')';}
            if(!['+','-','*','**','/','%','<','<=','>','>=','==','===','!=','!==','&','|','^','<<','>>','>>>'].includes(n.operator))fail('UNSUPPORTED_OPERATOR',n.operator);
            return '{ let mu_left = '+expr(n.left)+'; let mu_right = '+expr(n.right)+'; mu_js::'+(context.rustDynamicValues?'dynamic_binary':'binary')+'('+quote(n.operator)+', mu_left, mu_right) }';
        case 'LogicalExpression':
            if(!['&&','||','??'].includes(n.operator))fail('UNSUPPORTED_OPERATOR',n.operator);
            return '{ let mu_left = '+expr(n.left)+'; if '+(n.operator==='??'?'mu_left.is_nullish()':(n.operator==='&&'?'':'!')+'mu_left.boolean()')+' { '+expr(n.right,expected)+' } else { mu_left } }';
        case 'ConditionalExpression':return 'if '+expr(n.test)+'.boolean() { '+expr(n.consequent,expected)+' } else { '+expr(n.alternate,expected)+' }';
        case 'UnaryExpression':
            if(n.operator==='typeof')return 'mu_js::js_typeof(&'+expr(n.argument)+')';
            if(n.operator==='delete'&&n.argument.type==='MemberExpression')return expr(n.argument.object)+'.remove(&'+key(n.argument)+')';
            if(!['!','~','+','-'].includes(n.operator))fail('UNSUPPORTED_OPERATOR',n.operator);
            return 'mu_js::'+(context.rustDynamicValues?'dynamic_unary':'unary')+'('+quote(n.operator)+', '+expr(n.argument)+')';
        case 'AssignmentExpression':case 'UpdateExpression':{
            if(n.type==='AssignmentExpression'&&n.operator==='='&&['ArrayPattern','ObjectPattern'].includes(n.left.type)){const rhs='mu_destructure_'+serial++;return '{let '+rhs+'='+expr(n.right,n.left.type==='ArrayPattern'?'value[]':'Dictionary<string,value>')+';'+assignPattern(n.left,rhs+'.clone()')+rhs+'}';}
            const left=n.left??n.argument;
            const loc=location(left),op=n.operator;
            if(['??=','&&=','||='].includes(op)){const condition=op==='??='?'mu_old.is_nullish()':(op==='||='?'!':'')+'mu_old.boolean()';return '{'+loc.setup+'let mu_old='+loc.old+';if '+condition+' {let mu_new='+expr(n.right,type(left))+';'+loc.put('mu_new.clone()')+';mu_new}else{mu_old}}';}
            if(!['=','+=','-=','*=','**=','/=','%=','&=','|=','^=','<<=','>>=','>>>=','++','--'].includes(op))fail('UNSUPPORTED_OPERATOR',op);
            const marker=n.right&&before(n.right);
            if(['Dictionaryclear','Listclear','Queueclear','Stackclear'].includes(marker))return '{ '+loc.setup+loc.old+'.clear(); mu_js::Value::Undefined }';
            const value=n.right?expr(n.right,type(left)):'mu_js::number(1.0)';
            const binary=op==='++'?'+':op==='--'?'-':op.slice(0,-1);
            return '{ '+loc.setup+(op==='='?'':'let mu_old = '+loc.old+'; ')+'let mu_new = '+(op==='='?value:'mu_js::'+(context.rustDynamicValues?'dynamic_binary':'binary')+'('+quote(binary)+', mu_old.clone(), '+value+')')+'; '+loc.put('mu_new.clone()')+'; '+(n.type==='UpdateExpression'&&!n.prefix?'mu_old':'mu_new')+' }';
        }
        case 'CallExpression':{
            if(n.callee.type==='Identifier'){
                if(raw?.has(n.callee.name))fail('NATIVE_EXPRESSION');
                if(['eval','Function'].includes(n.callee.name))fail('UNSUPPORTED_CALL');
                const local=read(n.callee);
                if(local?.localFunction)return localCall(local,n);
                if(local)return expr(n.callee)+'.call('+args(n.arguments)+')';
                if(n.callee.name==='BigInt'){if(!context.rustDynamicValues||n.arguments.length!==1)fail('RUST_BIGINT_CONTRACT');return 'mu_js::bounded_bigint('+expr(n.arguments[0])+')';}
                if(n.callee.name==='atob'){if(n.arguments.length!==1)fail('UNSUPPORTED_CALL');return 'mu_js::decode_base64('+expr(n.arguments[0])+')';}
                if(n.callee.name==='parseInt'){if(n.arguments.length<1||n.arguments.length>2)fail('UNSUPPORTED_CALL');return 'mu_js::parse_int('+expr(n.arguments[0])+','+(n.arguments[1]?expr(n.arguments[1]):'mu_js::Value::Undefined')+')';}
                if(['String','Number','Boolean'].includes(n.callee.name)){if(n.arguments.length>1)fail('UNSUPPORTED_CALL');const value=n.arguments.length?expr(n.arguments[0]):n.callee.name==='String'?text(''):'mu_js::Value::Undefined';return n.callee.name==='String'?'mu_js::js_string(&'+value+')':n.callee.name==='Number'?'mu_js::number(mu_js::js_number(&'+(n.arguments.length?value:'mu_js::number(0.0)')+'))':'mu_js::Value::Bool('+value+'.boolean())';}
                if(n.callee.name==='isFinite')return 'mu_js::Value::Bool('+expr(n.arguments[0])+'.number().is_finite())';
                if(context.rustGlobals?.[n.callee.name])return expr(n.callee)+'.call('+args(n.arguments)+')';
                return (context.rustFunctions?.[n.callee.name]??'mu_'+n.callee.name+'_value')+'(mu_js::Value::Undefined, '+args(n.arguments)+')';
            }
            if(n.callee.type==='MemberExpression'){
                const m=n.callee,field=memberName(m);
                if(m.object.name==='BigInt'&&field==='asIntN'){if(!context.rustDynamicValues||n.arguments.length!==2)fail('RUST_BIGINT_CONTRACT');return 'mu_js::bigint_as_int_n('+expr(n.arguments[0])+', '+expr(n.arguments[1])+')';}
                if(m.object.name==='Object'&&field==='hasOwn'){if(n.arguments.length!==2)fail('UNSUPPORTED_CALL');return 'mu_js::Value::Bool('+expr(n.arguments[0])+'.contains(&mu_js::js_string(&'+expr(n.arguments[1])+')))';}
                if(m.object.name==='JSON'&&['parse','stringify'].includes(field)){if(n.arguments.length!==1)fail('RUST_JSON_OPTIONS_UNSUPPORTED');return 'mu_js::json_'+(field==='parse'?'parse':'stringify')+'('+expr(n.arguments[0])+').expect("Invalid JSON operation")';}
                if(m.object.name==='Number'&&['isFinite','isNaN','isInteger','isSafeInteger'].includes(field)){if(n.arguments.length!==1)fail('UNSUPPORTED_CALL');return 'mu_js::number_test('+quote(field)+',&'+expr(n.arguments[0])+')';}
                if(m.object.name==='Array'&&field==='isArray'){if(n.arguments.length!==1)fail('UNSUPPORTED_CALL');return 'mu_js::Value::Bool(matches!('+expr(n.arguments[0])+',mu_js::Value::Sequence(ref s) if !s.borrow().typed))';}
                if(['Array','Uint8Array','Uint16Array','Uint32Array'].includes(m.object.name)&&field==='from'){
                    if(n.arguments.length<1||n.arguments.length>2)fail('UNSUPPORTED_CALL');const out=expected&&expected!=='value'?expected:'value[]';
                    const callback=n.arguments[1]?predicate(n.arguments[1],'value','value[]',out.endsWith('[]')?out.slice(0,-2):'value'):'|v,_,_|v';
                    const from='mu_js::array_from('+expr(n.arguments[0],'Dictionary<string,value>')+','+quote(m.object.name==='Array'?out:'double[]')+','+callback+')';return m.object.name==='Array'?from:'mu_js::typed_array('+({Uint8Array:8,Uint16Array:16,Uint32Array:32}[m.object.name])+','+from+')';
                }
                if(m.object.name==='Object'&&field==='defineProperties'){if(n.arguments.length!==2)fail('UNSUPPORTED_CALL');return 'mu_js::define_properties('+expr(n.arguments[0])+','+expr(n.arguments[1],'Dictionary<string,value>')+')';}
                if(m.object.name==='Object'&&field==='defineProperty'){
                    if(n.arguments.length!==3)fail('UNSUPPORTED_CALL');return 'mu_js::define_property('+expr(n.arguments[0])+','+expr(n.arguments[1])+','+expr(n.arguments[2],'Dictionary<string,value>')+')';
                }
                if(m.object.name==='Object'&&['entries','values'].includes(field)){if(n.arguments.length!==1)fail('UNSUPPORTED_CALL');return 'mu_js::object_entries('+expr(n.arguments[0])+','+(field==='values')+')';}
                if(m.object.name==='Object'&&field==='keys'){
                    if(n.arguments.length!==1)fail('UNSUPPORTED_CALL');return 'mu_js::sequence("string[]",'+expr(n.arguments[0])+'.keys())';
                }
                if(m.object.name==='Object'&&field==='assign'){
                    if(!n.arguments.length)fail('UNSUPPORTED_CALL');
                    const kind=resolveType(type(n.arguments[0]));
                    const fields=context.rustClassFields?.[kind];
                    if(!kind.startsWith('Dictionary<')&&!fields&&!context.rustDynamicValues)fail('RUST_ASSIGN_TYPE_REQUIRED');
                    const sources='vec!['+n.arguments.slice(1).map(a=>expr(a,fields||context.rustDynamicValues?'Dictionary<string,value>':kind)).join(',')+']';
                    return context.rustDynamicValues?'mu_js::assign_dynamic('+expr(n.arguments[0])+','+sources+')':fields?'mu_js::assign_fields('+expr(n.arguments[0])+', '+sources+', &['+Object.entries(fields).map(([k,t])=>'('+quote(k)+','+quote(t)+')').join(',')+'])':'mu_js::assign('+expr(n.arguments[0])+', '+sources+')';
                }
                if(m.object.name==='Math'){
                    if(field==='random'){if(!context.rustRandom)fail('RUST_RANDOM_HOST_REQUIRED');if(n.arguments.length)fail('UNSUPPORTED_MATH_ARITY',field);return context.rustRandom+'()';}
                    if(!['sqrt','round','abs','floor','ceil','trunc','sin','cos','tan','pow','sign','min','max','clz32','hypot','atan2','imul','fround'].includes(field))fail('UNSUPPORTED_MATH',field);
                    if(!['min','max','hypot'].includes(field)&&n.arguments.length!==(['pow','atan2','imul'].includes(field)?2:1))fail('UNSUPPORTED_MATH_ARITY',field);
                    return 'mu_js::math('+quote(field)+', '+args(n.arguments)+')';
                }
                const receiver=owner(m);
                if(['Uint8Array','Uint16Array','Uint32Array'].includes(type(m.object))&&!['at','includes','indexOf','values','keys','entries','slice','fill','find','findIndex','every','some','filter','map','join'].includes(field))fail('RUST_UNSUPPORTED_TYPED_ARRAY_METHOD',field);
                if(field==='test'){if(n.arguments.length!==1)fail('UNSUPPORTED_CALL');return receiver+'.regex_test('+expr(n.arguments[0])+')';}
                if(field==='match'||field==='matchAll'){if(n.arguments.length!==1)fail('UNSUPPORTED_CALL');return receiver+'.regex_matches('+expr(n.arguments[0])+','+(field==='matchAll')+')';}
                if(['trim','trimStart','trimEnd','toUpperCase','toLowerCase','padStart','padEnd','startsWith','endsWith','split','charCodeAt','charAt','substring','repeat'].includes(field)||(type(m.object)==='string'&&['includes','indexOf'].includes(field)))return receiver+'.string_method('+quote(field)+','+args(n.arguments)+')';
                if(field==='slice')return receiver+'.slice_values('+(n.arguments[0]?expr(n.arguments[0]):'mu_js::Value::Undefined')+','+(n.arguments[1]?expr(n.arguments[1]):'mu_js::Value::Undefined')+')';
                if(field==='splice')return receiver+'.splice_values('+args(n.arguments)+')';
                if(field==='join')return receiver+'.join('+(n.arguments[0]?expr(n.arguments[0]):'mu_js::Value::Undefined')+')';
                if(field==='fill')return receiver+'.fill_values('+[0,1,2].map(i=>n.arguments[i]?expr(n.arguments[i]):'mu_js::Value::Undefined').join(',')+')';
                if(field==='flat')return receiver+'.flatten('+(n.arguments[0]?'mu_js::index(&'+expr(n.arguments[0])+')':'1')+')';


                if(['set','get','add','has','delete','clear','entries','keys','values'].includes(field)){
                    const count={set:2,get:1,add:1,has:1,delete:1,clear:0,entries:0,keys:0,values:0}[field];if(n.arguments.length!==count)fail('RUST_COLLECTION_ARITY',field);
                    const id='mu_collection_'+serial++,items='mu_collection_args_'+serial++;
                    const known=resolveType(type(m.object));
                    const call=['entries','keys','values'].includes(field)&&(['Uint8Array','Uint16Array','Uint32Array'].includes(known)||/\[\]$|^List</.test(known))?id+'.iterator('+({entries:3,keys:1,values:2}[field])+')':id+'.get(&'+text(field)+').call('+items+')';
                    return '{let '+id+'='+receiver+';let '+items+':Vec<mu_js::Value>='+args(n.arguments)+';'+call+'}';
                }
                if(field==='reduce'||field==='sort'){
                    const elem=sequenceElement(m.object),out=resolveType(expected||'value');
                    if(field==='sort'&&!n.arguments.length)fail('RUST_UNSUPPORTED_SEQUENCE_METHOD',field);
                    if(n.arguments.length<1||n.arguments.length>(field==='reduce'?2:1))fail('RUST_COLLECTION_ARITY',field);
                    const cb=collectionCallback(n.arguments[0],field==='reduce'?[out,elem,'double',resolveType(type(m.object))]:[elem,elem],field==='reduce'?out:'double');
                    return '{let mu_sequence='+receiver+';'+(field==='reduce'?'let mu_initial='+(n.arguments.length===2?'Some('+expr(n.arguments[1],out)+')':'None')+';mu_sequence.reduce(mu_initial,'+cb+')':'mu_sequence.sort('+cb+')')+'}';
                }
                if(['some','filter','map','every','find','findIndex','flatMap','forEach'].includes(field)){
                    if(n.arguments.length!==1)fail('RUST_PREDICATE_REQUIRED');
                    const element=sequenceElement(m.object),output=resolveType(before(n)??((expected&&expected!=='value'?expected:'')||(context.rustDynamicValues?'value[]':'')));
                    if(field==='map'&&!/\[\]$|^List<.*>$/.test(output))fail('RUST_MAP_RESULT_TYPE');
                    const mapped=field==='flatMap'?'value':field==='map'?(output.endsWith('[]')?output.slice(0,-2):output.slice(5,-1)):'value';
                    const callback=predicate(n.arguments[0],element,resolveType(type(m.object)),mapped);
                    if(field==='forEach')return '{let mu_sequence='+receiver+';mu_sequence.each('+callback+')}';
                    if(field==='find'||field==='findIndex')return '{let mu_sequence='+receiver+';mu_sequence.find_value('+(field==='findIndex')+','+callback+')}';
                    if(field==='flatMap')return '{let mu_sequence='+receiver+';mu_sequence.map("value[]",'+callback+').flatten(1)}';
                    if(field==='map')return '{ let mu_sequence = '+receiver+'; mu_sequence.map('+quote(output)+', '+callback+') }';
                    return field==='every'?'{let mu_sequence='+receiver+';mu_sequence.every('+callback+')}':'{ let mu_sequence = '+receiver+'; mu_sequence.select('+(field==='some')+', '+callback+') }';
                }
                if(field==='hasOwnProperty')return 'mu_js::Value::Bool('+receiver+'.contains(&'+expr(n.arguments[0])+'))';
                if(field==='push'||field==='unshift'){
                    const kind=resolveType(type(m.object)),element=context.rustDynamicValues&&(!kind||kind==='value')?'value':kind.endsWith('[]')?kind.slice(0,-2):SplitTypes(kind.slice(kind.indexOf('<')+1,-1)).at(-1);
                    const target='mu_push_target_'+serial++,items='mu_push_items_'+serial++;
                    const values=n.arguments.map(a=>{
                        if(a.type==='SpreadElement'){sequenceElement(a.argument);return items+'.extend('+expr(a.argument)+'.spread());';}
                        return items+'.push('+expr(a,element)+');';
                    }).join(' ');
                    return '{ let '+target+' = '+receiver+'; let mut '+items+': Vec<mu_js::Value> = vec![]; '+values+' '+target+'.'+(field==='unshift'?'unshift_all':'push_all')+'('+items+') }';
                }
                if(field==='includes'||field==='indexOf'||field==='at'){
                    if(field==='includes')sequenceElement(m.object);
                    if(n.arguments.length>(field==='at'?1:2))fail('UNSUPPORTED_CALL');
                    const argument=i=>n.arguments[i]?expr(n.arguments[i]):'mu_js::Value::Undefined';
                    if(field==='at')return receiver+'.at('+argument(0)+')';
                    return receiver+(field==='includes'?'.includes(&':'.index_of_from(&')+argument(0)+', '+argument(1)+')';
                }
                if(field==='pop'||field==='shift')return receiver+'.pop('+(field==='shift')+')';
                if(field==='removeAt')return '{ '+receiver+'.remove_at(&'+expr(n.arguments[0])+'); mu_js::Value::Undefined }';
                if(!m.computed&&/\[\]$|^(List|Queue|Stack)</.test(resolveType(type(m.object))))fail('RUST_UNSUPPORTED_SEQUENCE_METHOD',field);
                return '{let mu_call_receiver='+receiver+';let mu_call_function=mu_call_receiver.get(&'+key(m)+');let mu_call_args='+args(n.arguments)+';mu_call_function.call_with(mu_call_receiver,mu_call_args)}';
            }
            fail('UNSUPPORTED_CALL');break;
        }
        case 'NewExpression':
            if(n.callee.name==='WeakMap'){if(n.arguments.length)fail('RUST_WEAKMAP_CONSTRUCTOR');return 'mu_js::weak_map()';}
            if(['Uint8Array','Uint16Array','Uint32Array'].includes(n.callee.name)){if(n.arguments.length>1)fail('RUST_TYPED_ARRAY_BUFFER_UNSUPPORTED');return 'mu_js::typed_array('+({Uint8Array:8,Uint16Array:16,Uint32Array:32}[n.callee.name])+','+(n.arguments.length?expr(n.arguments[0],'double[]'):'mu_js::Value::Undefined')+')';}
            if(['Map','Set'].includes(n.callee.name)){
                if(n.arguments.length>1)fail('RUST_COLLECTION_ARITY',n.callee.name);
                return 'mu_js::ordered('+(n.callee.name==='Set')+','+(n.arguments.length?'Some('+expr(n.arguments[0],n.callee.name==='Set'?'value[]':'value[][]')+')':'None')+')';
            }
            if(n.callee.name==='Array'){
                if(context.rustDynamicValues&&!before(n)&&(!expected||expected==='value'||expected==='value[]'))return 'mu_js::dynamic_array('+args(n.arguments)+')';
                const kind=resolveType(before(n)??((expected&&expected!=='value'?expected:'')||(context.rustDynamicValues?'value[]':'')));
                if(!kind.endsWith('[]')||n.arguments.length!==1)fail('MISSING_ARRAY_TYPE');
                return 'mu_js::allocate('+quote(kind)+', '+expr(n.arguments[0])+')';
            }
            return (context.rustConstructors?.[n.callee.name]??'mu_'+n.callee.name+'_new_value')+'('+args(n.arguments)+')';
        default:fail('UNSUPPORTED_EXPRESSION',n.type);
        }
    };
    const controls=[];
    const statements=nodes=>nodes.map(statement).join('\n');
    const native=text=>{
        const bindings=new Map();for(const scope of scopes)for(const [name,v] of scope)if(v.ready)bindings.set(name,v);
        const names=[...bindings].filter(([name])=>!['self','Self','super','crate'].includes(name));
        return '{\n'+names.map(([name,v])=>'let '+(v.kind==='const'?'':'mut ')+'r#'+name+' = '+load(v)+';').join('\n')+'\n'+text+'\n'+names.filter(([,v])=>v.kind!=='const').map(([name,v])=>store(v,'r#'+name)+';').join('\n')+'\n}';
    };
    const predeclare=nodes=>{
        const locals=[];
        if(context.rustClosures)for(const n of nodes)if(n.type==='FunctionDeclaration')locals.push(declare(n.id,'function','value'));
        for(const n of nodes)if(n.type==='VariableDeclaration'&&n.kind!=='var')for(const d of n.declarations)for(const id of bindingNames(d.id))locals.push(declare(id,n.kind,typeOf(id)));
        return locals.map(v=>initialize(v,context.rustClosures?'mu_js::Value::Uninitialized':'mu_js::Value::Undefined')).join('\n')+(context.rustClosures?nodes.filter(n=>n.type==='FunctionDeclaration').map(n=>{const v=lookup(n.id.name);v.ready=true;return store(v,ownedClosure({...n,type:'FunctionExpression',id:null}))+';';}).join(''):'');
    };
    const block=nodes=>{
        scopes.push(new Map());
        const declarations=predeclare(nodes);
        const body=statements(nodes);scopes.pop();
        return '{\n'+declarations+'\n'+body+'\n}';
    };
    const bindPattern=(n,value)=>{
        if(n.type==='Identifier'){
            const v=lookup(n.name);if(!v)fail('RUST_UNBOUND_NAME',n.name);
            v.ready=true;return store(v,value)+';';
        }
        const item='mu_pattern_'+serial++;
        if(n.type==='AssignmentPattern')return 'let '+item+' = '+value+'; '+bindPattern(n.left,'if matches!('+item+',mu_js::Value::Undefined) { '+expr(n.right,lookup(n.left.name)?.type??'')+' } else { '+item+' }');
        if(n.type==='ArrayPattern')return 'let '+item+' = '+value+'; '+item+'.require_sequence(); '+n.elements.map((e,i)=>e?bindPattern(e,item+'.pattern_index('+i+')'):'').join(' ');
        if(n.type==='ObjectPattern')return 'let '+item+' = '+value+'; '+item+'.require_data_object(); '+n.properties.map(p=>bindPattern(p.value,item+'.property(&'+text(String(p.key.name??p.key.value))+')')).join(' ');
        fail('RUST_UNSUPPORTED_PATTERN');
    };
    const assignPattern=(n,value)=>{
        if(n.type==='ArrayPattern'||n.type==='ObjectPattern'){const item='mu_destructure_'+serial++;return 'let '+item+'='+value+';'+(n.type==='ArrayPattern'?item+'.require_sequence();'+n.elements.map((e,i)=>e?assignPattern(e,item+'.pattern_index('+i+')'):'').join(''):item+'.require_data_object();'+n.properties.map(p=>assignPattern(p.value,item+'.property(&'+text(p.key.name??String(p.key.value))+')')).join(''));}
        if(n.type==='AssignmentPattern'){const item='mu_default_'+serial++;return 'let '+item+'='+value+';'+assignPattern(n.left,'if matches!('+item+',mu_js::Value::Undefined){'+expr(n.right)+'}else{'+item+'}');}
        const loc=location(n),item='mu_assigned_'+serial++;return 'let '+item+'='+value+';'+loc.setup+loc.put(item)+';';
    };
    const statement=n=>{
        switch(n.type){
        case 'FunctionDeclaration':if(!context.rustClosures)fail('RUST_LOCAL_FUNCTION_ESCAPE');return '';
        case 'BlockStatement':return block(n.body);
        case 'EmptyStatement':return ';';
        case 'VariableDeclaration':return n.declarations.map(d=>{
            if(d.id.type!=='Identifier'){
                const kind=type(d.init)||(d.id.type==='ArrayPattern'?'double[]':'Dictionary<string,value>');
                return bindPattern(d.id,expr(d.init,kind));
            }
            const v=lookup(d.id.name);if(!v)fail('RUST_UNBOUND_NAME',d.id.name);
            if(d.init?.type==='ArrowFunctionExpression'&&!context.rustClosures){
                ValidateLocalArrow(n.kind,d.init,()=>fail('RUST_LOCAL_FUNCTION_SIGNATURE'),()=>fail('RUST_PREDICATE_VAR'));
                v.localFunction={node:d.init,scopes:scopes.map(s=>new Map(s)),active:false};v.ready=true;return '';
            }
            if(context.rustClosures&&['ArrowFunctionExpression','FunctionExpression'].includes(d.init?.type))v.type='value';const outerInitializing=initializing;initializing=v;const value=d.init?expr(d.init,v.type):'mu_js::Value::Undefined';initializing=outerInitializing;v.ready=true;return d.init?store(v,value)+';':context.rustClosures&&n.kind!=='var'?'*'+v.name+'.borrow_mut()=mu_js::Value::Undefined;':'';
        }).join('\n');
        case 'ExpressionStatement':
            if(n.expression.type==='CallExpression'&&raw?.has(n.expression.callee.name))return native(raw.get(n.expression.callee.name));
            return 'let _ = '+expr(n.expression)+';';
        case 'ReturnStatement':return 'return '+(n.argument?checked(expr(n.argument,predicateDepth?callbackResult:result),predicateDepth?callbackResult:result):'mu_js::Value::Undefined')+';';
        case 'IfStatement':return 'if '+expr(n.test)+'.boolean() { '+statement(n.consequent)+' }'+(n.alternate?' else { '+statement(n.alternate)+' }':'');
        case 'ForStatement':case 'WhileStatement':case 'DoWhileStatement':{
            const id=label++;scopes.push(new Map());let pre='';
            if(n.init?.type==='VariableDeclaration'&&n.init.kind!=='var')for(const d of n.init.declarations)for(const id of bindingNames(d.id)){const v=declare(id,n.init.kind,typeOf(id));pre+=initialize(v,'mu_js::Value::Undefined')+'\n';}
            if(n.init)pre+=n.init.type==='VariableDeclaration'?statement(n.init):'let _ = '+expr(n.init)+';';
            controls.push({id,loop:true});const body=statement(n.body);controls.pop();
            const iteration=context.rustClosures?[...scopes.at(-1).values()].filter(v=>v.kind==='let').map(v=>v.name+'=mu_js::cell('+load(v)+');').join(''):'';
            const condition=n.test?expr(n.test)+'.boolean()':'true',update=n.update?'let _ = '+expr(n.update)+';':'';scopes.pop();
            return '{ '+pre+"\n'mu_loop_"+id+': loop { '+(n.type==='DoWhileStatement'?'':'if !('+condition+') { break; }')+"\n'mu_body_"+id+': { '+body+' }\n'+iteration+update+(n.type==='DoWhileStatement'?'if !('+condition+') { break; }':'')+' }}';
        }
        case 'ForOfStatement':{
            if(n.await)fail('UNSUPPORTED_FOR_OF');const kind=resolveType(type(n.right));if(['string','double','int','bool'].includes(kind))fail('RUST_SEQUENCE_REQUIRED',kind);const element=kind.endsWith('[]')?kind.slice(0,-2):kind.startsWith('List<')?kind.slice(5,-1):'value';
            const id=label++,iterator='mu_iter_'+serial++,item='mu_item_'+serial++;scopes.push(new Map());let receiver,binding='';
            if(n.left.type==='VariableDeclaration'){
                if(n.left.declarations.length!==1)fail('UNSUPPORTED_FOR_OF');const d=n.left.declarations[0],kind=n.left.kind;
                const ids=bindingNames(d.id);for(const name of ids){const v=kind==='var'?lookup(name.name):declare(name,kind,resolveType(metadata.types[name.name]??before(name)??(d.id.type==='Identifier'?element:context.rustDynamicValues?'value':'double')));if(kind!=='var')binding+=initialize(v,'mu_js::Value::Undefined');}
                receiver=expr(n.right);binding+=bindPattern(d.id,item);
            }else{receiver=expr(n.right);const loc=location(n.left);binding=loc.setup+loc.put(item)+';';}
            controls.push({id,loop:true});const body=statement(n.body);controls.pop();scopes.pop();
            return '{let '+iterator+'='+receiver+'.iterator(0);'+"'mu_loop_"+id+': while let Some('+item+')='+iterator+'.next_value(){'+binding+"'mu_body_"+id+':{'+body+'}}}';
        }
        case 'ForInStatement':{
            if(n.left.type!=='Identifier')fail('UNSUPPORTED_FOR_IN');const id=label++,loc=location(n.left),dict='mu_dict_'+serial++;
            controls.push({id,loop:true});const body=statement(n.body);controls.pop();
            return '{ let '+dict+' = '+expr(n.right)+"; 'mu_loop_"+id+': for mu_key in '+dict+'.keys() { if !'+dict+'.contains(&mu_key) {continue;} '+loc.put('mu_key')+"; 'mu_body_"+id+': { '+body+' } }}';
        }
        case 'BreakStatement':case 'ContinueStatement':{
            if(n.label)fail('UNSUPPORTED_LABEL');const c=n.type==='BreakStatement'?controls.at(-1):controls.findLast(c=>c.loop);if(!c)fail('IR_LOOP_CONTROL');return "break 'mu_"+(n.type==='BreakStatement'?'loop_':'body_')+c.id+';';
        }
        case 'SwitchStatement':{
            scopes.push(new Map());const declarations=predeclare(n.cases.flatMap(c=>c.consequent));
            const id=label++;controls.push({id,loop:false});let tests='',fallback=-1;
            for(let i=0;i<n.cases.length;i++){const c=n.cases[i];if(c.test)tests+='if mu_start == usize::MAX && mu_switch.same(&'+expr(c.test)+') {mu_start='+i+';}\n';else fallback=i;}
            const bodies=n.cases.map((c,i)=>'if mu_start <= '+i+' { '+statements(c.consequent)+' }').join('\n');controls.pop();
            const discriminant=expr(n.discriminant);scopes.pop();
            return '{ '+declarations+' let mu_switch = '+discriminant+'; let mut mu_start = usize::MAX; '+tests+(fallback<0?'':'if mu_start == usize::MAX {mu_start='+fallback+';}')+" 'mu_loop_"+id+': loop { '+bodies+' break; }}';
        }
        case 'ThrowStatement':return '{ let _ = '+(['NewExpression','CallExpression'].includes(n.argument.type)&&['Error','Exception','TypeError','RangeError','SyntaxError'].includes(n.argument.callee.name)?args(n.argument.arguments):expr(n.argument))+'; panic!("Translated JavaScript throw"); }';
        default:fail('UNSUPPORTED_STATEMENT',n.type);
        }
    };
    const body=block(node.body.body);
    const initial=params.map((v,i)=>{const value=checked('mu_args.get('+i+').filter(|v| !matches!(v,mu_js::Value::Undefined)).cloned().unwrap_or_else(|| '+(parameters[i].value?expr(parameters[i].value,v.type):'mu_js::Value::Undefined')+')',v.type);return v.pattern?v.bindings.map(v=>initialize(v,'mu_js::Value::Uninitialized')).join('')+bindPattern(v.pattern,value):initialize(v,value);}).join('\n');
    const vars=variables.filter(v=>v.kind==='var').map(v=>initialize(v,'mu_js::Value::Undefined')).join('\n');
    const inner=context.rustValueName??'mu_'+name+'_value';
    const lint='#[allow(non_snake_case, unused_variables, unused_mut, unused_assignments, unused_labels, unreachable_code, unused_parens)]';
    let out=lint+'\npub fn '+inner+'(mu_this: mu_js::Value, mu_args: Vec<mu_js::Value>) -> mu_js::Value {\n'+initial+'\n'+vars+'\n'+body+'\n'+(result==='void'||context.rustDynamicValues?'mu_js::Value::Undefined':'panic!("Missing return")')+'\n}';
    if(context.rustInternal)return out;
    const declarations=parameters.map((p,i)=>'mu_arg_'+i+': '+AbiType(resolveType(p.type),wasm));
    const values=parameters.map((p,i)=>FromAbi('mu_arg_'+i,resolveType(p.type),wasm));
    const exportName=context.rustExportName??name;
    if(context.rustReceiver)declarations.unshift('mu_receiver: '+(wasm?'u32':'mu_js::Value'));
    const receiver=context.rustReceiver?(wasm?'mu_js::handle(mu_receiver)':'mu_receiver'):'mu_js::Value::Undefined';
    out+='\n'+(wasm?'#[cfg(target_arch="wasm32")]\n#[unsafe(export_name = "mu_'+exportName+'")]\n':'')+lint+'\npub '+(wasm?'extern "C" ':'')+'fn mu_'+exportName+'('+declarations.join(', ')+') -> '+AbiType(resolveType(result),wasm)+' { '+ToAbi(inner+'('+receiver+', vec!['+values.join(', ')+'])',resolveType(result),wasm)+' }';
    return out;
}
export function SplitTypes(text){const out=[];let depth=0,start=0;for(let i=0;i<text.length;i++){if(text[i]==='<')depth++;if(text[i]==='>')depth--;if(text[i]===','&&depth===0){out.push(text.slice(start,i).trim());start=i+1;}}out.push(text.slice(start).trim());return out;}
export function AbiType(type,wasm){return ({void:'()',double:'f64',float:'f32',int:'i32',uint:'u32',long:'i64',ulong:'u64',bool:wasm?'i32':'bool'})[type]??(wasm?'u32':'mu_js::Value');}
export function FromAbi(value,type,wasm){return type==='bool'?'mu_js::Value::Bool('+value+(wasm?' != 0':'')+')':['double','float','int','uint','long','ulong'].includes(type)?'mu_js::number('+value+' as f64)':wasm?'mu_js::handle('+value+')':value;}
export function ToAbi(value,type,wasm){return type==='void'?'{ let _ = '+value+'; }':type==='bool'?(wasm?'i32::from('+value+'.boolean())':value+'.boolean()'):['double','float','int','uint','long','ulong'].includes(type)?'mu_js::convert('+value+', '+JSON.stringify(type)+').number() as '+AbiType(type,wasm):wasm?'mu_js::retain('+value+')':value;}
