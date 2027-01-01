import {Fail,Name} from '../source.mjs';

const str=s=>"hex2bin('"+Buffer.from(s).toString('hex')+"')";
const fail=n=>Fail('PHP_UNSUPPORTED_PROFILE','Promise expression '+n.type+' at '+n.start);

// Module identifiers are fixed at link time. No path is used for PHP file I/O.
export function EmitPhpLoader(name,loader,graph,functions,classes) {
    const modules=loader.modules.map(({path,group,exports})=>{
        const values=exports.map(([key,id])=>{
            const index=functions[id]?.moduleIndex;
            const value=index!==undefined ? graph+'::read('+index+')' :
                classes.has(id) ? classes.get(id).outputName+'::class' : "MuScalar::reference('mu_"+Name(id)+"')";
            return str(key)+' => static fn() => '+value;
        });
        return str(path)+' => static function () { '+(group?graph+'::load'+group+'(); ':'')+
            'return MuNamespace::instance('+str(graph+'/'+path)+', ['+values.join(', ')+']); }';
    });
    return 'function mu_'+Name(name)+'(string $path): MuPromise { return MuNamespace::load('+
        str(loader.dir)+', $path, ['+modules.join(',\n')+']); }';
}

// Explicit expression whitelist for asynchronous bodies. Closures capture
// lexical cells by reference; Fiber suspension keeps the execution frame live.
export function EmitPhpAsync(fn,graph,functions,classes=new Map(),context) {
    let next=0, scope=new Map();
    const variable=()=>'$p'+next++;
    function declare(n) {
        if (n.type!=='Identifier') fail(n);
        const id=variable();
        scope.set(n.name,id);
        return id;
    }
    const method=context?.method;
    let dynamicThis=false;
    let prefix=method && !method.static?'':'static ';
    function member(n) {
        if (n.computed) return null;
        if (dynamicThis && n.object.type==='ThisExpression') {
            const key=str(n.property.name);
            return {read:'MuScalar::get($this,'+key+')',write:v=>'MuScalar::putReceiver($this,'+key+','+v+')'};
        }
        const self=n.object.type==='ThisExpression', parent=n.object.type==='Super';
        const direct=n.object.type==='Identifier' && !scope.has(n.object.name) && classes.has(n.object.name);
        if (n.object.name==='Event' && !scope.has('Event') && ['NONE','CAPTURING_PHASE','AT_TARGET','BUBBLING_PHASE'].includes(n.property.name))
            return {read:String(['NONE','CAPTURING_PHASE','AT_TARGET','BUBBLING_PHASE'].indexOf(n.property.name))+'.0'};
        if (!self && !parent && !direct) {
            const key=str(n.property.name);
            if (n.object.name==='Promise') return null;
            return {read:'MuScalar::get('+expr(n.object)+','+key+')',write:v=>'MuScalar::putReceiver('+expr(n.object)+','+key+','+v+')'};
        }
        if ((self || parent) && !method) fail(n);
        const stat=direct || method.static;
        const local=self || direct && context?.name===n.object.name;
        const owner=local?context:parent?context.base:classes.get(n.object.name);
        const key=(stat?'static ':'')+(n.property.type==='PrivateIdentifier'?'#':'')+n.property.name;
        const prop=owner?.properties.get(key), field=owner?.fields.get(key);
        if (!prop) fail(n);
        const receiver=parent?'parent::':direct?classes.get(n.object.name).outputName+'::':stat?'static::':'$this->';
        const check=self && stat && n.property.type==='PrivateIdentifier';
        const guard=x=>check?"(static::class === self::class ? "+x+" : throw new TypeError('Invalid private static receiver'))":x;
        if (prop.call) return {call:args=>guard(receiver+prop.call.name+'('+args+')')};
        if (field) {
            const id=receiver+(stat?'$':'')+field.id;
            return {read:guard(id),write:v=>guard('('+id+' = '+v+')')};
        }
        return {read:prop.get && guard(receiver+prop.get.name+'()'),
            write:prop.set && (v=>guard('MuScalar::assign('+v+', '+receiver+prop.set.name+'(...))'))};
    }
    function closure(node,top=false) {
        const previous=scope, outerPrefix=prefix, outerThis=dynamicThis;
        if (!top && node.type==='FunctionExpression') { prefix=''; dynamicThis=true; }
        scope=new Map(previous);
        const params=node.params.map(p=>declare(p));
        const captures=ids=>ids.length?' use ('+ids.map(id=>'&'+id).join(', ')+')':'';
        const signature=top?(method?(method.private?'private ':'public ')+(method.static?'static ':'')+'function '+method.name:
            'function mu_'+Name(node.id.name))+'('+params.join(', ')+')':
            prefix+'function ('+params.join(', ')+')'+captures([...previous.values()]);
        let body=node.body.type==='BlockStatement'?block(node.body):'return '+expr(node.body)+';';
        if(node.async) {
            const start=node.generator?'new MuAsyncIterator':'MuPromise::task';
            if(node.generator) body='if (false) yield null; '+body+' return MuMissing::Value;';
            body='return '+start+'('+prefix+'function ()'+captures([...previous.values(),...params])+' { '+body+' });';
        } else if (node.generator) fail(node);
        scope=previous; prefix=outerPrefix; dynamicThis=outerThis;
        return signature+' { '+body+' }';
    }
    function block(node) {
        const outer=scope;
        scope=new Map(scope);
        const code=node.body.map(stmt).join('\n');
        scope=outer;
        return code;
    }
    function stmt(n) {
        switch(n.type) {
        case 'BlockStatement': return '{ '+block(n)+' }';
        case 'VariableDeclaration': return n.declarations.map(d=>{
            const local=d.id.type==='Identifier'?declare(d.id):null;
            const value=d.init?expr(d.init):'MuMissing::Value';
            if(local) return local+' = '+value+';';
            if(!['ObjectPattern','ArrayPattern'].includes(d.id.type)) fail(d);
            const tmp=variable();
            return tmp+' = '+value+'; '+(d.id.properties??d.id.elements).map((p,i)=>{
                if(!p) return '';
                if(p.computed || p.type==='RestElement') fail(p);
                return declare(p.value??p)+' = MuScalar::get('+tmp+', '+(p.key?str(p.key.name):i)+');';
            }).join(' ');
        }).join('\n');
        case 'ReturnStatement': return 'return '+(n.argument?expr(n.argument):'MuMissing::Value')+';';
        case 'ExpressionStatement': return expr(n.expression)+';';
        case 'ThrowStatement': return 'throw new MuRejection('+expr(n.argument)+');';
        case 'IfStatement': return 'if ('+expr(n.test)+') { '+stmt(n.consequent)+' }'+(n.alternate?' else { '+stmt(n.alternate)+' }':'');
        case 'BreakStatement': if(n.label) fail(n); return 'break;';
        case 'ContinueStatement': if(n.label) fail(n); return 'continue;';
        case 'WhileStatement': return 'while ('+expr(n.test)+') { '+stmt(n.body)+' }';
        case 'ForStatement': {
            const prev=scope;
            scope=new Map(prev);
            const init=n.init?(n.init.type==='VariableDeclaration'?stmt(n.init):expr(n.init)+';'):'';
            const code=init+' for (; '+(n.test?expr(n.test):'true')+'; '+(n.update?expr(n.update):'')+') { '+stmt(n.body)+' }';
            scope=prev;
            return code;
        }
        case 'ForOfStatement': {
            if(!n.await || n.left.type!=='VariableDeclaration') fail(n);
            const source=expr(n.right), iterator=variable(), step=variable(), done=variable(), prev=scope;
            scope=new Map(prev);
            const item=declare(n.left.declarations[0].id);
            const failure=variable(), ignored=variable();
            const close='MuPromise::await('+iterator+'->return());';
            const code=iterator+' = MuAsyncIterator::from('+source+'); '+done+' = true; try { while (true) { '+
                done+' = true; '+step+' = MuPromise::await('+iterator+'->next()); if ('+step+'->done) break; '+
                done+' = false; '+item+' = '+step+'->value; '+stmt(n.body)+' } } '+
                'catch (MuGeneratorReturn '+failure+') { throw '+failure+'; } '+
                'catch (Throwable '+failure+') { if (!'+done+') { '+done+'=true; try { '+close+' } catch (Throwable '+ignored+') {} } throw '+failure+'; } '+
                'finally { if (!'+done+') '+close+' }';
            scope=prev;
            return code;
        }
        case 'TryStatement': {
            let code='try '+stmt(n.block);
            if(n.handler) {
                const prev=scope, error=variable();
                scope=new Map(prev);
                code+=' catch (MuGeneratorReturn '+error+') { throw '+error+'; } catch (Throwable '+error+') { '+(n.handler.param?declare(n.handler.param)+' = MuPromise::reason('+error+'); ':'')+block(n.handler.body)+' }';
                scope=prev;
            }
            return code+(n.finalizer?' finally '+stmt(n.finalizer):'');
        }
        default: fail(n);
        }
    }
    const args=nodes=>nodes.map(expr).join(', ');
    function expr(n) {
        switch(n.type) {
        case 'Literal':
            if(n.value===null) return 'null';
            if(typeof n.value==='string') return str(n.value);
            if(typeof n.value==='boolean') return String(n.value);
            if(typeof n.value==='number' && Number.isFinite(n.value)) return '(float)'+String(n.value);
            fail(n);
            break;
        case 'Identifier': {
            if(scope.has(n.name)) return scope.get(n.name);
            if(['location','history'].includes(n.name) && !Object.hasOwn(functions,n.name)) return 'MuNavigation::'+n.name+'()';
            if(['document','window'].includes(n.name) && !Object.hasOwn(functions,n.name)) return 'MuEventTarget::'+n.name+'()';
            if(n.name==='undefined') return 'MuMissing::Value';
            const f=functions[n.name];
            if(!f) fail(n);
            return f.moduleIndex!==undefined?graph+'::read('+f.moduleIndex+')':"MuScalar::reference('mu_"+Name(n.name)+"')";
        }
        case 'ThisExpression':
            if (prefix==='static ') fail(n);
            return '$this';
        case 'ObjectExpression': return 'new MuRecord('+n.properties.map(p=>{
            if (p.type!=='Property' || p.kind!=='init') fail(p);
            const key=p.computed?expr(p.key):str(p.key.name??String(p.key.value));
            const value=p.method?'new MuObjectMethod('+closure(p.value)+')':expr(p.value);
            return key+', '+value;
        }).join(', ')+')';
        case 'UpdateExpression': {
            if(n.argument.type==='MemberExpression') {
                const access=member(n.argument);
                if (!access?.write || !access.read) fail(n);
                const next='$old '+(n.operator==='++'?'+':'-')+' 1.0';
                const write=access.write(next);
                return '('+prefix+'function ($old) { '+(n.prefix?'return '+write+';':write+'; return $old;')+' })('+access.read+')';
            }
            if (n.argument.type!=='Identifier' || !scope.has(n.argument.name)) fail(n);
            const id=scope.get(n.argument.name);
            return '('+(n.prefix?n.operator+id:id+n.operator)+')';
        }
        case 'ArrayExpression': return 'new MuArray(['+args(n.elements)+'])';
        case 'TemplateLiteral': return '('+n.quasis.map((q,i)=>str(q.value.cooked)+(i<n.expressions.length?' . '+expr(n.expressions[i]):'')).join(' . ')+')';
        case 'ArrowFunctionExpression':
        case 'FunctionExpression': return closure(n);
        case 'YieldExpression': return n.delegate?'(yield from MuAsyncIterator::delegate('+expr(n.argument)+'))':'(yield '+(n.argument?expr(n.argument):'MuMissing::Value')+')';
        case 'AwaitExpression': return 'MuPromise::await('+expr(n.argument)+')';
        case 'MemberExpression':
            if (!n.computed && n.object.name==='Symbol' && n.property.name==='asyncIterator') return 'MuSymbol::AsyncIterator';
            return member(n)?.read ?? 'MuScalar::get('+expr(n.object)+', '+(n.computed?expr(n.property):str(n.property.name))+')';
        case 'ConditionalExpression': return '('+expr(n.test)+' ? '+expr(n.consequent)+' : '+expr(n.alternate)+')';
        case 'LogicalExpression':
        case 'BinaryExpression':
            if(n.operator==='+') return 'MuPromise::add('+args([n.left,n.right])+')';
            if(!['-','*','/','===','!==','<','>','<=','>=','&&','||','??'].includes(n.operator)) fail(n);
            return '('+expr(n.left)+' '+n.operator+' '+expr(n.right)+')';
        case 'UnaryExpression':
            if(!['!','-','+'].includes(n.operator)) fail(n);
            return '('+n.operator+expr(n.argument)+')';
        case 'AssignmentExpression': {
            if(n.left.type==='MemberExpression') {
                const access=member(n.left);
                if (!access?.write || !['=','+=','-='].includes(n.operator)) fail(n);
                return access.write(n.operator==='='?expr(n.right):expr({...n,type:'BinaryExpression',operator:n.operator[0]}));
            }
            if(n.left.type!=='Identifier' || !['=','+=','-='].includes(n.operator)) fail(n);
            const id=n.left.name, target=scope.get(id), f=functions[id];
            const rhs=n.operator==='='?expr(n.right):expr({...n,type:'BinaryExpression',operator:n.operator[0]});
            if(!target && !f && id==='location' && n.operator==='=') return "MuNavigation::location()->put('href', "+rhs+")";
            if(target) return '('+target+' = '+rhs+')';
            if(f?.mutable) return graph+'::write('+f.moduleIndex+', '+rhs+')';
            fail(n);
            break;
        }
        case 'NewExpression':
            if(n.callee.type==='Identifier' && ['Blob','File'].includes(n.callee.name)) return 'MuUpload::'+n.callee.name.toLowerCase()+'('+args(n.arguments)+')';
            if(n.callee.type==='Identifier' && n.callee.name==='FormData') return 'new MuFormData('+args(n.arguments)+')';
            if(n.callee.type==='Identifier' && n.callee.name==='AbortController') return 'new MuAbortController()';
            if(n.callee.type==='Identifier' && n.callee.name==='EventTarget') return 'new MuEventTarget()';
            if(n.callee.type==='Identifier' && ['Event','SubmitEvent','CustomEvent','MouseEvent','KeyboardEvent','FocusEvent','InputEvent','WheelEvent'].includes(n.callee.name)) return 'MuEventTarget::event('+args(n.arguments)+')';
            if(n.callee.type==='Identifier' && classes.has(n.callee.name)) return '(new '+classes.get(n.callee.name).outputName+'('+args(n.arguments)+'))';
            if(n.callee.type==='Identifier' && ['Promise','Error','TypeError'].includes(n.callee.name))
                return 'new '+(n.callee.name==='Promise'?'MuPromise':n.callee.name)+'('+args(n.arguments)+')';
            fail(n);
            break;
        case 'CallExpression': {
            const c=n.callee;
            if(c.type==='Identifier' && !scope.has(c.name) && !Object.hasOwn(functions,c.name)) {
                if(c.name==='fetch') return 'MuNavigation::fetch('+args(n.arguments)+')';
                if(['requestAnimationFrame','cancelAnimationFrame','setTimeout','setInterval'].includes(c.name)) return 'MuEventLoop::'+c.name+'('+args(n.arguments)+')';
                if(['clearTimeout','clearInterval'].includes(c.name)) return 'MuEventLoop::cancel('+args(n.arguments)+')';
                if(c.name==='queueMicrotask') return 'MuPromise::enqueue('+args(n.arguments)+')';
            }
            if(c.type==='MemberExpression' && !c.computed) {
                const access=member(c);
                if (access?.call) return access.call(args(n.arguments));
                const op=c.property.name;
                if(c.object.name==='Promise' && !scope.has('Promise')) {
                    if(['all','any','race','allSettled'].includes(op)) return "MuPromise::combine('"+op+"', "+args(n.arguments)+')';
                    if(['resolve','reject'].includes(op)) return 'MuPromise::'+op+'('+args(n.arguments)+')';
                    fail(n);
                }
            }
            return "(MuScalar::checked("+expr(c)+", 'Closure'))("+args(n.arguments)+')';
        }
        default: fail(n);
        }
    }
    return closure(fn,true);
}

// Both the typed and annotated entry points select the same runtime for DOM calls.
export function UsesPhpRuntime(source) {
    return /\b(?:Promise\s*[.<(]|Symbol\s*\.\s*asyncIterator|(?:window|location|history|document)\s*[.=])/.test(source) ||
        /\b(?:fetch|File|Blob|elementFromPoint|elementsFromPoint|getBoundingClientRect|getClientRects|requestSubmit|submit|reset|checkValidity|reportValidity|setCustomValidity|focus|blur|click|FormData|SubmitEvent|setAttribute|getAttribute|removeAttribute|EventTarget|CustomEvent|MouseEvent|KeyboardEvent|InputEvent|WheelEvent|FocusEvent|Event|AbortController|addEventListener|removeEventListener|dispatchEvent|createElement|requestAnimationFrame|cancelAnimationFrame|setTimeout|clearTimeout|setInterval|clearInterval|queueMicrotask)\s*\(/.test(source);
}
