import {BindingNames, ValidateLocalArrow} from './core-contract.mjs';
import {SplitTypes} from './rust-compat.mjs';

// One bound AST emitter, two explicit printers; never translate generated source.
export function ReferenceDialect(cpp) {
    const root=cpp?'mu_core::':'MuJsCore.',V=root+'Value',A=cpp?'std::vector<'+V+'>':V+'[]';
    const call=(name,...args)=>root+name+'('+args.join(',')+')';
    const array=items=>(cpp?A:'new '+A)+'{'+items.join(',')+'}';
    const lambda=(params,body)=>(cpp?'[&]('+params.map(p=>V+' '+p).join(',')+') -> '+V:'('+params.join(',')+') =>')+' { '+body+' }';
    const evalBlock=(body,value)=>call('Eval',lambda([],body+' return '+value+';'));
    const text=s=>call('Text',(cpp?'std::u16string':'new string')+'('+(cpp?'': 'new char[]')+'{'+Array.from({length:s.length},(_,i)=>(cpp?'char16_t':'(char)')+(cpp?'('+s.charCodeAt(i)+')':s.charCodeAt(i))).join(',')+'})');
    const abi=type=>({void:'void',double:'double',float:'float',int:cpp?'std::int32_t':'int',uint:cpp?'std::uint32_t':'uint',long:cpp?'std::int64_t':'long',ulong:cpp?'std::uint64_t':'ulong',bool:'bool'}[type]??V);
    const from=(v,t)=>t==='bool'?call('Bool',v):['double','float','int','uint','long','ulong'].includes(t)?call('Number','(double)('+v+')'):v;
    const to=(v,t)=>t==='void'?call('Discard',v)+';':t==='bool'?'return '+call('Convert',v,JSON.stringify(t))+'.Truth();':['double','float','int','uint','long','ulong'].includes(t)?'return ('+abi(t)+')'+call('Convert',v,JSON.stringify(t))+'.Number();':'return '+call('Convert',v,JSON.stringify(t))+';';
    return {cpp,root,V,A,call,array,lambda,evalBlock,text,abi,from,to,static:cpp?'static ':'public static ',undef:root+'Undefined',nil:root+'Null'};
}

export function EmitReference(node,{name,source,before,metadata,parameters,result,fail,context,raw}) {
    const D=ReferenceDialect(context.target==='cpp'),{V,A,call,array,lambda,evalBlock,text,undef,nil}=D;
    
    if(Object.keys(metadata.casts??{}).length)fail('CORE_CAST_UNSUPPORTED');
    let serial=0,label=0,callbackResult=null;
    const fresh=()=>{let n;do{n='mu_ref_'+serial++;}while(source.includes(n));return n;};
    const scopes=[new Map()],variables=[],controls=[];
    const resolve=t=>context.referenceTypes?.[t]??t;
    const checked=(v,t)=>call('Convert',v,JSON.stringify(resolve(t)));
    const names=n=>BindingNames(n,()=>fail('CORE_UNSUPPORTED_PATTERN'));
    const typeOf=id=>resolve(metadata.types[id.name]??before(id)??'double');
    const declare=(id,kind,type,scope=scopes.at(-1))=>{
        if(scope.has(id.name)){if(kind==='var'&&['var','parameter'].includes(scope.get(id.name).kind))return scope.get(id.name);fail('CORE_DUPLICATE_BINDING',id.name);}
        const v={name:fresh(),kind,type,ready:['var','parameter'].includes(kind)};scope.set(id.name,v);variables.push(v);return v;
    };
    const lookup=n=>{for(let i=scopes.length-1;i>=0;i--)if(scopes[i].has(n))return scopes[i].get(n);return null;};
    const read=n=>{const v=lookup(n.name);if(v&&!v.ready)fail('IR_UNINITIALIZED_BINDING',n.name);return v;};
    const field=n=>n.computed?n.property.value:n.property.name;
    const type=n=>{
        if(!n)return '';if(n.type==='ThisExpression')return context.className??'';
        if(n.type==='Identifier')return lookup(n.name)?.type??metadata.types[n.name]??'';
        if(n.type==='ArrayExpression')return before(n)??(n.elements.length&&n.elements.every(e=>e?.type==='Literal'&&typeof e.value==='number')?'double[]':'');
        if(n.type==='NewExpression')return before(n)??n.callee.name??'';
        if(n.type==='ConditionalExpression')return type(n.consequent)||type(n.alternate);
        if(n.type==='LogicalExpression')return type(n.left)||type(n.right);
        if(n.type==='ChainExpression')return type(n.expression);
        if(n.type==='CallExpression'&&n.callee.type==='MemberExpression'&&field(n.callee)==='filter')return type(n.callee.object);
        if(n.type==='MemberExpression'){
            if(metadata.types[field(n)])return metadata.types[field(n)];
            if(n.computed){const t=resolve(type(n.object));if(t.endsWith('[]'))return t.slice(0,-2);if(/^(List|Queue|Stack|Dictionary)</.test(t))return SplitTypes(t.slice(t.indexOf('<')+1,-1)).at(-1);}
        }return '';
    };
    const element=n=>{const t=resolve(type(n));if(t.endsWith('[]'))return t.slice(0,-2);if(t.startsWith('List<'))return t.slice(5,-1);fail('CORE_SEQUENCE_REQUIRED',t);};
    const params=parameters.map((p,i)=>declare(node.params[i].left??node.params[i],'parameter',resolve(p.type)));
    const collect=n=>{if(!n||typeof n!=='object'||['FunctionExpression','ArrowFunctionExpression','FunctionDeclaration'].includes(n.type))return;
        if(n.type==='VariableDeclaration'&&n.kind==='var')for(const d of n.declarations)for(const id of names(d.id))declare(id,'var',typeOf(id),scopes[0]);
        for(const v of Object.values(n))for(const c of Array.isArray(v)?v:[v])if(c?.type)collect(c);
    };collect(node.body);
    const owner=n=>n.object.type==='ThisExpression'&&context.staticMembers?.includes(field(n))&&!context.referenceStaticInitialization?'mu_'+context.className+'_statics()':expr(n.object);
    const key=n=>n.computed?expr(n.property):text(n.property.name);
    // Materialize all operands before a C++ call; argument evaluation is not ordered.
    const ordered=(values,finish)=>{const ids=values.map(()=>fresh());return evalBlock(values.map((v,i)=>V+' '+ids[i]+' = '+v+';').join(' '),finish(ids));};
    const location=n=>{
        if(n.type==='Identifier'){const v=read(n);if(!v)fail('CORE_UNBOUND_NAME',n.name);if(v.kind==='const')fail('IR_CONST_ASSIGNMENT',n.name);return {setup:v.initialized?'if(!'+v.initialized+')throw '+call('Error','"Uninitialized lexical binding"')+';':'',old:v.name,put:x=>v.name+' = '+checked(x,v.type)};}
        if(n.type==='MemberExpression'){
            if((metadata.types[field(n)]??'').startsWith('const '))fail('IR_CONST_ASSIGNMENT',field(n));
            const o=fresh(),k=fresh();return {setup:V+' '+o+' = '+owner(n)+'; '+V+' '+k+' = '+key(n)+';',old:o+'.Get('+k+')',put:x=>o+'.Set('+k+','+checked(x,type(n)||'value')+')'};
        }fail('UNSUPPORTED_ASSIGNMENT_TARGET');
    };
    const callback=(n,elem,collection,output)=>{
        if(n?.type!=='ArrowFunctionExpression'||n.async||n.params.length>3||n.params.some(p=>p.type!=='Identifier'))fail('CORE_PREDICATE_REQUIRED');
        ValidateLocalArrow('const',n,()=>fail('CORE_PREDICATE_REQUIRED'),()=>fail('CORE_PREDICATE_VAR'));
        scopes.push(new Map());const bindings=n.params.map((p,i)=>declare(p,'parameter',[elem,'double',collection][i])),args=[fresh(),fresh(),fresh()];
        const outer=callbackResult,control=controls.splice(0);callbackResult=output;
        const body=n.body.type==='BlockStatement'?block(n.body.body)+' return '+undef+';':'return '+expr(n.body,output)+';';
        callbackResult=outer;controls.push(...control);scopes.pop();
        return lambda(args,bindings.map((v,i)=>V+' '+v.name+' = '+checked(args[i],v.type)+';').join(' ')+body);
    };
    const localCall=(binding,n)=>{
        const fn=binding.fn;if(fn.active)fail('CORE_RECURSIVE_LOCAL_FUNCTION');if(n.arguments.some(a=>a.type==='SpreadElement'))fail('CORE_LOCAL_FUNCTION_ARGUMENTS');
        const args=n.arguments.map((a,i)=>expr(a,metadata.types[fn.node.params[i]?.name]??(fn.node.params[i]&&before(fn.node.params[i]))??''));
        const kinds=fn.node.params.map((p,i)=>resolve((metadata.types[p.name]??before(p)??type(n.arguments[i]))||'value'));
        const input=fresh(),outerScopes=scopes.splice(0,scopes.length,...fn.scopes.map(s=>new Map(s))),outer=callbackResult,control=controls.splice(0);
        scopes.push(new Map());fn.active=true;callbackResult='value';
        const bindings=fn.node.params.map((p,i)=>declare(p,'parameter',kinds[i]));
        const body=fn.node.body.type==='BlockStatement'?block(fn.node.body.body)+' return '+undef+';':'return '+expr(fn.node.body)+';';
        callbackResult=outer;fn.active=false;scopes.splice(0,scopes.length,...outerScopes);controls.push(...control);
        const init=bindings.map((v,i)=>V+' '+v.name+' = '+checked(call('Argument',input,String(i),lambda([],'return '+undef+';')),v.type)+';').join(' ');
        return call('Eval',lambda([],A+' '+input+' = '+array(args)+'; '+init+body));
    };
    const chain=(n,next=v=>v)=>{
        if(n.type==='MemberExpression')return chain(n.object,v=>{
            const id=fresh(),access=!n.computed&&field(n)==='length'?id+'.Length()':id+'.Property('+key(n)+')';
            return evalBlock(V+' '+id+' = '+v+';',n.optional?id+'.Nullish() ? '+undef+' : '+next(access):next(access));
        });
        if(n.type==='CallExpression')return chain(n.callee,v=>{
            if(n.callee.type==='MemberExpression'&&/\[\]$|^(List|Queue|Stack)</.test(type(n.callee.object)))fail(['some','filter','map','includes','push','pop','shift','indexOf','removeAt'].includes(field(n.callee))?'CORE_OPTIONAL_INTRINSIC':'CORE_UNSUPPORTED_SEQUENCE_METHOD');
            const id=fresh(),call=id+'.Call('+array(n.arguments.map(a=>expr(a)))+')';
            return evalBlock(V+' '+id+' = '+v+';',n.optional?id+'.Nullish() ? '+undef+' : '+next(call):next(call));
        });return next(expr(n));
    };
    const parents=new WeakMap();
    const visit=n=>{for(const v of Object.values(n))for(const child of Array.isArray(v)?v:[v])if(child?.type){parents.set(child,n);visit(child);}};visit(node);
    const expr=(n,expected='')=>{const value=expression(n,expected),marker=n&&before(n),p=n&&parents.get(n);const access=(p?.type==='MemberExpression'&&p.object===n)||(p?.type==='CallExpression'&&p.callee===n);return marker?.startsWith('(')&&!access?call('Cast',value,JSON.stringify(marker.slice(1,-1))):value;};
    const expression=(n,expected='')=>{
        if(!n)return undef;expected=resolve(expected);
        switch(n.type){
        case 'Literal':if(n.regex||typeof n.value==='bigint')fail('UNSUPPORTED_LITERAL');return n.value===null?nil:typeof n.value==='boolean'?call('Bool',String(n.value)):typeof n.value==='string'?text(n.value):call('Number',Number.isFinite(n.value)?String(n.value)+(Number.isInteger(n.value)?'.0':''):call('Infinity'));
        case 'Identifier':{const v=read(n);if(v){if(v.fn)fail('CORE_LOCAL_FUNCTION_ESCAPE',n.name);return v.initialized?evalBlock('if(!'+v.initialized+')throw '+call('Error','"Uninitialized lexical binding"')+';',v.name):v.name;}if(n.name==='undefined')return undef;if(n.name==='NaN'||n.name==='Infinity')return call('Number',call(n.name));if(context.referenceGlobals?.[n.name])return context.referenceGlobals[n.name];if(n.name===context.className||context.staticTypes?.includes(n.name))return 'mu_'+n.name+'_statics()';fail('CORE_UNBOUND_NAME',n.name);break;}
        case 'ThisExpression':return 'muSelf';
        case 'ChainExpression':return chain(n.expression);
        case 'ArrayExpression':{const t=resolve(before(n)??(expected||type(n))).replace(/^new /,'');if(!/\[\]$|^(List|Queue|Stack)</.test(t))fail('MISSING_ARRAY_TYPE');const e=t.endsWith('[]')?t.slice(0,-2):t.slice(t.indexOf('<')+1,-1);return call('Sequence',JSON.stringify(t),array(n.elements.map(v=>{if(!v)fail('SPARSE_ARRAY');return expr(v,e); })));}
        case 'ObjectExpression':{const t=resolve(before(n)??expected);if(!t.startsWith('Dictionary<'))fail('MISSING_OBJECT_TYPE');const parts=SplitTypes(t.slice(11,-1));return call('Dictionary',JSON.stringify(t),array(n.properties.flatMap(p=>{if(p.type!=='Property'||p.computed||p.method||p.kind!=='init')fail('UNSUPPORTED_PROPERTY');const k=p.key.name??String(p.key.value);if(parts[0]!=='string'&&!/^-?\d+$/.test(k))fail('INVALID_DICTIONARY_KEY');return [parts[0]==='string'?text(k):call('Number',String(Number(k))),expr(p.value,parts[1])];})));}
        case 'MemberExpression':if(n.object.name==='Math'&&field(n)==='PI')return call('Number','3.1415926535897932384626433832795');if(!n.computed&&field(n)==='length')return expr(n.object)+'.Length()';return ordered([owner(n),key(n)],([o,k])=>o+'.Get('+k+')');
        case 'BinaryExpression':if(!['+','-','*','/','%','**','<','<=','>','>=','==','===','!=','!==','&','|','^','<<','>>','>>>'].includes(n.operator))fail('UNSUPPORTED_OPERATOR',n.operator);return ordered([expr(n.left),expr(n.right)],([l,r])=>call('Binary',JSON.stringify(n.operator),l,r));
        case 'LogicalExpression':{const id=fresh();if(!['&&','||','??'].includes(n.operator))fail('UNSUPPORTED_OPERATOR');return evalBlock(V+' '+id+' = '+expr(n.left)+';', (n.operator==='??'?id+'.Nullish()':(n.operator==='||'?'!':'')+id+'.Truth()')+' ? '+expr(n.right,expected)+' : '+id);}
        case 'ConditionalExpression':return '('+expr(n.test)+'.Truth() ? '+expr(n.consequent,expected)+' : '+expr(n.alternate,expected)+')';
        case 'UnaryExpression':if(n.operator==='delete'&&n.argument.type==='MemberExpression')return ordered([owner(n.argument),key(n.argument)],([o,k])=>o+'.Remove('+k+')');if(!['!','~','+','-'].includes(n.operator))fail('UNSUPPORTED_OPERATOR');return call('Unary',JSON.stringify(n.operator),expr(n.argument));
        case 'AssignmentExpression':case 'UpdateExpression':{
            const loc=location(n.left??n.argument),op=n.operator,old=fresh(),value=fresh();
            if(op==='=')return evalBlock(loc.setup+V+' '+value+' = '+expr(n.right,type(n.left))+';',loc.put(value));
            const binary=n.type==='UpdateExpression'?(op==='++'?'+':'-'):op.slice(0,-1);
            if(!['+','-','*','/','%','**','&','|','^','<<','>>','>>>'].includes(binary))fail('UNSUPPORTED_OPERATOR',op);
            return evalBlock(loc.setup+V+' '+old+' = '+loc.old+'; '+V+' '+value+' = '+call('Binary',JSON.stringify(binary),old,n.type==='UpdateExpression'?call('Number','1.0'):expr(n.right))+'; '+loc.put(value)+';',n.type==='UpdateExpression'&&!n.prefix?old:value);
        }
        case 'CallExpression':{
            if(n.callee.type==='Identifier'){
                if(raw?.has(n.callee.name))fail('NATIVE_EXPRESSION');if(['eval','Function'].includes(n.callee.name))fail('UNSUPPORTED_CALL');const v=read(n.callee);if(v?.fn)return localCall(v,n);
                if(v)return ordered([expr(n.callee)],([f])=>f+'.Call('+array(n.arguments.map(a=>expr(a)))+')');
                if(n.callee.name==='isFinite')return call('Finite',expr(n.arguments[0]));
                return (context.referenceFunctions?.[n.callee.name]??'mu_'+n.callee.name+'_value')+'('+undef+','+array(n.arguments.map(a=>expr(a)))+')';
            }
            if(n.callee.type!=='MemberExpression')fail('UNSUPPORTED_CALL');const m=n.callee,f=field(m);
            if(m.object.name==='Math'){if(!['sqrt','round','abs','floor','ceil','trunc','sin','cos','tan','pow','sign','min','max','clz32'].includes(f))fail('UNSUPPORTED_MATH',f);if(!['min','max'].includes(f)&&n.arguments.length!==(f==='pow'?2:1))fail('UNSUPPORTED_MATH_ARITY');return call('Math',JSON.stringify(f),array(n.arguments.map(a=>expr(a))));}
            if(m.object.name==='Object'&&f==='assign'){
                if(!n.arguments.length)fail('UNSUPPORTED_CALL');const t=resolve(type(n.arguments[0])),fields=context.referenceClassFields?.[t]??context.rustClassFields?.[t];if(!t.startsWith('Dictionary<')&&!fields)fail('CORE_ASSIGN_TYPE_REQUIRED');
                const schema=fields?array(Object.entries(fields).flatMap(([k,t])=>[text(k),text(resolve(t))])):null;
                return ordered([expr(n.arguments[0]),...n.arguments.slice(1).map(a=>expr(a,fields?'Dictionary<string,value>':t))],ids=>fields?call('AssignFields',ids[0],schema,array(ids.slice(1))):call('Assign',ids[0],array(ids.slice(1))));
            }
            const receiver=owner(m);
            if(['some','filter','map'].includes(f)){
                if(n.arguments.length!==1)fail('CORE_PREDICATE_REQUIRED');const e=element(m.object),out=resolve(before(n)??expected);
                if(f==='map'&&!/\[\]$|^List<.*>$/.test(out))fail('CORE_MAP_RESULT_TYPE');
                const mapped=f==='map'?(out.endsWith('[]')?out.slice(0,-2):out.slice(5,-1)):'value',fn=callback(n.arguments[0],e,resolve(type(m.object)),mapped);
                return ordered([receiver],([o])=>f==='map'?o+'.Map('+JSON.stringify(out)+','+fn+')':o+'.Select('+(f==='some')+','+fn+')');
            }
            if(f==='push'){
                const t=resolve(type(m.object)),e=t.endsWith('[]')?t.slice(0,-2):SplitTypes(t.slice(t.indexOf('<')+1,-1)).at(-1),o=fresh(),items=fresh();
                let setup=V+' '+o+' = '+receiver+'; '+A+' '+items+' = '+array([])+';';
                // Array buffers are immutable in the generated syntax; Append creates an ordered argument snapshot.
                for(const a of n.arguments){if(a.type==='SpreadElement'){element(a.argument);setup+=items+' = '+call('Append',items,expr(a.argument)+'.Spread()')+';';}else setup+=items+' = '+call('Append',items,array([expr(a,e)]))+';';}
                return evalBlock(setup,o+'.PushAll('+items+')');
            }
            if(f==='includes'){element(m.object);if(n.arguments.length<1||n.arguments.length>2)fail('UNSUPPORTED_CALL');return ordered([receiver,expr(n.arguments[0]),n.arguments[1]?expr(n.arguments[1]):call('Number','0.0')],([o,v,i])=>o+'.Includes('+v+','+i+')');}
            if(f==='pop'||f==='shift')return receiver+'.Pop('+(f==='shift')+')';
            if(f==='indexOf'||f==='removeAt'||f==='hasOwnProperty')return ordered([receiver,expr(n.arguments[0])],([o,k])=>f==='hasOwnProperty'?call('Bool',o+'.Contains('+k+')'):o+'.'+(f==='indexOf'?'IndexOf':'RemoveAt')+'('+k+')');
            if(!m.computed&&/\[\]$|^(List|Queue|Stack)</.test(type(m.object)))fail('CORE_UNSUPPORTED_SEQUENCE_METHOD',f);
            return ordered([receiver,key(m)],([o,k])=>ordered([o+'.Get('+k+')'],([fn])=>fn+'.Call('+array(n.arguments.map(a=>expr(a)))+')'));
        }
        case 'NewExpression':if(n.callee.type!=='Identifier')fail('UNSUPPORTED_CONSTRUCTOR');if(n.callee.name==='Array'){const t=resolve(before(n)??expected);if(!t.endsWith('[]')||n.arguments.length!==1)fail('MISSING_ARRAY_TYPE');return call('Allocate',JSON.stringify(t),expr(n.arguments[0]));}return (context.referenceConstructors?.[n.callee.name]??'mu_'+n.callee.name+'_new_value')+'('+array(n.arguments.map(a=>expr(a)))+')';
        default:fail('UNSUPPORTED_EXPRESSION',n.type);
        }
    };
    const predeclare=nodes=>{let s='';for(const n of nodes)if(n.type==='VariableDeclaration'&&n.kind!=='var')for(const d of n.declarations)for(const id of names(d.id)){const v=declare(id,n.kind,typeOf(id));s+=V+' '+v.name+' = '+undef+';';}return s;};
    const block=nodes=>{scopes.push(new Map());const pre=predeclare(nodes),body=nodes.map(statement).join('\n');scopes.pop();return '{'+pre+'\n'+body+'\n}';};
    const bind=(n,value)=>{
        if(n.type==='Identifier'){const v=lookup(n.name);v.ready=true;return v.name+' = '+checked(value,v.type)+';'+(v.initialized?v.initialized+' = true;':'');}
        const id=fresh(),pre=V+' '+id+' = '+value+';';
        if(n.type==='AssignmentPattern')return pre+bind(n.left,id+'.IsUndefined() ? '+expr(n.right,lookup(n.left.name)?.type??'')+' : '+id);
        if(n.type==='ArrayPattern')return pre+id+'.RequireSequence();'+n.elements.map((e,i)=>e?bind(e,id+'.PatternIndex('+i+')'):'').join(' ');
        if(n.type==='ObjectPattern')return pre+id+'.RequireObject();'+n.properties.map(p=>bind(p.value,id+'.Property('+text(String(p.key.name??p.key.value))+')')).join(' ');
        fail('CORE_UNSUPPORTED_PATTERN');
    };
    const native=code=>{
        const bindings=new Map();for(const scope of scopes)for(const [name,v] of scope)if(v.ready&&!v.fn)bindings.set(name,v);
        return '{'+[...bindings].map(([name,v])=>V+' '+name+' = '+v.name+';').join('')+'\n'+code+'\n'+[...bindings].filter(([,v])=>v.kind!=='const').map(([name,v])=>v.name+' = '+checked(name,v.type)+';').join('')+'}';
    };
    const statement=n=>{
        switch(n.type){
        case 'BlockStatement':return block(n.body);
        case 'EmptyStatement':return ';';
        case 'VariableDeclaration':return n.declarations.map(d=>{
            if(d.id.type!=='Identifier')return bind(d.id,expr(d.init,type(d.init)||(d.id.type==='ArrayPattern'?'double[]':'Dictionary<string,value>')));
            const v=lookup(d.id.name);if(d.init?.type==='ArrowFunctionExpression'){if(v.initialized)fail('CORE_SWITCH_LOCAL_FUNCTION');ValidateLocalArrow(n.kind,d.init,()=>fail('CORE_LOCAL_FUNCTION_SIGNATURE'),()=>fail('CORE_PREDICATE_VAR'));v.fn={node:d.init,scopes:scopes.map(s=>new Map(s)),active:false};v.ready=true;return '';}
            const value=d.init?expr(d.init,v.type):undef;v.ready=true;return (d.init?v.name+' = '+checked(value,v.type)+';':'')+(v.initialized?v.initialized+' = true;':'');
        }).join('\n');
        case 'ExpressionStatement':return n.expression.type==='CallExpression'&&raw?.has(n.expression.callee.name)?native(raw.get(n.expression.callee.name)):call('Discard',expr(n.expression))+';';
        case 'ReturnStatement':return 'return '+(n.argument?checked(expr(n.argument,callbackResult??result),callbackResult??result):undef)+';';
        case 'IfStatement':return 'if('+expr(n.test)+'.Truth()) {'+statement(n.consequent)+'}'+(n.alternate?' else {'+statement(n.alternate)+'}':'');
        case 'ForStatement':case 'WhileStatement':case 'DoWhileStatement':{
            scopes.push(new Map());let pre='';if(n.init?.type==='VariableDeclaration'&&n.init.kind!=='var')pre=predeclare([n.init]);if(n.init)pre+=n.init.type==='VariableDeclaration'?statement(n.init):call('Discard',expr(n.init))+';';
            const id=label++;controls.push({id,loop:true});const body=statement(n.body);controls.pop();const test=n.test?expr(n.test)+'.Truth()':'true',update=n.update?call('Discard',expr(n.update))+';':'';scopes.pop();
            return '{'+pre+' while(true){'+(n.type==='DoWhileStatement'?'':'if(!('+test+')) break;')+'{'+body+'} mu_continue_'+id+':;'+update+(n.type==='DoWhileStatement'?'if(!('+test+')) break;':'')+'} mu_break_'+id+':;}';
        }
        case 'ForOfStatement':{
            if(n.await)fail('UNSUPPORTED_FOR_OF');const e=element(n.right),id=label++,o=fresh(),i=fresh();scopes.push(new Map());let init,bindItem;
            if(n.left.type==='VariableDeclaration'){
                if(n.left.declarations.length!==1||n.left.declarations[0].id.type!=='Identifier')fail('UNSUPPORTED_FOR_OF');const d=n.left.declarations[0],kind=n.left.kind,t=resolve(metadata.types[d.id.name]??before(d.id)??e),v=kind==='var'?lookup(d.id.name):declare(d.id,kind,t);init=expr(n.right);v.type=t;v.ready=true;bindItem=(kind==='var'?'':V+' ')+v.name+' = '+checked(o+'.Get('+call('Number',i)+')',t)+';';
            }else{init=expr(n.right);const item=fresh(),loc=location(n.left);bindItem=V+' '+item+' = '+o+'.Get('+call('Number',i)+');'+loc.setup+loc.put(item)+';';}
            controls.push({id,loop:true});const body=statement(n.body);controls.pop();scopes.pop();return '{'+V+' '+o+' = '+init+'; for(int '+i+'=0;'+i+'<'+o+'.Length().Number();'+i+'++){ {'+bindItem+body+'} mu_continue_'+id+':;} mu_break_'+id+':;}';
        }
        case 'ForInStatement':{
            const collection=resolve(type(n.right));if(!collection.startsWith('Dictionary<string,'))fail('CORE_FOR_IN_DICTIONARY_REQUIRED');
            const id=label++,o=fresh(),k=fresh();scopes.push(new Map());let binding,receiver;
            if(n.left.type==='VariableDeclaration'){
                if(n.left.declarations.length!==1||n.left.declarations[0].id.type!=='Identifier')fail('UNSUPPORTED_FOR_IN');
                const d=n.left.declarations[0],kind=n.left.kind,t=resolve(metadata.types[d.id.name]??before(d.id)??'string'),v=kind==='var'?lookup(d.id.name):declare(d.id,kind,t);
                receiver=expr(n.right);v.type=t;v.ready=true;binding=(kind==='var'?'':V+' ')+v.name+' = '+checked(k,t)+';';
            }else{receiver=expr(n.right);const loc=location(n.left);binding=loc.setup+loc.put(k)+';';}
            controls.push({id,loop:true});const body=statement(n.body);controls.pop();scopes.pop();
            return '{'+V+' '+o+' = '+receiver+'; if(!'+o+'.Nullish()){'+(D.cpp?'for(const auto& ':'foreach('+V+' ')+k+(D.cpp?' : ':' in ')+o+'.Keys()){if(!'+o+'.Contains('+k+'))continue;{'+binding+body+'} mu_continue_'+id+':;} } mu_break_'+id+':;}';
        }
        case 'SwitchStatement':{
            const discriminant=expr(n.discriminant),id=label++,value=fresh(),start=fresh();
            scopes.push(new Map());const declarations=predeclare(n.cases.flatMap(c=>c.consequent));
            // Cases share one lexical scope. Runtime flags distinguish skipped declarations from undefined.
            let flags='';for(const v of scopes.at(-1).values()){v.initialized=fresh();v.ready=true;flags+='bool '+v.initialized+' = false;';}
            controls.push({id,loop:false});let tests='',fallback=-1;
            for(const [i,c] of n.cases.entries()){if(c.test)tests+='if('+start+'==-1 && '+value+'.Same('+expr(c.test)+')) '+start+'='+i+';';else fallback=i;}
            const bodies=n.cases.map((c,i)=>'if('+start+'>=0 && '+start+'<='+i+'){'+c.consequent.map(statement).join('\n')+'}').join('\n');
            controls.pop();scopes.pop();return '{'+V+' '+value+' = '+discriminant+';'+declarations+flags+'int '+start+'=-1;'+tests+(fallback<0?'':'if('+start+'==-1) '+start+'='+fallback+';')+bodies+'mu_break_'+id+':;}';
        }
        case 'BreakStatement':case 'ContinueStatement':{
            if(n.label)fail('UNSUPPORTED_LABEL');const control=n.type==='BreakStatement'?controls.at(-1):controls.findLast(c=>c.loop);
            if(!control)fail('IR_LOOP_CONTROL');return 'goto mu_'+(n.type==='BreakStatement'?'break_':'continue_')+control.id+';';
        }
        case 'ThrowStatement':{const args=n.argument.type==='NewExpression'&&n.argument.callee.name==='Error'?n.argument.arguments:[n.argument];return args.map(a=>call('Discard',expr(a))+';').join('')+'throw '+call('Error',JSON.stringify('Translated JavaScript throw'))+';';}
        default:fail('UNSUPPORTED_STATEMENT',n.type);
        }
    };
    const body=block(node.body.body);
    for(const v of params)v.ready=false;
    const initial=params.map((v,i)=>{const fallback=parameters[i].value?expr(parameters[i].value,v.type):undef;v.ready=true;return V+' '+v.name+' = '+checked(call('Argument','muArgs',String(i),lambda([],'return '+fallback+';')),v.type)+';';}).join('\n');
    const vars=variables.filter(v=>v.kind==='var').map(v=>V+' '+v.name+' = '+undef+';').join('\n'),inner=context.referenceValueName??'mu_'+name+'_value';
    let out=D.static+V+' '+inner+'('+V+' muSelf,'+A+' muArgs) {\n'+(D.cpp?'(void)muSelf;(void)muArgs;':'')+initial+vars+body+'\n'+(result==='void'?'return '+undef+';':'throw '+call('Error','"Missing return"')+';')+'\n}';
    if(context.referenceInternal)return out;
    const declarations=parameters.map((p,i)=>D.abi(resolve(p.type))+' muArg'+i),values=parameters.map((p,i)=>D.from('muArg'+i,resolve(p.type)));
    if(context.referenceReceiver)declarations.unshift(V+' muReceiver');
    out+='\n'+D.static+D.abi(resolve(result))+' mu_'+(context.referenceExportName??name)+'('+declarations.join(',')+') {'+D.to(inner+'('+(context.referenceReceiver?'muReceiver':undef)+','+array(values)+')',resolve(result))+'}';return out;
}
