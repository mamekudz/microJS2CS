// Checked reference-value lowering for the existing annotated compatibility API.
// Collection clones copy handles, never the underlying storage.
export function EmitRustCompatibility(node, options) {
    const {name,source,before,metadata,parameters,result,fail,context,raw}=options;
    const wasm=context.target==='wasm';
    let serial=0,label=0;
    let localPrefix='mu_local_';while(source.includes(localPrefix))localPrefix+='x_';
    const parents=new WeakMap();
    const parentTree=n=>{for(const value of Object.values(n)){for(const child of Array.isArray(value)?value:[value])if(child?.type){parents.set(child,n);parentTree(child);}}};
    parentTree(node);
    const scopes=[new Map()], variables=[];
    const quote=s=>JSON.stringify(s);
    const text=s=>'mu_js::text(&['+Array.from({length:s.length},(_,i)=>s.charCodeAt(i)+'u16').join(',')+'])';
    const resolveType=kind=>context.rustTypes?.[kind]??kind;
    const typeOf=id=>resolveType(metadata.types[id.name]??before(id)??'double');
    const bindingNames=n=>{
        if(n.type==='Identifier')return [n];
        if(n.type==='AssignmentPattern')return bindingNames(n.left);
        if(n.type==='ArrayPattern')return n.elements.filter(Boolean).flatMap(bindingNames);
        if(n.type==='ObjectPattern')return n.properties.flatMap(p=>{
            if(p.type!=='Property'||p.computed||p.kind!=='init')fail('RUST_UNSUPPORTED_PATTERN');
            return bindingNames(p.value);
        });
        fail('RUST_UNSUPPORTED_PATTERN',n.type);
    };
    const declare=(id,kind,type,scope=scopes.at(-1))=>{
        if(scope.has(id.name)){if(kind==='var'&&['var','parameter'].includes(scope.get(id.name).kind))return scope.get(id.name);fail('RUST_DUPLICATE_BINDING',id.name);}
        const value={name:localPrefix+serial++,type,kind,ready:kind==='var'||kind==='parameter'};scope.set(id.name,value);variables.push(value);return value;
    };
    const lookup=name=>{for(let i=scopes.length-1;i>=0;i--)if(scopes[i].has(name))return scopes[i].get(name);return null;};
    const checked=(value,type)=>'mu_js::convert('+value+', '+quote(resolveType(type))+')';
    const read=n=>{const v=lookup(n.name);if(!v)return null;if(!v.ready)fail('IR_UNINITIALIZED_BINDING',n.name);return v;};
    const memberName=n=>n.computed?n.property.value:n.property.name;
    const owner=n=>(n.object.type==='ThisExpression' && context.staticMembers?.includes(memberName(n)) && !context.rustStaticInitialization)?'mu_'+context.className+'_statics()':expr(n.object);
    const key=n=>n.computed?expr(n.property):text(n.property.name);
    const type=n=>{
        if(n.type==='ThisExpression')return context.className??'';
        if(n.type==='ChainExpression')return type(n.expression);
        if(n.type==='ArrayExpression')return before(n)??(n.elements.length&&n.elements.every(e=>e?.type==='Literal'&&typeof e.value==='number')?'double[]':'');
        if(n.type==='NewExpression')return before(n)??n.callee.name??'';
        if(n.type==='ConditionalExpression')return type(n.consequent)||type(n.alternate);
        if(n.type==='LogicalExpression')return type(n.left)||type(n.right);
        if(n.type==='CallExpression'&&n.callee.type==='MemberExpression'&&memberName(n.callee)==='filter')return type(n.callee.object);
        if(n.type==='Identifier')return lookup(n.name)?.type??metadata.types[n.name]??'';
        if(n.type==='MemberExpression'){
            const direct=metadata.types[memberName(n)];if(direct)return direct;
            if(n.computed){const parent=type(n.object);if(parent.endsWith('[,]'))return parent.slice(0,-3)+'[]';if(parent.endsWith('[]'))return parent.slice(0,-2);const generic=/^(List|Dictionary|Queue|Stack)<(.*)>$/.exec(parent);if(generic)return SplitTypes(generic[2]).at(-1);}
        }
        return '';
    };
    const params=parameters.map((p,i)=>declare(node.params[i].type==='AssignmentPattern'?node.params[i].left:node.params[i],'parameter',resolveType(p.type),scopes[0]));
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
            return {setup:'',old:v.name+'.clone()',put:x=>v.name+' = '+checked(x,v.type)};
        }
        if(n.type==='MemberExpression'){
            if((metadata.types[memberName(n)]??'').startsWith('const '))fail('IR_CONST_ASSIGNMENT',memberName(n));
            const owner='mu_receiver_'+serial++,index='mu_index_'+serial++;
            const receiver=(n.object.type==='ThisExpression' && context.staticMembers?.includes(memberName(n)) && !context.rustStaticInitialization)?'mu_'+context.className+'_statics()':expr(n.object);
            return {setup:'let '+owner+' = '+receiver+'; let '+index+' = '+key(n)+'; ',old:owner+'.get(&'+index+')',put:x=>owner+'.set('+index+'.clone(), '+checked(x,type(n)||'value')+')'};
        }
        fail('UNSUPPORTED_ASSIGNMENT_TARGET');
    };
    const args=n=>'vec!['+n.map(a=>expr(a)).join(', ')+']';
    const sequenceElement=n=>{
        const kind=resolveType(type(n));
        if(kind.endsWith('[]'))return kind.slice(0,-2);
        if(kind.startsWith('List<'))return kind.slice(5,-1);
        fail('RUST_SEQUENCE_REQUIRED',kind);
    };
    // Continuations keep the rest of a chain inside its short-circuit branch.
    const chain=(n,next=v=>v)=>{
        if(n.type==='MemberExpression')return chain(n.object,v=>{
            const receiver='mu_chain_'+serial++;
            const access=!n.computed&&memberName(n)==='length'?receiver+'.length()':receiver+'.property(&'+key(n)+')';
            return '{ let '+receiver+' = '+v+'; '+(n.optional?'if '+receiver+'.is_nullish() { mu_js::Value::Undefined } else { ':'')+next(access)+(n.optional?' }':'')+' }';
        });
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
        if(n?.type!=='ArrowFunctionExpression'||n.async||n.params.length>3||n.params.some(p=>p.type!=='Identifier'))fail('RUST_PREDICATE_REQUIRED');
        // These closures are synchronous and cannot escape. Borrowed captures
        // therefore see writes and do not introduce ownership cycles.
        const inspect=n=>{if(n.type==='VariableDeclaration'&&n.kind==='var')fail('RUST_PREDICATE_VAR');for(const v of Object.values(n))for(const c of Array.isArray(v)?v:[v])if(c?.type)inspect(c);};
        inspect(n.body);
        scopes.push(new Map());const bindings=n.params.map((p,i)=>declare(p,'parameter',[element,'double',collection][i]));
        const outerControls=controls.splice(0);predicateDepth++;
        const outerResult=callbackResult;callbackResult=output;
        const body=n.body.type==='BlockStatement'?block(n.body.body)+'\nmu_js::Value::Undefined':expr(n.body,output);
        callbackResult=outerResult;
        predicateDepth--;controls.push(...outerControls);scopes.pop();
        return '|mu_item, mu_index, mu_array| { '+bindings.map((v,i)=>'let mut '+v.name+' = '+checked(['mu_item','mu_index','mu_array'][i],v.type)+';').join(' ')+' '+body+' }';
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
        return '{ let '+input+': Vec<mu_js::Value> = vec!['+values.join(',')+']; (|| { '+bindings.map((v,i)=>'let mut '+v.name+' = '+checked(input+'.get('+i+').cloned().unwrap_or(mu_js::Value::Undefined)',v.type)+';').join(' ')+' '+body+' })() }';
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
        case 'ChainExpression':return chain(n.expression);
        case 'Literal':
            if(n.regex||typeof n.value==='bigint')fail('UNSUPPORTED_LITERAL');
            return n.value===null?'mu_js::Value::Null':typeof n.value==='string'?text(n.value):typeof n.value==='boolean'?'mu_js::Value::Bool('+n.value+')':'mu_js::number('+(Number.isFinite(n.value)?String(n.value)+'_f64':'f64::INFINITY')+')';
        case 'Identifier':{
            const local=read(n);if(local){if(local.localFunction)fail('RUST_LOCAL_FUNCTION_ESCAPE',n.name);return local.name+'.clone()';}
            if(n.name==='undefined')return 'mu_js::Value::Undefined';
            if(n.name==='NaN'||n.name==='Infinity')return 'mu_js::number(f64::'+(n.name==='NaN'?'NAN':'INFINITY')+')';
            if(n.name===context.className)return context.rustStaticInitialization?'mu_this.clone()':'mu_'+context.className+'_statics()';
            if(context.rustGlobals?.[n.name])return context.rustGlobals[n.name];
            if(context.staticTypes?.includes(n.name))return 'mu_'+n.name+'_statics()';
            if(metadata.types[n.name])return context.rustGlobals?.[n.name]??n.name+'.clone()';
            fail('RUST_UNBOUND_NAME',n.name);break;
        }
        case 'ThisExpression':return 'mu_this.clone()';
        case 'ArrayExpression':{
            const kind=resolveType(before(n)??(expected||type(n))).replace(/^new /,'');if(!kind || !/\[\]$|^(List|Queue|Stack)</.test(kind))fail('MISSING_ARRAY_TYPE');
            const elem=kind.endsWith('[]')?kind.slice(0,-2):kind.slice(kind.indexOf('<')+1,-1);
            return 'mu_js::sequence('+quote(kind)+', vec!['+n.elements.map(e=>{if(!e)fail('SPARSE_ARRAY');return expr(e,elem);}).join(', ')+'])';
        }
        case 'ObjectExpression':{
            const kind=resolveType(before(n)??expected);if(!kind.startsWith('Dictionary<'))fail('MISSING_OBJECT_TYPE');
            const parts=SplitTypes(kind.slice(11,-1));
            return 'mu_js::dictionary('+quote(kind)+', vec!['+n.properties.map(p=>{if(p.type!=='Property'||p.computed||p.method||p.kind!=='init')fail('UNSUPPORTED_PROPERTY');const k=p.key.name??String(p.key.value);if(parts[0]!=='string'&&!/^-?\d+$/.test(k))fail('INVALID_DICTIONARY_KEY');return '('+(parts[0]==='string'?text(k):'mu_js::number('+Number(k)+'_f64)')+', '+expr(p.value,parts[1])+')';}).join(',')+'])';
        }
        case 'MemberExpression':{
            const field=memberName(n);
            if(n.object.name==='Math'&&field==='PI')return 'mu_js::number(std::f64::consts::PI)';
            if(field==='length'&&!n.computed){if(n.object.type==='CallExpression'&&n.object.callee.object?.name==='Object'&&memberName(n.object.callee)==='keys')return expr(n.object.arguments[0])+'.length()';return expr(n.object)+'.length()';}
            return owner(n)+'.get(&'+key(n)+')';
        }
        case 'BinaryExpression':
            if(!['+','-','*','**','/','%','<','<=','>','>=','==','===','!=','!==','&','|','^','<<','>>','>>>'].includes(n.operator))fail('UNSUPPORTED_OPERATOR',n.operator);
            return '{ let mu_left = '+expr(n.left)+'; let mu_right = '+expr(n.right)+'; mu_js::binary('+quote(n.operator)+', mu_left, mu_right) }';
        case 'LogicalExpression':
            if(!['&&','||','??'].includes(n.operator))fail('UNSUPPORTED_OPERATOR',n.operator);
            return '{ let mu_left = '+expr(n.left)+'; if '+(n.operator==='??'?'mu_left.is_nullish()':(n.operator==='&&'?'':'!')+'mu_left.boolean()')+' { '+expr(n.right,expected)+' } else { mu_left } }';
        case 'ConditionalExpression':return 'if '+expr(n.test)+'.boolean() { '+expr(n.consequent,expected)+' } else { '+expr(n.alternate,expected)+' }';
        case 'UnaryExpression':
            if(n.operator==='delete'&&n.argument.type==='MemberExpression')return expr(n.argument.object)+'.remove(&'+key(n.argument)+')';
            if(!['!','~','+','-'].includes(n.operator))fail('UNSUPPORTED_OPERATOR',n.operator);
            return 'mu_js::unary('+quote(n.operator)+', '+expr(n.argument)+')';
        case 'AssignmentExpression':case 'UpdateExpression':{
            const left=n.left??n.argument;
            const loc=location(left),op=n.operator;
            if(!['=','+=','-=','*=','**=','/=','%=','&=','|=','^=','<<=','>>=','>>>=','++','--'].includes(op))fail('UNSUPPORTED_OPERATOR',op);
            const marker=n.right&&before(n.right);
            if(['Dictionaryclear','Listclear','Queueclear','Stackclear'].includes(marker))return '{ '+loc.setup+loc.old+'.clear(); mu_js::Value::Undefined }';
            const value=n.right?expr(n.right,type(left)):'mu_js::number(1.0)';
            const binary=op==='++'?'+':op==='--'?'-':op.slice(0,-1);
            return '{ '+loc.setup+(op==='='?'':'let mu_old = '+loc.old+'; ')+'let mu_new = '+(op==='='?value:'mu_js::binary('+quote(binary)+', mu_old.clone(), '+value+')')+'; '+loc.put('mu_new.clone()')+'; '+(n.type==='UpdateExpression'&&!n.prefix?'mu_old':'mu_new')+' }';
        }
        case 'CallExpression':{
            if(n.callee.type==='Identifier'){
                if(raw?.has(n.callee.name))fail('NATIVE_EXPRESSION');
                if(['eval','Function'].includes(n.callee.name))fail('UNSUPPORTED_CALL');
                const local=read(n.callee);
                if(local?.localFunction)return localCall(local,n);
                if(local)return expr(n.callee)+'.call('+args(n.arguments)+')';
                if(n.callee.name==='isFinite')return 'mu_js::Value::Bool('+expr(n.arguments[0])+'.number().is_finite())';
                return (context.rustFunctions?.[n.callee.name]??'mu_'+n.callee.name+'_value')+'(mu_js::Value::Undefined, '+args(n.arguments)+')';
            }
            if(n.callee.type==='MemberExpression'){
                const m=n.callee,field=memberName(m);
                if(m.object.name==='Object'&&field==='assign'){
                    if(!n.arguments.length)fail('UNSUPPORTED_CALL');
                    const kind=resolveType(type(n.arguments[0]));
                    const fields=context.rustClassFields?.[kind];
                    if(!kind.startsWith('Dictionary<')&&!fields)fail('RUST_ASSIGN_TYPE_REQUIRED');
                    const sources='vec!['+n.arguments.slice(1).map(a=>expr(a,fields?'Dictionary<string,value>':kind)).join(',')+']';
                    return fields?'mu_js::assign_fields('+expr(n.arguments[0])+', '+sources+', &['+Object.entries(fields).map(([k,t])=>'('+quote(k)+','+quote(t)+')').join(',')+'])':'mu_js::assign('+expr(n.arguments[0])+', '+sources+')';
                }
                if(m.object.name==='Math'){
                    if(!['sqrt','round','abs','floor','ceil','trunc','sin','cos','tan','pow','sign','min','max','clz32'].includes(field))fail('UNSUPPORTED_MATH',field);
                    if(!['min','max'].includes(field)&&n.arguments.length!==(field==='pow'?2:1))fail('UNSUPPORTED_MATH_ARITY',field);
                    return 'mu_js::math('+quote(field)+', '+args(n.arguments)+')';
                }
                const receiver=owner(m);
                if(field==='some'||field==='filter'||field==='map'){
                    if(n.arguments.length!==1)fail('RUST_PREDICATE_REQUIRED');
                    const element=sequenceElement(m.object),output=resolveType(before(n)??expected);
                    if(field==='map'&&!/\[\]$|^List<.*>$/.test(output))fail('RUST_MAP_RESULT_TYPE');
                    const mapped=field==='map'?(output.endsWith('[]')?output.slice(0,-2):output.slice(5,-1)):'value';
                    const callback=predicate(n.arguments[0],element,resolveType(type(m.object)),mapped);
                    if(field==='map')return '{ let mu_sequence = '+receiver+'; mu_sequence.map('+quote(output)+', '+callback+') }';
                    return '{ let mu_sequence = '+receiver+'; mu_sequence.select('+(field==='some')+', '+callback+') }';
                }
                if(field==='hasOwnProperty')return 'mu_js::Value::Bool('+receiver+'.contains(&'+expr(n.arguments[0])+'))';
                if(field==='push'){
                    const kind=resolveType(type(m.object)),element=kind.endsWith('[]')?kind.slice(0,-2):SplitTypes(kind.slice(kind.indexOf('<')+1,-1)).at(-1);
                    const target='mu_push_target_'+serial++,items='mu_push_items_'+serial++;
                    const values=n.arguments.map(a=>{
                        if(a.type==='SpreadElement'){sequenceElement(a.argument);return items+'.extend('+expr(a.argument)+'.spread());';}
                        return items+'.push('+expr(a,element)+');';
                    }).join(' ');
                    return '{ let '+target+' = '+receiver+'; let mut '+items+': Vec<mu_js::Value> = vec![]; '+values+' '+target+'.push_all('+items+') }';
                }
                if(field==='includes'){
                    sequenceElement(m.object);if(n.arguments.length<1||n.arguments.length>2)fail('UNSUPPORTED_CALL');
                    return receiver+'.includes(&'+expr(n.arguments[0])+', '+(n.arguments[1]?expr(n.arguments[1]):'mu_js::number(0.0)')+')';
                }
                if(field==='pop'||field==='shift')return receiver+'.pop('+(field==='shift')+')';
                if(field==='indexOf')return receiver+'.index_of(&'+expr(n.arguments[0])+')';
                if(field==='removeAt')return '{ '+receiver+'.remove_at(&'+expr(n.arguments[0])+'); mu_js::Value::Undefined }';
                if(/\[\]$|^(List|Queue|Stack)</.test(resolveType(type(m.object))))fail('RUST_UNSUPPORTED_SEQUENCE_METHOD',field);
                return receiver+'.get(&'+key(m)+').call('+args(n.arguments)+')';
            }
            fail('UNSUPPORTED_CALL');break;
        }
        case 'NewExpression':
            if(n.callee.name==='Array'){
                const kind=resolveType(before(n)??expected);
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
        return '{\n'+names.map(([name,v])=>'let '+(v.kind==='const'?'':'mut ')+'r#'+name+' = '+v.name+'.clone();').join('\n')+'\n'+text+'\n'+names.filter(([,v])=>v.kind!=='const').map(([name,v])=>v.name+' = '+checked('r#'+name,v.type)+';').join('\n')+'\n}';
    };
    const predeclare=nodes=>{
        const locals=[];
        for(const n of nodes)if(n.type==='VariableDeclaration'&&n.kind!=='var')for(const d of n.declarations)for(const id of bindingNames(d.id))locals.push(declare(id,n.kind,typeOf(id)));
        return locals.map(v=>'let mut '+v.name+' = mu_js::Value::Undefined;').join('\n');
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
            v.ready=true;return v.name+' = '+checked(value,v.type)+';';
        }
        const item='mu_pattern_'+serial++;
        if(n.type==='AssignmentPattern')return 'let '+item+' = '+value+'; '+bindPattern(n.left,'if matches!('+item+',mu_js::Value::Undefined) { '+expr(n.right,lookup(n.left.name)?.type??'')+' } else { '+item+' }');
        if(n.type==='ArrayPattern')return 'let '+item+' = '+value+'; '+item+'.require_sequence(); '+n.elements.map((e,i)=>e?bindPattern(e,item+'.pattern_index('+i+')'):'').join(' ');
        if(n.type==='ObjectPattern')return 'let '+item+' = '+value+'; '+item+'.require_data_object(); '+n.properties.map(p=>bindPattern(p.value,item+'.property(&'+text(String(p.key.name??p.key.value))+')')).join(' ');
        fail('RUST_UNSUPPORTED_PATTERN');
    };
    const statement=n=>{
        switch(n.type){
        case 'BlockStatement':return block(n.body);
        case 'EmptyStatement':return ';';
        case 'VariableDeclaration':return n.declarations.map(d=>{
            if(d.id.type!=='Identifier'){
                const kind=type(d.init)||(d.id.type==='ArrayPattern'?'double[]':'Dictionary<string,value>');
                return bindPattern(d.id,expr(d.init,kind));
            }
            const v=lookup(d.id.name);if(!v)fail('RUST_UNBOUND_NAME',d.id.name);
            if(d.init?.type==='ArrowFunctionExpression'){
                if(n.kind!=='const'||d.init.async||d.init.params.some(p=>p.type!=='Identifier'))fail('RUST_LOCAL_FUNCTION_SIGNATURE');
                const inspect=n=>{if(n.type==='VariableDeclaration'&&n.kind==='var')fail('RUST_PREDICATE_VAR');for(const v of Object.values(n))for(const child of Array.isArray(v)?v:[v])if(child?.type)inspect(child);};inspect(d.init.body);
                v.localFunction={node:d.init,scopes:scopes.map(s=>new Map(s)),active:false};v.ready=true;return '';
            }
            const value=d.init?expr(d.init,v.type):'mu_js::Value::Undefined';v.ready=true;return d.init?v.name+' = '+checked(value,v.type)+';':'';
        }).join('\n');
        case 'ExpressionStatement':
            if(n.expression.type==='CallExpression'&&raw?.has(n.expression.callee.name))return native(raw.get(n.expression.callee.name));
            return 'let _ = '+expr(n.expression)+';';
        case 'ReturnStatement':return 'return '+(n.argument?checked(expr(n.argument,predicateDepth?callbackResult:result),predicateDepth?callbackResult:result):'mu_js::Value::Undefined')+';';
        case 'IfStatement':return 'if '+expr(n.test)+'.boolean() { '+statement(n.consequent)+' }'+(n.alternate?' else { '+statement(n.alternate)+' }':'');
        case 'ForStatement':case 'WhileStatement':case 'DoWhileStatement':{
            const id=label++;scopes.push(new Map());let pre='';
            if(n.init?.type==='VariableDeclaration'&&n.init.kind!=='var')for(const d of n.init.declarations)for(const id of bindingNames(d.id)){const v=declare(id,n.init.kind,typeOf(id));pre+='let mut '+v.name+' = mu_js::Value::Undefined;\n';}
            if(n.init)pre+=n.init.type==='VariableDeclaration'?statement(n.init):'let _ = '+expr(n.init)+';';
            controls.push({id,loop:true});const body=statement(n.body);controls.pop();
            const condition=n.test?expr(n.test)+'.boolean()':'true',update=n.update?'let _ = '+expr(n.update)+';':'';scopes.pop();
            return '{ '+pre+"\n'mu_loop_"+id+': loop { '+(n.type==='DoWhileStatement'?'':'if !('+condition+') { break; }')+"\n'mu_body_"+id+': { '+body+' }\n'+update+(n.type==='DoWhileStatement'?'if !('+condition+') { break; }':'')+' }}';
        }
        case 'ForOfStatement':{
            if(n.await)fail('UNSUPPORTED_FOR_OF');
            const element=sequenceElement(n.right),id=label++,array='mu_sequence_'+serial++,index='mu_position_'+serial++,item='mu_item_'+serial++;
            scopes.push(new Map());let binding,receiver;
            if(n.left.type==='VariableDeclaration'){
                if(n.left.declarations.length!==1||n.left.declarations[0].id.type!=='Identifier')fail('UNSUPPORTED_FOR_OF');
                const d=n.left.declarations[0],kind=n.left.kind;
                const declared=resolveType(metadata.types[d.id.name]??before(d.id)??element);
                const v=kind==='var'?lookup(d.id.name):declare(d.id,kind,declared);
                receiver=expr(n.right);
                v.type=declared;v.ready=true;
                binding=(kind==='var'?'':'let mut ')+v.name+' = '+checked(item,declared)+';';
            }else{
                receiver=expr(n.right);
                const loc=location(n.left);binding=loc.setup+loc.put(item)+';';
            }
            controls.push({id,loop:true});const body=statement(n.body);controls.pop();scopes.pop();
            return '{ let '+array+' = '+receiver+'; let mut '+index+'=0usize; '+"'mu_loop_"+id+': loop { if '+index+'>=mu_js::index(&'+array+'.length()) {break;} let '+item+' = '+array+'.get(&mu_js::number('+index+' as f64)); '+binding+' '+index+"+=1; 'mu_body_"+id+': { '+body+' } }}';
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
        case 'ThrowStatement':return '{ let _ = '+(n.argument.type==='NewExpression'&&['Error','Exception'].includes(n.argument.callee.name)?args(n.argument.arguments):expr(n.argument))+'; panic!("Translated JavaScript throw"); }';
        default:fail('UNSUPPORTED_STATEMENT',n.type);
        }
    };
    const body=block(node.body.body);
    const initial=params.map((v,i)=>'let mut '+v.name+' = '+checked('mu_args.get('+i+').filter(|v| !matches!(v,mu_js::Value::Undefined)).cloned().unwrap_or_else(|| '+(parameters[i].value?expr(parameters[i].value,v.type):'mu_js::Value::Undefined')+')',v.type)+';').join('\n');
    const vars=variables.filter(v=>v.kind==='var').map(v=>'let mut '+v.name+' = mu_js::Value::Undefined;').join('\n');
    const inner=context.rustValueName??'mu_'+name+'_value';
    const lint='#[allow(non_snake_case, unused_variables, unused_mut, unused_assignments, unused_labels, unreachable_code, unused_parens)]';
    let out=lint+'\npub fn '+inner+'(mu_this: mu_js::Value, mu_args: Vec<mu_js::Value>) -> mu_js::Value {\n'+initial+'\n'+vars+'\n'+body+'\n'+(result==='void'?'mu_js::Value::Undefined':'panic!("Missing return")')+'\n}';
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
