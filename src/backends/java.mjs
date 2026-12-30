import {BindingNames, ValidateLocalArrow} from './core-contract.mjs';
import {SplitTypes} from './rust-compat.mjs';

export const JavaType=type=>({void:'void',double:'double',float:'float',int:'int',uint:'long',long:'long',ulong:'java.math.BigInteger',bool:'boolean'}[type]??'MuJs.Value');
export const JavaFrom=(value,type)=>type==='bool'?'MuJs.bool('+value+')':type==='ulong'?'MuJs.number('+value+'.doubleValue())':['double','float','int','uint','long'].includes(type)?'MuJs.number('+value+')':value;
export const JavaTo=(value,type)=>type==='void'?'MuJs.discard('+value+');':type==='bool'?'return '+value+'.truth();':type==='ulong'?'return MuJs.unsignedLong('+value+');':['double','float','int','uint','long'].includes(type)?'return '+(type==='double'?'':'('+JavaType(type)+')')+'MuJs.convert('+value+','+JSON.stringify(type)+').number();':'return '+value+';';
export const JavaText=s=>'MuJs.text(new char[]{'+Array.from({length:s.length},(_,i)=>'(char)'+s.charCodeAt(i)).join(',')+'})';

/** Bound annotated AST -> Java. Mutable cells permit synchronous predicate captures. */
export function EmitJava(node,{name,source,before,metadata,parameters,result,fail,context,raw}) {
    let serial=0,label=0,predicateDepth=0,callbackResult='value';
    const fresh=stem=>'mu_'+stem+'_'+serial++;
    const quote=JSON.stringify,scopes=[new Map()],variables=[],controls=[];
    const resolve=type=>type.startsWith('const ')?'const '+(context.javaTypes?.[type.slice(6)]??type.slice(6)):(context.javaTypes?.[type]??type);
    const checked=(value,type)=>'MuJs.convert('+value+','+quote(resolve(type))+')';
    const cell=v=>'final MuJs.Cell '+v.name+' = new MuJs.Cell(MuJs.UNDEFINED);';
    const typeOf=id=>resolve(metadata.types[id.name]??before(id)??'double');
    const bindingNames=n=>BindingNames(n,()=>fail('JAVA_UNSUPPORTED_PATTERN',n.type));
    const declare=(id,kind,type,scope=scopes.at(-1))=>{
        if(scope.has(id.name)){if(kind==='var'&&['var','parameter'].includes(scope.get(id.name).kind))return scope.get(id.name);fail('JAVA_DUPLICATE_BINDING',id.name);}
        const v={name:fresh('local'),type,kind,ready:kind==='var'||kind==='parameter'};scope.set(id.name,v);variables.push(v);return v;
    };
    const lookup=name=>{for(let i=scopes.length-1;i>=0;i--)if(scopes[i].has(name))return scopes[i].get(name);return null;};
    const read=n=>{const v=lookup(n.name);if(v&&!v.ready)fail('IR_UNINITIALIZED_BINDING',n.name);return v;};
    const member=n=>n.computed?n.property.value:n.property.name;
    const type=n=>{
        if(n.type==='ThisExpression')return context.className??'';
        if(n.type==='ChainExpression')return type(n.expression);
        if(n.type==='ArrayExpression')return before(n)??(n.elements.length&&n.elements.every(e=>e?.type==='Literal'&&typeof e.value==='number')?'double[]':'');
        if(n.type==='ConditionalExpression')return type(n.consequent)||type(n.alternate);
        if(n.type==='LogicalExpression')return type(n.left)||type(n.right);
        if(n.type==='NewExpression')return before(n)??n.callee.name??'';
        if(n.type==='CallExpression'&&n.callee.type==='MemberExpression'&&member(n.callee)==='filter')return type(n.callee.object);
        if(n.type==='Identifier')return lookup(n.name)?.type??metadata.types[n.name]??'';
        if(n.type==='MemberExpression'){
            if(metadata.types[member(n)])return metadata.types[member(n)];
            if(n.computed){const parent=type(n.object);if(parent.endsWith('[,]'))return parent.slice(0,-3)+'[]';if(parent.endsWith('[]'))return parent.slice(0,-2);const generic=/^(List|Dictionary|Queue|Stack)<(.*)>$/.exec(parent);if(generic)return SplitTypes(generic[2]).at(-1);}
        }return '';
    };
    const params=parameters.map((p,i)=>declare(node.params[i].type==='AssignmentPattern'?node.params[i].left:node.params[i],'parameter',resolve(p.type)));
    const collect=n=>{
        if(!n||typeof n!=='object'||['FunctionExpression','ArrowFunctionExpression','FunctionDeclaration'].includes(n.type))return;
        if(n.type==='VariableDeclaration'&&n.kind==='var')for(const d of n.declarations)for(const id of bindingNames(d.id))declare(id,'var',typeOf(id),scopes[0]);
        for(const v of Object.values(n))for(const child of Array.isArray(v)?v:[v])if(child?.type)collect(child);
    };collect(node.body);
    const owner=n=>n.object.type==='ThisExpression'&&context.staticMembers?.includes(member(n))&&!context.javaStaticInitialization?'mu_'+context.className+'_statics()':expr(n.object);
    const key=n=>n.computed?expr(n.property):JavaText(n.property.name);
    const list=nodes=>'new MuJs.Value[]{'+nodes.map(n=>expr(n)).join(',')+'}';
    const evaluate=(setup,value)=>'MuJs.eval(() -> { '+setup+' return '+value+'; })';
    const sequenceElement=n=>{const kind=resolve(type(n));if(kind.endsWith('[]'))return kind.slice(0,-2);if(kind.startsWith('List<'))return kind.slice(5,-1);fail('JAVA_SEQUENCE_REQUIRED',kind);};
    const location=n=>{
        if(n.type==='Identifier'){const v=read(n);if(!v)fail('JAVA_UNBOUND_NAME',n.name);if(v.kind==='const')fail('IR_CONST_ASSIGNMENT',n.name);return {setup:'',old:v.name+'.value',put:x=>v.name+'.value = '+checked(x,v.type)};}
        if(n.type==='MemberExpression'){
            if((metadata.types[member(n)]??'').startsWith('const '))fail('IR_CONST_ASSIGNMENT',member(n));
            const receiver=fresh('receiver'),index=fresh('index');
            return {setup:'final MuJs.Value '+receiver+' = '+owner(n)+'; final MuJs.Value '+index+' = '+key(n)+'; ',old:receiver+'.get('+index+')',put:x=>receiver+'.set('+index+','+checked(x,type(n)||'value')+')'};
        }fail('UNSUPPORTED_ASSIGNMENT_TARGET');
    };
    const chain=(n,next=v=>v)=>{
        if(n.type==='MemberExpression')return chain(n.object,v=>{
            const receiver=fresh('chain'),access=!n.computed&&member(n)==='length'?receiver+'.length()':receiver+'.property('+key(n)+')';
            return evaluate('final MuJs.Value '+receiver+' = '+v+';',n.optional?receiver+'.nullish() ? MuJs.UNDEFINED : '+next(access):next(access));
        });
        if(n.type==='CallExpression')return chain(n.callee,v=>{
            if(n.callee.type==='MemberExpression'&&['some','filter','map','includes','push','pop','shift','indexOf','removeAt'].includes(member(n.callee))&&/\[\]$|^List</.test(type(n.callee.object)))fail('JAVA_OPTIONAL_INTRINSIC');
            if(n.callee.type==='MemberExpression'&&!n.callee.computed&&/\[\]$|^(List|Queue|Stack)</.test(type(n.callee.object)))fail('JAVA_UNSUPPORTED_SEQUENCE_METHOD',member(n.callee));
            const callable=fresh('chain');return evaluate('final MuJs.Value '+callable+' = '+v+';',n.optional?callable+'.nullish() ? MuJs.UNDEFINED : '+next(callable+'.call('+list(n.arguments)+')'):next(callable+'.call('+list(n.arguments)+')'));
        });return next(expr(n));
    };
    const predicate=(n,element,collection,output='value')=>{
        if(n?.type!=='ArrowFunctionExpression'||n.async||n.params.length>3||n.params.some(p=>p.type!=='Identifier'))fail('JAVA_PREDICATE_REQUIRED');
        const inspect=n=>{if(n.type==='VariableDeclaration'&&n.kind==='var')fail('JAVA_PREDICATE_VAR');for(const v of Object.values(n))for(const child of Array.isArray(v)?v:[v])if(child?.type)inspect(child);};inspect(n.body);
        scopes.push(new Map());const bindings=n.params.map((p,i)=>declare(p,'parameter',[element,'double',collection][i]));
        const values=[fresh('item'),fresh('index'),fresh('array')],outside=controls.splice(0),outsideResult=callbackResult;predicateDepth++;callbackResult=output;
        const body=n.body.type==='BlockStatement'?block(n.body.body)+'\nreturn MuJs.UNDEFINED;':'return '+expr(n.body,output)+';';
        predicateDepth--;callbackResult=outsideResult;controls.push(...outside);scopes.pop();
        return '('+values.join(',')+') -> { '+bindings.map((v,i)=>'final MuJs.Cell '+v.name+' = new MuJs.Cell('+checked(values[i],v.type)+');').join(' ')+' '+body+' }';
    };
    const localCall=(binding,n)=>{
        const fn=binding.localFunction;
        if(fn.active)fail('JAVA_RECURSIVE_LOCAL_FUNCTION');
        if(n.arguments.some(a=>a.type==='SpreadElement'))fail('JAVA_LOCAL_FUNCTION_ARGUMENTS');
        const values=n.arguments.map((a,i)=>expr(a,metadata.types[fn.node.params[i]?.name]??(fn.node.params[i]&&before(fn.node.params[i]))??''));
        const kinds=fn.node.params.map((p,i)=>resolve((metadata.types[p.name]??before(p)??(n.arguments[i]&&type(n.arguments[i])))||'value'));
        const input=fresh('callArgs');
        const outerScopes=scopes.splice(0,scopes.length,...fn.scopes.map(s=>new Map(s))),outerControls=controls.splice(0),outerResult=callbackResult;
        scopes.push(new Map());fn.active=true;predicateDepth++;callbackResult='value';
        const bindings=fn.node.params.map((p,i)=>declare(p,'parameter',kinds[i]));
        const body=fn.node.body.type==='BlockStatement'?block(fn.node.body.body)+'\nreturn MuJs.UNDEFINED;':'return '+expr(fn.node.body)+';';
        predicateDepth--;callbackResult=outerResult;fn.active=false;scopes.splice(0,scopes.length,...outerScopes);controls.push(...outerControls);
        return 'MuJs.eval(() -> { final MuJs.Value[] '+input+' = new MuJs.Value[]{'+values.join(',')+'}; return MuJs.eval(() -> { '+bindings.map((v,i)=>'final MuJs.Cell '+v.name+' = new MuJs.Cell('+checked(input+'.length > '+i+' ? '+input+'['+i+'] : MuJs.UNDEFINED',v.type)+');').join(' ')+' '+body+' }); })';
    };
    const parents=new WeakMap();
    const tree=n=>{for(const v of Object.values(n))for(const child of Array.isArray(v)?v:[v])if(child?.type){parents.set(child,n);tree(child);}};tree(node);
    const expr=(n,expected='')=>{
        const value=expression(n,resolve(expected)),marker=n&&before(n),p=n&&parents.get(n);
        const access=(p?.type==='MemberExpression'&&p.object===n)||(p?.type==='CallExpression'&&p.callee===n);
        return marker?.startsWith('(')&&!access?'MuJs.cast('+value+','+quote(marker.slice(1,-1))+')':value;
    };
    const expression=(n,expected='')=>{
        if(!n)return 'MuJs.UNDEFINED';
        switch(n.type){
        case 'ChainExpression':return chain(n.expression);
        case 'Literal':
            if(n.regex||typeof n.value==='bigint')fail('UNSUPPORTED_LITERAL');
            return n.value===null?'MuJs.NULL':typeof n.value==='string'?JavaText(n.value):typeof n.value==='boolean'?'MuJs.bool('+n.value+')':'MuJs.number('+(Number.isFinite(n.value)?String(n.value)+'d':'Double.POSITIVE_INFINITY')+')';
        case 'Identifier':{
            const v=read(n);if(v){if(v.localFunction)fail('JAVA_LOCAL_FUNCTION_ESCAPE',n.name);return v.name+'.value';}
            if(n.name==='undefined')return 'MuJs.UNDEFINED';
            if(n.name==='NaN'||n.name==='Infinity')return 'MuJs.number(Double.'+(n.name==='NaN'?'NaN':'POSITIVE_INFINITY')+')';
            if(n.name===context.className)return context.javaStaticInitialization?'muThis':'mu_'+context.className+'_statics()';
            if(context.javaGlobals?.[n.name])return context.javaGlobals[n.name];
            if(context.staticTypes?.includes(n.name))return 'mu_'+n.name+'_statics()';
            if(metadata.types[n.name])return n.name;fail('JAVA_UNBOUND_NAME',n.name);break;
        }
        case 'ThisExpression':return 'muThis';
        case 'ArrayExpression':{
            const kind=resolve(before(n)??(expected||type(n))).replace(/^new /,'');if(!kind||!/\[\]$|^(List|Queue|Stack)</.test(kind))fail('MISSING_ARRAY_TYPE');
            const element=kind.endsWith('[]')?kind.slice(0,-2):kind.slice(kind.indexOf('<')+1,-1);
            return 'MuJs.sequence('+quote(kind)+',new MuJs.Value[]{'+n.elements.map(e=>{if(!e)fail('SPARSE_ARRAY');return expr(e,element);}).join(',')+'})';
        }
        case 'ObjectExpression':{
            const kind=resolve(before(n)??expected);if(!kind.startsWith('Dictionary<'))fail('MISSING_OBJECT_TYPE');const parts=SplitTypes(kind.slice(11,-1));
            return 'MuJs.dictionary('+quote(kind)+',new MuJs.Value[]{'+n.properties.map(p=>{if(p.type!=='Property'||p.computed||p.method||p.kind!=='init')fail('UNSUPPORTED_PROPERTY');const k=p.key.name??String(p.key.value);if(parts[0]!=='string'&&!/^-?\d+$/.test(k))fail('INVALID_DICTIONARY_KEY');return (parts[0]==='string'?JavaText(k):'MuJs.number('+Number(k)+'d)')+','+expr(p.value,parts[1]);}).join(',')+'})';
        }
        case 'MemberExpression':{
            const field=member(n);if(n.object.name==='Math'&&field==='PI')return 'MuJs.number(Math.PI)';
            if(field==='length'&&!n.computed){if(n.object.type==='CallExpression'&&n.object.callee.object?.name==='Object'&&member(n.object.callee)==='keys')return expr(n.object.arguments[0])+'.length()';return expr(n.object)+'.length()';}
            return owner(n)+'.get('+key(n)+')';
        }
        case 'BinaryExpression':
            if(!['+','-','*','**','/','%','<','<=','>','>=','==','===','!=','!==','&','|','^','<<','>>','>>>'].includes(n.operator))fail('UNSUPPORTED_OPERATOR',n.operator);
            return 'MuJs.binary('+quote(n.operator)+','+expr(n.left)+','+expr(n.right)+')';
        case 'LogicalExpression':{
            if(!['&&','||','??'].includes(n.operator))fail('UNSUPPORTED_OPERATOR',n.operator);const left=fresh('left');
            return evaluate('final MuJs.Value '+left+' = '+expr(n.left)+';', (n.operator==='??'?left+'.nullish()':(n.operator==='&&'?'':'!')+left+'.truth()')+' ? '+expr(n.right,expected)+' : '+left);
        }
        case 'ConditionalExpression':return '('+expr(n.test)+'.truth() ? '+expr(n.consequent,expected)+' : '+expr(n.alternate,expected)+')';
        case 'UnaryExpression':
            if(n.operator==='delete'&&n.argument.type==='MemberExpression')return expr(n.argument.object)+'.remove('+key(n.argument)+')';
            if(!['!','~','+','-'].includes(n.operator))fail('UNSUPPORTED_OPERATOR',n.operator);return 'MuJs.unary('+quote(n.operator)+','+expr(n.argument)+')';
        case 'AssignmentExpression':case 'UpdateExpression':{
            const left=n.left??n.argument,loc=location(left),op=n.operator;
            if(!['=','+=','-=','*=','**=','/=','%=','&=','|=','^=','<<=','>>=','>>>=','++','--'].includes(op))fail('UNSUPPORTED_OPERATOR',op);
            if(['Dictionaryclear','Listclear','Queueclear','Stackclear'].includes(n.right&&before(n.right)))return evaluate(loc.setup,loc.old+'.clear()');
            const old=fresh('old'),next=fresh('new'),value=n.right?expr(n.right,type(left)):'MuJs.number(1)',binary=op==='++'?'+':op==='--'?'-':op.slice(0,-1);
            return evaluate(loc.setup+(op==='='?'':'final MuJs.Value '+old+' = '+loc.old+';')+'final MuJs.Value '+next+' = '+(op==='='?value:'MuJs.binary('+quote(binary)+','+old+','+value+')')+';'+loc.put(next)+';',n.type==='UpdateExpression'&&!n.prefix?old:next);
        }
        case 'CallExpression':{
            if(n.callee.type==='Identifier'){
                if(raw?.has(n.callee.name))fail('NATIVE_EXPRESSION');if(['eval','Function'].includes(n.callee.name))fail('UNSUPPORTED_CALL');
                const local=read(n.callee);if(local?.localFunction)return localCall(local,n);
                if(local)return expr(n.callee)+'.call('+list(n.arguments)+')';
                if(n.callee.name==='isFinite')return 'MuJs.bool(Double.isFinite('+expr(n.arguments[0])+'.number()))';
                return (context.javaFunctions?.[n.callee.name]??'mu_'+n.callee.name+'_value')+'(MuJs.UNDEFINED,'+list(n.arguments)+')';
            }
            if(n.callee.type==='MemberExpression'){
                const m=n.callee,field=member(m);
                if(m.object.name==='Object'&&field==='assign'){
                    if(!n.arguments.length)fail('UNSUPPORTED_CALL');const kind=resolve(type(n.arguments[0])),fields=context.javaClassFields?.[kind];
                    if(!kind.startsWith('Dictionary<')&&!fields)fail('JAVA_ASSIGN_TYPE_REQUIRED');
                    const sources='new MuJs.Value[]{'+n.arguments.slice(1).map(a=>expr(a,fields?'Dictionary<string,value>':kind)).join(',')+'}';
                    return fields?'MuJs.assignFields('+expr(n.arguments[0])+',new String[][]{'+Object.entries(fields).map(([k,t])=>'{'+quote(k)+','+quote(t)+'}').join(',')+'},'+sources+')':'MuJs.assign('+expr(n.arguments[0])+','+sources+')';
                }
                if(m.object.name==='Math'){
                    if(!['sqrt','round','abs','floor','ceil','trunc','sin','cos','tan','pow','sign','min','max','clz32'].includes(field))fail('UNSUPPORTED_MATH',field);
                    if(!['min','max'].includes(field)&&n.arguments.length!==(field==='pow'?2:1))fail('UNSUPPORTED_MATH_ARITY',field);
                    return 'MuJs.math('+quote(field)+','+list(n.arguments)+')';
                }
                const receiver=owner(m);
                if(field==='some'||field==='filter'||field==='map'){
                    if(n.arguments.length!==1)fail('JAVA_PREDICATE_REQUIRED');const element=sequenceElement(m.object),output=resolve(before(n)??expected);
                    if(field==='map'&&!/\[\]$|^List<.*>$/.test(output))fail('JAVA_MAP_RESULT_TYPE');
                    const mapped=field==='map'?(output.endsWith('[]')?output.slice(0,-2):output.slice(5,-1)):'value';
                    const callback=predicate(n.arguments[0],element,resolve(type(m.object)),mapped);
                    if(field==='map')return receiver+'.map('+quote(output)+','+callback+')';
                    return receiver+'.select('+(field==='some')+','+callback+')';
                }
                if(field==='hasOwnProperty')return 'MuJs.bool('+receiver+'.contains('+expr(n.arguments[0])+'))';
                if(field==='push'){
                    const kind=resolve(type(m.object)),element=kind.endsWith('[]')?kind.slice(0,-2):SplitTypes(kind.slice(kind.indexOf('<')+1,-1)).at(-1),target=fresh('pushTarget'),items=fresh('pushItems');
                    const values=n.arguments.map(a=>{
                        if(a.type==='SpreadElement'){sequenceElement(a.argument);return items+'.addAll('+expr(a.argument)+'.spread());';}
                        return items+'.add('+expr(a,element)+');';
                    }).join(' ');
                    return evaluate('final MuJs.Value '+target+' = '+receiver+'; final java.util.ArrayList<MuJs.Value> '+items+' = new java.util.ArrayList<>(); '+values,target+'.pushAll('+items+')');
                }
                if(field==='includes'){
                    sequenceElement(m.object);if(n.arguments.length<1||n.arguments.length>2)fail('UNSUPPORTED_CALL');
                    return receiver+'.includes('+expr(n.arguments[0])+','+(n.arguments[1]?expr(n.arguments[1]):'MuJs.number(0)')+')';
                }
                if(field==='pop'||field==='shift')return receiver+'.pop('+(field==='shift')+')';
                if(field==='indexOf')return receiver+'.indexOf('+expr(n.arguments[0])+')';
                if(field==='removeAt')return receiver+'.removeAt('+expr(n.arguments[0])+')';
                if(!m.computed&&/\[\]$|^(List|Queue|Stack)</.test(type(m.object)))fail('JAVA_UNSUPPORTED_SEQUENCE_METHOD',field);
                return receiver+'.get('+key(m)+').call('+list(n.arguments)+')';
            }fail('UNSUPPORTED_CALL');break;
        }
        case 'NewExpression':
            if(n.callee.type!=='Identifier')fail('UNSUPPORTED_CONSTRUCTOR');
            if(n.callee.name==='Array'){const kind=resolve(before(n)??expected);if(!kind.endsWith('[]')||n.arguments.length!==1)fail('MISSING_ARRAY_TYPE');return 'MuJs.allocate('+quote(kind)+','+expr(n.arguments[0])+')';}
            return (context.javaConstructors?.[n.callee.name]??'mu_'+n.callee.name+'_new_value')+'('+list(n.arguments)+')';
        default:fail('UNSUPPORTED_EXPRESSION',n.type);
        }
    };
    const statements=nodes=>nodes.map(statement).join('\n');
    const predeclare=nodes=>{
        const locals=[];for(const n of nodes)if(n.type==='VariableDeclaration'&&n.kind!=='var')for(const d of n.declarations)for(const id of bindingNames(d.id))locals.push(declare(id,n.kind,typeOf(id)));return locals.map(cell).join('\n');
    };
    const block=nodes=>{scopes.push(new Map());const declarations=predeclare(nodes),body=statements(nodes);scopes.pop();return '{\n'+declarations+'\n'+body+'\n}';};
    const native=text=>{
        const bindings=new Map();for(const scope of scopes)for(const [name,v] of scope)if(v.ready)bindings.set(name,v);
        const names=[...bindings].filter(([name])=>!JavaReserved.has(name));
        return '{\n'+names.map(([name,v])=>'MuJs.Value '+name+' = '+v.name+'.value;').join('\n')+'\nif(MuJs.always()) {\n'+text+'\n}\n'+names.filter(([,v])=>v.kind!=='const').map(([name,v])=>v.name+'.value = '+checked(name,v.type)+';').join('\n')+'\n}';
    };
    const bindPattern=(n,value)=>{
        if(n.type==='Identifier'){
            const v=lookup(n.name);if(!v)fail('JAVA_UNBOUND_NAME',n.name);
            v.ready=true;return v.name+'.value = '+checked(value,v.type)+';';
        }
        const item=fresh('pattern');
        if(n.type==='AssignmentPattern')return 'final MuJs.Value '+item+' = '+value+'; '+bindPattern(n.left,item+' == MuJs.UNDEFINED ? '+expr(n.right,lookup(n.left.name)?.type??'')+' : '+item);
        if(n.type==='ArrayPattern')return 'final MuJs.Value '+item+' = '+value+'; '+item+'.requireSequence(); '+n.elements.map((e,i)=>e?bindPattern(e,item+'.patternIndex('+i+')'):'').join(' ');
        if(n.type==='ObjectPattern')return 'final MuJs.Value '+item+' = '+value+'; '+item+'.requireDataObject(); '+n.properties.map(p=>bindPattern(p.value,item+'.property('+JavaText(String(p.key.name??p.key.value))+')')).join(' ');
        fail('JAVA_UNSUPPORTED_PATTERN');
    };
    const statement=n=>{
        switch(n.type){
        case 'BlockStatement':return block(n.body);
        case 'EmptyStatement':return ';';
        case 'VariableDeclaration':return n.declarations.map(d=>{
            if(d.id.type!=='Identifier')return bindPattern(d.id,expr(d.init,type(d.init)||(d.id.type==='ArrayPattern'?'double[]':'Dictionary<string,value>')));
            const v=lookup(d.id.name);if(!v)fail('JAVA_UNBOUND_NAME',d.id.name);
            if(d.init?.type==='ArrowFunctionExpression'){
                ValidateLocalArrow(n.kind,d.init,()=>fail('JAVA_LOCAL_FUNCTION_SIGNATURE'),()=>fail('JAVA_PREDICATE_VAR'));
                v.localFunction={node:d.init,scopes:scopes.map(s=>new Map(s)),active:false};v.ready=true;return '';
            }
            const value=d.init?expr(d.init,v.type):'MuJs.UNDEFINED';v.ready=true;return d.init?v.name+'.value = '+checked(value,v.type)+';':'';
        }).join('\n');
        case 'ExpressionStatement':return n.expression.type==='CallExpression'&&raw?.has(n.expression.callee.name)?native(raw.get(n.expression.callee.name)):'MuJs.discard('+expr(n.expression)+');';
        case 'ReturnStatement':return 'if (MuJs.always()) return '+(n.argument?checked(expr(n.argument,predicateDepth?callbackResult:result),predicateDepth?callbackResult:result):'MuJs.UNDEFINED')+';';
        case 'IfStatement':return 'if ('+expr(n.test)+'.truth()) { '+statement(n.consequent)+' }'+(n.alternate?' else { '+statement(n.alternate)+' }':'');
        case 'ForStatement':case 'WhileStatement':case 'DoWhileStatement':{
            const id=label++;scopes.push(new Map());let pre='';
            if(n.init?.type==='VariableDeclaration'&&n.init.kind!=='var')for(const d of n.init.declarations)for(const id of bindingNames(d.id))pre+=cell(declare(id,n.init.kind,typeOf(id)))+'\n';
            if(n.init)pre+=n.init.type==='VariableDeclaration'?statement(n.init):'MuJs.discard('+expr(n.init)+');';
            controls.push({id,loop:true});const body=statement(n.body);controls.pop();
            const condition=n.test?expr(n.test)+'.truth()':'MuJs.always()',update=n.update?'MuJs.discard('+expr(n.update)+');':'';scopes.pop();
            return '{ '+pre+'\nmu_loop_'+id+': while (MuJs.always()) { '+(n.type==='DoWhileStatement'?'':'if (!('+condition+')) break;')+'\nmu_body_'+id+': { '+body+' }\n'+update+(n.type==='DoWhileStatement'?'if (!('+condition+')) break;':'')+' }}';
        }
        case 'ForOfStatement':{
            if(n.await)fail('UNSUPPORTED_FOR_OF');const element=sequenceElement(n.right),id=label++,array=fresh('sequence'),index=fresh('position'),item=fresh('item');scopes.push(new Map());let receiver,binding;
            if(n.left.type==='VariableDeclaration'){
                if(n.left.declarations.length!==1||n.left.declarations[0].id.type!=='Identifier')fail('UNSUPPORTED_FOR_OF');const d=n.left.declarations[0],kind=n.left.kind,declared=resolve(metadata.types[d.id.name]??before(d.id)??element),v=kind==='var'?lookup(d.id.name):declare(d.id,kind,declared);
                receiver=expr(n.right);v.type=declared;v.ready=true;binding=(kind==='var'?'':cell(v))+v.name+'.value = '+checked(item,declared)+';';
            }else{receiver=expr(n.right);const loc=location(n.left);binding=loc.setup+loc.put(item)+';';}
            controls.push({id,loop:true});const body=statement(n.body);controls.pop();scopes.pop();
            return '{ final MuJs.Value '+array+' = '+receiver+'; int '+index+'=0; mu_loop_'+id+': while (MuJs.always()) {if('+index+'>=MuJs.index('+array+'.length()))break; final MuJs.Value '+item+' = '+array+'.get(MuJs.number('+index+')); '+binding+' '+index+'++; mu_body_'+id+': {'+body+'} }}';
        }
        case 'ForInStatement':{
            if(n.left.type!=='Identifier')fail('UNSUPPORTED_FOR_IN');const id=label++,loc=location(n.left),dict=fresh('dict'),key=fresh('key');
            controls.push({id,loop:true});const body=statement(n.body);controls.pop();
            return '{ final MuJs.Value '+dict+' = '+expr(n.right)+'; mu_loop_'+id+': for(final MuJs.Value '+key+' : '+dict+'.keys()) {if(!'+dict+'.contains('+key+'))continue; '+loc.setup+loc.put(key)+'; mu_body_'+id+': {'+body+'} }}';
        }
        case 'BreakStatement':case 'ContinueStatement':{
            if(n.label)fail('UNSUPPORTED_LABEL');const control=n.type==='BreakStatement'?controls.at(-1):controls.findLast(c=>c.loop);if(!control)fail('IR_LOOP_CONTROL');return 'if (MuJs.always()) break mu_'+(n.type==='BreakStatement'?'loop_':'body_')+control.id+';';
        }
        case 'SwitchStatement':{
            const discriminant=expr(n.discriminant);
            scopes.push(new Map());const declarations=predeclare(n.cases.flatMap(c=>c.consequent)),id=label++,value=fresh('switch'),start=fresh('start');controls.push({id,loop:false});let tests='',fallback=-1;
            for(let i=0;i<n.cases.length;i++){const c=n.cases[i];if(c.test)tests+='if('+start+'==-1 && '+value+'.same('+expr(c.test)+')) '+start+'='+i+';';else fallback=i;}
            const bodies=n.cases.map((c,i)=>'if('+start+'>=0 && '+start+'<='+i+') {'+statements(c.consequent)+'}').join('\n');controls.pop();scopes.pop();
            return '{ '+declarations+' final MuJs.Value '+value+' = '+discriminant+'; int '+start+'=-1;'+tests+(fallback<0?'':'if('+start+'==-1) '+start+'='+fallback+';')+' mu_loop_'+id+': while(MuJs.always()) {'+bodies+' break;} }';
        }
        case 'ThrowStatement':return 'if (MuJs.always()) throw MuJs.thrown('+(n.argument.type==='NewExpression'&&['Error','Exception'].includes(n.argument.callee.name)?list(n.argument.arguments):expr(n.argument))+');';
        default:fail('UNSUPPORTED_STATEMENT',n.type);
        }
    };
    const body=block(node.body.body);
    for(const v of params)v.ready=false;
    const initial=params.map((v,i)=>{const fallback=parameters[i].value?expr(parameters[i].value,v.type):'MuJs.UNDEFINED';v.ready=true;return cell(v)+v.name+'.value = '+checked('MuJs.argument(muArgs,'+i+',() -> '+fallback+')',v.type)+';';}).join('\n');
    const vars=variables.filter(v=>v.kind==='var').map(cell).join('\n'),inner=context.javaValueName??'mu_'+name+'_value';
    let out='public static MuJs.Value '+inner+'(final MuJs.Value muThis, final MuJs.Value... muArgs) {\n'+initial+'\n'+vars+'\n'+body+'\n'+(result==='void'?'return MuJs.UNDEFINED;':'throw MuJs.error("Missing return");')+'\n}';
    if(context.javaInternal)return out;
    const declarations=parameters.map((p,i)=>JavaType(resolve(p.type))+' muArg'+i),values=parameters.map((p,i)=>JavaFrom('muArg'+i,resolve(p.type)));
    if(context.javaReceiver)declarations.unshift('MuJs.Value muReceiver');
    out+='\npublic static '+JavaType(resolve(result))+' mu_'+(context.javaExportName??name)+'('+declarations.join(',')+') { '+JavaTo(inner+'('+(context.javaReceiver?'muReceiver':'MuJs.UNDEFINED')+',new MuJs.Value[]{'+values.join(',')+'})',resolve(result))+' }';return out;
}
const JavaReserved=new Set('abstract assert boolean break byte case catch char class const continue default do double else enum extends final finally float for goto if implements import instanceof int interface long native new package private protected public return short static strictfp super switch synchronized this throw throws transient try void volatile while true false null record sealed permits yield var'.split(' '));
