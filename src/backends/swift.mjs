const ABI = { double: 'Double', int: 'Int32', uint: 'UInt32', bool: 'Bool', void: 'Void' };
const binary = new Set(['+', '-', '*', '/', '%', '**', '&', '|', '^', '<<', '>>', '>>>', '<', '>', '<=', '>=', '==', '!=', '===', '!==']);
const math = new Set(['abs', 'floor', 'ceil', 'trunc', 'round', 'sign', 'sqrt', 'sin', 'cos', 'tan', 'atan2', 'pow', 'imul', 'min', 'max']);
const errorConstructors = new Set(['Error', 'RangeError', 'TypeError', 'ReferenceError', 'SyntaxError', 'URIError', 'EvalError']);
const methods = new Set(['exec', 'test', 'toString', 'charAt', 'charCodeAt', 'codePointAt', 'at', 'slice', 'substring', 'trim', 'trimStart', 'trimEnd', 'concat', 'repeat', 'indexOf', 'lastIndexOf', 'includes', 'startsWith', 'endsWith', 'match', 'matchAll', 'replace', 'search', 'split', 'push', 'pop', 'shift', 'unshift', 'splice', 'join', 'reverse', 'fill', 'get', 'set', 'has', 'add', 'delete', 'clear', 'keys', 'values', 'entries', 'hasOwnProperty']);
const splitTypes = text => {
    let depth = 0, current = ''; const result = [];
    for (const c of text) { if (c === '<') depth++; if (c === '>') depth--; if (c === ',' && !depth) { result.push(current); current = ''; } else current += c; }
    return [...result, current];
};
const shape = type => type.endsWith('[]') ? ['array', '', type.slice(0, -2)] : /^(List|Queue|Stack)<(.+)>$/.test(type) ? ['array', '', type.slice(type.indexOf('<') + 1, -1)] : /^Dictionary<.+>$/.test(type) ? ['dictionary', ...splitTypes(type.slice(11, -1))] : ['Map', 'Set'].includes(type) ? [type.toLowerCase(), 'value', 'value'] : null;

/** Direct, bounded Swift value, class-method and closure backend. Unsupported shapes fail before code emission. */
export function EmitSwift(node, { name, before, metadata, parameters, result, fail, context, raw }) {
    let serial = 0, functionScope = 0, closureDepth = 0;
    const captures = [];
    const classNames = new Set([context.className, ...(context.swiftInstanceTypes ?? [])].filter(Boolean));
    const fresh = () => 'mu_local_' + serial++;
    const scopes = [new Map()], controls = [];
    const quote = JSON.stringify;
    const checkType = (type, allowVoid = false) => {
        if (typeof type === 'string') type = type.replace(/\s+/g, '');
        const collection = typeof type === 'string' ? shape(type) : null;
        if (collection) {
            if (collection.length !== 3) fail('SWIFT_UNSUPPORTED_TYPE', type);
            if (collection[1]) checkType(collection[1]); checkType(collection[2]);
            if (collection[0] === 'dictionary' && !['string', 'double', 'int', 'uint'].includes(collection[1])) fail('SWIFT_UNSUPPORTED_KEY_TYPE', type);
        } else if (!['string', 'value'].includes(type) && !classNames.has(type) && (!Object.hasOwn(ABI, type) || (!allowVoid && type === 'void'))) fail('SWIFT_UNSUPPORTED_TYPE', type);
        return type;
    };
    result = checkType(result, true);
    parameters = parameters.map(p => ({ ...p, type: checkType(p.type) }));
    if (raw.size || Object.keys(metadata.casts).length || context.rustDynamicValues || context.static) fail('SWIFT_UNSUPPORTED_CONTEXT');
    const lookup = name => {
        for (let i = scopes.length - 1; i >= 0; i--) if (scopes[i].has(name)) return scopes[i].get(name);
        return null;
    };
    const declare = (id, kind, type, scope = scopes.at(-1)) => {
        if (id.type !== 'Identifier') fail('SWIFT_UNSUPPORTED_BINDING', id.type);
        if (scope.has(id.name)) {
            const old = scope.get(id.name);
            if (kind === 'var' && ['var', 'parameter'].includes(old.kind)) return old;
            fail('SWIFT_DUPLICATE_BINDING', id.name);
        }
        const cell = fresh();
        const v = { cell, name: cell + '.cellValue', depth: scopes.indexOf(scope), kind, type: checkType(type), ready: kind === 'var' || kind === 'parameter' };
        scope.set(id.name, v); return v;
    };
    const localType = id => metadata.types[id.name] ?? before(id) ?? 'double';
    const params = parameters.map((p, i) => {
        if (p.value) fail('SWIFT_PARAMETER_DEFAULT');
        return declare(node.params[i], 'parameter', p.type);
    });
    const hoist = n => {
        if (!n || typeof n !== 'object') return;
        if (n.type === 'FunctionDeclaration') fail('SWIFT_UNSUPPORTED_FUNCTION');
        if (['FunctionExpression', 'ArrowFunctionExpression'].includes(n.type)) return;
        if (n.type === 'VariableDeclaration' && n.kind === 'var') for (const d of n.declarations) declare(d.id, 'var', localType(d.id), scopes[functionScope]);
        for (const value of Object.values(n)) for (const child of Array.isArray(value) ? value : [value]) if (child?.type) hoist(child);
    };
    hoist(node.body);
    const read = id => {
        const v = lookup(id.name);
        if (!v) fail('SWIFT_UNKNOWN_IDENTIFIER', id.name);
        if (!v.ready && !captures.some(c => v.depth < c.depth)) fail('SWIFT_UNINITIALIZED_BINDING', id.name);
        for (const capture of captures) if (v.depth < capture.depth) capture.variables.add(v);
        return v;
    };
    const writable = id => {
        if (id.type !== 'Identifier') fail('SWIFT_UNSUPPORTED_ASSIGNMENT');
        const v = read(id); if (v.kind === 'const') fail('SWIFT_CONST_ASSIGNMENT', id.name); v.mutated = true; return v;
    };
    const checked = (s, v) => '(' + s + ').checked(' + quote(v.type) + ')';
    const blockExpression = s => '({ () -> MuScalar in ' + s + ' }())';
    const text = s => 'MuScalar.text([' + Array.from({ length: s.length }, (_, i) => s.charCodeAt(i)).join(',') + '])';
    const valueType = n => n.type === 'Identifier' ? lookup(n.name)?.type ?? 'value' : n.type === 'MemberExpression' && (n.computed || shape(valueType(n.object))?.[0] === 'dictionary') ? shape(valueType(n.object))?.[2] ?? 'value' : 'value';
    const privateKey = n => !n.computed && context.swiftPrivateNames?.[n.property?.name];
    const key = n => privateKey(n) ? text(privateKey(n)) : n.computed ? expr(n.property) : text(n.property.name);
    const getOp = n => privateKey(n) ? '.privateGet(' : '.get(';
    const putOp = n => privateKey(n) ? '.privatePut(' : '.put(';
    const args = (nodes, expected = 'value', offset = 0) => {
        if (!nodes.some(n => n.type === 'SpreadElement')) return '[' + nodes.map((n, i) => expr(n, i >= offset ? expected : 'value')).join(', ') + ']';
        const v = fresh(); return '({ () -> [MuScalar] in var ' + v + ': [MuScalar] = []; ' + nodes.map((n, i) => n.type === 'SpreadElement' ? v + ' += ' + expr(n.argument) + '.iterableValues();' : v + '.append(' + expr(n, i >= offset ? expected : 'value') + ');').join(' ') + ' return ' + v + ' }())';
    };
    const expr = (n, expected = 'value') => {
        switch (n.type) {
        case 'ThisExpression':
            if (!context.swiftReceiver && captures.every(c => c.arrow)) fail('SWIFT_THIS_CONTEXT');
            for (let i = captures.length - 1; i >= 0; i--) { if (!captures[i].arrow) break; captures[i].receiver = true; }
            return 'mu_this';
        case 'ArrowFunctionExpression': case 'FunctionExpression': return closure(n);
        case 'Literal':
            if (n.regex) {
                if (/[^gimsy]/.test(n.regex.flags)) fail('SWIFT_REGEXP_FLAGS');
                return 'MuScalar.regexp('+text(n.regex.pattern)+', '+text(n.regex.flags)+')';
            }
            if (n.value === null && !n.regex && !n.bigint) return 'MuScalar.null';
            if (typeof n.value === 'string') return text(n.value);
            if (typeof n.value === 'boolean') return 'MuScalar.boolean(' + n.value + ')';
            if (typeof n.value === 'number' && !n.regex && !n.bigint) return 'MuScalar.number(' + (Number.isFinite(n.value) ? String(n.value) : 'Double.infinity') + ')';
            fail('SWIFT_UNSUPPORTED_LITERAL'); break;
        case 'Identifier':
            if (!lookup(n.name) && classNames.has(n.name)) return 'Mu_' + n.name + '.Statics';
            if (!lookup(n.name) && ['NaN', 'Infinity', 'undefined'].includes(n.name)) return { NaN: 'MuScalar.number(Double.nan)', Infinity: 'MuScalar.number(Double.infinity)', undefined: 'MuScalar.undefined' }[n.name];
            return read(n).name;
        case 'BinaryExpression':
            if(n.operator==='in' && context.swiftPrivateNames?.[n.left.name])return expr(n.right)+'.privateHas('+text(context.swiftPrivateNames[n.left.name])+')';
            if (n.operator === 'instanceof') return 'MuScalar.instanceOf('+expr(n.left)+', '+expr(n.right)+')';
            if (!binary.has(n.operator)) fail('SWIFT_UNSUPPORTED_OPERATOR', n.operator);
            return 'MuScalar.binary(' + quote(n.operator) + ', ' + expr(n.left) + ', ' + expr(n.right) + ')';
        case 'UnaryExpression':
            if(n.operator==='typeof'&&n.argument.type==='Identifier'&&['Symbol','RegExp'].includes(n.argument.name)&&!lookup(n.argument.name))return text('function');
            if (n.operator === 'delete' && n.argument.type === 'MemberExpression') return expr(n.argument.object) + '.deleteProperty(' + key(n.argument) + ')';
            if (n.operator === 'typeof' && n.argument.type === 'Identifier' && !lookup(n.argument.name) && !classNames.has(n.argument.name) && !['NaN', 'Infinity', 'undefined'].includes(n.argument.name)) return text('undefined');
            if (!['+', '-', '!', '~', 'typeof'].includes(n.operator)) fail('SWIFT_UNSUPPORTED_OPERATOR', n.operator);
            return 'MuScalar.unary(' + quote(n.operator) + ', ' + expr(n.argument) + ')';
        case 'LogicalExpression': {
            if (!['&&', '||', '??'].includes(n.operator)) fail('SWIFT_UNSUPPORTED_OPERATOR');
            const v = fresh(), a = expr(n.left), b = expr(n.right);
            if (n.operator === '??') return blockExpression('let ' + v + ' = ' + a + '; if case .undefined = ' + v + ' { return ' + b + ' }; if case .null = ' + v + ' { return ' + b + ' }; return ' + v);
            return blockExpression('let ' + v + ' = ' + a + '; return ' + v + '.truth ? ' + (n.operator === '&&' ? b + ' : ' + v : v + ' : ' + b));
        }
        case 'ConditionalExpression': return '(' + expr(n.test) + '.truth ? ' + expr(n.consequent, expected) + ' : ' + expr(n.alternate, expected) + ')';
        case 'SequenceExpression': return blockExpression(n.expressions.map((e, i) => (i === n.expressions.length - 1 ? 'return ' : '_ = ') + expr(e)).join('; '));
        case 'AssignmentExpression': {
            if(n.left.type==='MemberExpression' && n.left.object.type==='Super') {
                if(!context.swiftBase || n.operator!=='=' && !binary.has(n.operator.slice(0,-1)))fail('SWIFT_UNSUPPORTED_ASSIGNMENT');
                const receiver=expr({type:'ThisExpression'}),base='Mu_'+context.swiftBase+(context.swiftStaticMember?'.Statics':'.Prototype'),k=fresh(),old=fresh();
                return blockExpression('let '+k+' = '+key(n.left)+'; '+(n.operator==='='?'':'let '+old+' = '+base+'.getWithReceiver('+k+', '+receiver+'); ')+'return '+base+'.putWithReceiver('+k+', '+(n.operator==='='?expr(n.right):'MuScalar.binary('+quote(n.operator.slice(0,-1))+', '+old+', '+expr(n.right)+')')+', '+receiver+')');
            }
            if (n.left.type === 'MemberExpression') {
                if (n.left.optional || n.operator !== '=' && !binary.has(n.operator.slice(0, -1))) fail('SWIFT_UNSUPPORTED_ASSIGNMENT');
                const owner = fresh(), k = fresh(), old = fresh();
                return blockExpression('let ' + owner + ' = ' + expr(n.left.object) + '; let ' + k + ' = ' + key(n.left) + '; ' + (n.operator === '=' ? '' : 'let ' + old + ' = ' + owner + getOp(n.left) + k + '); ') + 'return ' + owner + putOp(n.left) + k + ', ' + (n.operator === '=' ? expr(n.right, valueType(n.left)) : 'MuScalar.binary(' + quote(n.operator.slice(0, -1)) + ', ' + old + ', ' + expr(n.right) + ')') + ')');
            }
            const v = writable(n.left), old = fresh(), value = fresh();
            if (n.operator !== '=' && !binary.has(n.operator.slice(0, -1))) fail('SWIFT_UNSUPPORTED_OPERATOR', n.operator);
            const rhs = expr(n.right, v.type);
            return blockExpression((n.operator === '=' ? '' : 'let ' + old + ' = ' + v.name + '; ') + 'let ' + value + ' = ' + checked(n.operator === '=' ? rhs : 'MuScalar.binary(' + quote(n.operator.slice(0, -1)) + ', ' + old + ', ' + rhs + ')', v) + '; ' + v.name + ' = ' + value + '; return ' + value);
        }
        case 'UpdateExpression': {
            if(n.argument.type==='MemberExpression' && n.argument.object.type==='Super') {
                if(!context.swiftBase)fail('SWIFT_SUPER_CONTEXT');
                const receiver=expr({type:'ThisExpression'}),base='Mu_'+context.swiftBase+(context.swiftStaticMember?'.Statics':'.Prototype'),k=fresh(),old=fresh(),value=fresh();
                return blockExpression('let '+k+' = '+key(n.argument)+'; let '+old+' = MuScalar.unary("+", '+base+'.getWithReceiver('+k+', '+receiver+')); let '+value+' = '+base+'.putWithReceiver('+k+', MuScalar.binary('+quote(n.operator==='++'?'+':'-')+', '+old+', MuScalar.number(1)), '+receiver+'); return '+(n.prefix?value:old));
            }
            if (n.argument.type === 'MemberExpression') {
                const owner = fresh(), k = fresh(), old = fresh(), value = fresh();
                return blockExpression('let ' + owner + ' = ' + expr(n.argument.object) + '; let ' + k + ' = ' + key(n.argument) + '; let ' + old + ' = MuScalar.unary("+", ' + owner + getOp(n.argument) + k + ')); let ' + value + ' = ' + owner + putOp(n.argument) + k + ', MuScalar.binary(' + quote(n.operator === '++' ? '+' : '-') + ', ' + old + ', MuScalar.number(1))); return ' + (n.prefix ? value : old));
            }
            const v = writable(n.argument), old = fresh();
            return blockExpression('let ' + old + ' = MuScalar.unary("+", ' + v.name + '); ' + v.name + ' = ' + checked('MuScalar.binary(' + quote(n.operator === '++' ? '+' : '-') + ', ' + old + ', MuScalar.number(1))', v) + '; return ' + (n.prefix ? v.name : old));
        }
        case 'MemberExpression':
            if(!n.computed && n.object.type==='Identifier' && n.object.name==='Symbol' && !lookup('Symbol') && ['toPrimitive','iterator','hasInstance','toStringTag','isConcatSpreadable','split','match','matchAll','replace','search'].includes(n.property.name))return 'MuScalar.'+n.property.name+'Symbol';
            if (n.object.type === 'Super') { if (!context.swiftBase) fail('SWIFT_SUPER_CONTEXT'); return 'Mu_' + context.swiftBase + (context.swiftStaticMember ? '.Statics' : '.Prototype') + '.getWithReceiver(' + key(n) + ', ' + expr({type:'ThisExpression'}) + ')'; }
            if (!n.computed && !n.optional && n.object.name === 'Math' && !lookup('Math') && ['PI', 'E'].includes(n.property.name)) return 'MuScalar.number(' + (n.property.name === 'PI' ? 'Double.pi' : '2.718281828459045') + ')';
            if (n.optional) fail('SWIFT_UNSUPPORTED_MEMBER');
            return expr(n.object) + getOp(n) + key(n) + ')';
        case 'ArrayExpression': {
            const element = shape(expected)?.[2] ?? 'value';
            const items = n.elements.map(e => !e ? 'MuScalar.hole' : e.type === 'SpreadElement' ? null : expr(e, element));
            if (items.includes(null)) {
                const v = fresh(); return blockExpression('var ' + v + ': [MuScalar] = []; ' + n.elements.map((e, i) => items[i] === null ? v + ' += ' + expr(e.argument) + '.iterableValues();' : v + '.append(' + items[i] + ');').join(' ') + ' return MuScalar.array(' + v + ', ' + quote(element) + ')');
            }
            return 'MuScalar.array([' + items.join(', ') + '], ' + quote(element) + ')';
        }
        case 'ObjectExpression': {
            const collection = shape(expected) ?? ['dictionary', 'string', 'value'];
            if (collection[0] !== 'dictionary') fail('SWIFT_OBJECT_TYPE');
            const pairs = n.properties.map(p => {
                if (p.type !== 'Property' || p.kind !== 'init' || p.method || (!p.computed && (p.key.name ?? p.key.value) === '__proto__')) fail('SWIFT_OBJECT_PROPERTY');
                return '(' + (p.computed ? expr(p.key)+'.propertyKey()' : text(String(p.key.name ?? p.key.value))) + ', ' + expr(p.value, collection[2]) + ')';
            });
            return 'MuScalar.dictionary([' + pairs.join(', ') + '], ' + quote(collection[1]) + ', ' + quote(collection[2]) + ')';
        }
        case 'NewExpression':
            if (n.callee.type==='Identifier' && n.callee.name==='RegExp' && !lookup('RegExp')) {
                if(n.arguments.length>2 || n.arguments.some(a=>a.type==='SpreadElement'))fail('SWIFT_UNSUPPORTED_CONSTRUCTOR');
                return 'MuScalar.regexp('+[0,1].map(i=>n.arguments[i]?expr(n.arguments[i]):'.undefined').join(', ')+', true)';
            }
            if (n.callee.type === 'Identifier' && !lookup(n.callee.name) && classNames.has(n.callee.name)) return 'Mu_' + n.callee.name + '.New(' + args(n.arguments) + ')';
            if (n.callee.type !== 'Identifier' || lookup(n.callee.name) || !['Map', 'Set'].includes(n.callee.name) || n.arguments.length > 1 || n.arguments.some(a => a.type === 'SpreadElement')) fail('SWIFT_UNSUPPORTED_CONSTRUCTOR');
            return 'MuScalar.collection(' + quote(n.callee.name) + (n.arguments.length ? ', ' + expr(n.arguments[0]) : '') + ')';
        case 'CallExpression': {
            const c = n.callee;
            if(c.type==='Identifier' && c.name==='RegExp' && !lookup('RegExp')) {
                if(n.arguments.length>2 || n.arguments.some(a=>a.type==='SpreadElement'))fail('SWIFT_UNSUPPORTED_CALL');
                return 'MuScalar.regexp('+[0,1].map(i=>n.arguments[i]?expr(n.arguments[i]):'.undefined').join(', ')+', false)';
            }
            if(c.type==='MemberExpression'&&!c.computed&&c.property.name==='call'&&c.object.type==='MemberExpression'&&!c.object.computed&&c.object.property.name==='toString'&&c.object.object.type==='MemberExpression'&&!c.object.object.computed&&c.object.object.property.name==='prototype'&&c.object.object.object.name==='Object'&&!lookup('Object')){if(n.arguments.length!==1||n.arguments[0].type==='SpreadElement')fail('SWIFT_UNSUPPORTED_CALL');return expr(n.arguments[0])+'.objectTag()';}

            if(c.type==='Identifier'&&c.name==='Symbol'&&!lookup('Symbol')){if(n.arguments.length>1||n.arguments.some(a=>a.type==='SpreadElement'))fail('SWIFT_UNSUPPORTED_CALL');return 'MuScalar.symbol('+ (n.arguments.length?expr(n.arguments[0]):'.undefined')+')';}
            if (c.type === 'Super' || c.type === 'Identifier' && c.name === '__mu_swift_super_init' && context.swiftConstructor) { if (!context.swiftConstructor || !context.swiftBase) fail('SWIFT_SUPER_CONTEXT'); return blockExpression('_ = Mu_' + context.swiftBase + '.Initialize(' + expr({type:'ThisExpression'}) + ', ' + args(n.arguments) + '); Mu_'+context.className+'.Fields('+expr({type:'ThisExpression'})+'); return MuScalar.undefined'); }
            if (c.type === 'MemberExpression' && c.object.type === 'Super') { const receiver=expr({type:'ThisExpression'}); return expr(c) + '.call(' + receiver + ', ' + args(n.arguments) + ')'; }
            if (n.optional || c.optional) fail('SWIFT_UNSUPPORTED_CALL');
            if (c.type !== 'MemberExpression') return expr(c) + '.call(.undefined, ' + args(n.arguments) + ')';
            if(privateKey(c)){const owner=fresh(),method=fresh();return blockExpression('let '+owner+' = '+expr(c.object)+'; let '+method+' = '+owner+'.privateGet('+key(c)+'); return '+method+'.call('+owner+', '+args(n.arguments)+')');}
            if (c.computed && c.property.type === 'Literal' && typeof c.property.value === 'string' && (c.object.type === 'ArrayExpression' || shape(valueType(c.object)))) fail('SWIFT_UNSUPPORTED_CALL');
            if (c.computed) { const owner = fresh(), method = fresh(); return blockExpression('let ' + owner + ' = ' + expr(c.object) + '; let ' + method + ' = ' + owner + '.get(' + key(c) + '); return ' + method + '.call(' + owner + ', ' + args(n.arguments) + ')'); }
            const field = c.property.name;
            if (c.object.type === 'Identifier' && !lookup(c.object.name)) {
                if(c.object.name==='Symbol' && ['for','keyFor'].includes(field) && n.arguments.length===1 && n.arguments[0].type!=='SpreadElement')return 'MuScalar.'+(field==='for'?'registeredSymbol':'symbolKey')+'('+expr(n.arguments[0])+')';
                if(c.object.name==='Object' && field==='getOwnPropertySymbols' && n.arguments.length===1 && n.arguments[0].type!=='SpreadElement')return expr(n.arguments[0])+'.ownSymbols()';
                if (c.object.name === 'Math' && math.has(field)) return 'MuScalar.math(' + quote(field) + ', ' + args(n.arguments) + ')';
                if (c.object.name === 'String' && ['fromCharCode', 'fromCodePoint'].includes(field)) return 'MuScalar.fromCharCodes(' + args(n.arguments) + ', points: ' + (field === 'fromCodePoint') + ')';
                if (c.object.name === 'Array' && field === 'from' && n.arguments.length === 1 && n.arguments[0].type !== 'SpreadElement') return 'MuScalar.array(' + expr(n.arguments[0]) + '.arrayFromValues(), ' + quote(shape(expected)?.[2] ?? 'value') + ')';
                if (c.object.name === 'Array' && field === 'isArray' && n.arguments.length === 1 && n.arguments[0].type !== 'SpreadElement') return 'MuScalar.isArray(' + expr(n.arguments[0]) + ')';
                if (c.object.name === 'Object' && ['keys', 'values', 'entries'].includes(field) && n.arguments.length === 1 && n.arguments[0].type !== 'SpreadElement') return expr(n.arguments[0]) + '.objectKeys(' + quote(field) + ')';
                if (c.object.name === 'Object' && field === 'hasOwn' && n.arguments.length === 2 && !n.arguments.some(a => a.type === 'SpreadElement')) return 'MuScalar.boolean(' + expr(n.arguments[0]) + '.hasOwn(' + expr(n.arguments[1]) + '))';
            }
            if ((c.object.type === 'Literal' || c.object.type === 'ArrayExpression' || valueType(c.object) === 'string' || shape(valueType(c.object))) && !methods.has(field) && !['some','every','find','findIndex','map','filter','forEach'].includes(field)) fail('SWIFT_UNSUPPORTED_CALL');
            if (!methods.has(field) && !['some','every','find','findIndex','map','filter','forEach','call','bind'].includes(field)) { const owner = fresh(), method = fresh(); return blockExpression('let ' + owner + ' = ' + expr(c.object) + '; let ' + method + ' = ' + owner + '.get(' + key(c) + '); return ' + method + '.call(' + owner + ', ' + args(n.arguments) + ')'); }
            const element = shape(valueType(c.object))?.[2] ?? 'value';
            return expr(c.object) + '.method(' + quote(field) + ', ' + args(n.arguments, ['push', 'unshift', 'splice', 'fill'].includes(field) ? element : field === 'concat' ? valueType(c.object) : 'value', field === 'splice' ? 2 : 0) + ')';
        }
        default: fail('SWIFT_UNSUPPORTED_EXPRESSION', n.type);
        }
    };
    const prepare = nodes => {
        for (const n of nodes) if (n.type === 'VariableDeclaration' && n.kind !== 'var') for (const d of n.declarations) declare(d.id, n.kind, localType(d.id));
    };
    const declarations = scope => [...scope.values()].map(v => (v.rebind ? 'var ' : 'let ') + v.cell + ' = MuScalar.cell(' + (v.kind === 'var' ? '.undefined' : '') + ')\n').join('');
    const terminal = n => !!n && (['ReturnStatement', 'ThrowStatement', 'BreakStatement', 'ContinueStatement'].includes(n.type) ||
        (n.type === 'BlockStatement' && terminal(n.body.at(-1))) ||
        (n.type === 'IfStatement' && terminal(n.consequent) && terminal(n.alternate)));
    const block = nodes => {
        scopes.push(new Map()); prepare(nodes);
        const body = nodes.map(statement).join(''); const prefix = declarations(scopes.pop());
        return prefix + body;
    };
    const statement = n => {
        switch (n.type) {
        case 'BlockStatement': return 'do {\n' + block(n.body) + '}\n';
        case 'EmptyStatement': return '';
        case 'ExpressionStatement': return '_ = ' + expr(n.expression) + '\n';
        case 'VariableDeclaration': return n.declarations.map(d => {
            const v = n.kind === 'var' ? scopes[functionScope].get(d.id.name) : scopes.at(-1).get(d.id.name);
            if (!v) fail('SWIFT_UNSUPPORTED_BINDING');
            const value = d.init ? checked(expr(d.init, v.type), v) : null; v.ready = true;
            if (value) v.mutated = true;
            return value ? v.name + ' = ' + value + '\n' : n.kind === 'var' ? '' : v.name + ' = MuScalar.undefined\n';
        }).join('');
        case 'ReturnStatement':
            if (result === 'void') return (n.argument ? '_ = ' + expr(n.argument) + '\n' : '') + (context.swiftInternal || closureDepth ? 'return MuScalar.undefined\n' : 'return\n');
            if (!n.argument) { if (closureDepth) return 'return MuScalar.undefined\n'; fail('SWIFT_MISSING_RETURN_VALUE'); }
            return 'return ' + checked(expr(n.argument, result), { type: result }) + '\n';
        case 'ThrowStatement': {
            const value = n.argument;
            if (['NewExpression', 'CallExpression'].includes(value.type) && value.callee.type === 'Identifier'
                && errorConstructors.has(value.callee.name) && !lookup(value.callee.name) && !classNames.has(value.callee.name)) {
                if (value.optional || value.arguments.length > 1 || value.arguments.some(a => a.type === 'SpreadElement')) fail('SWIFT_UNSUPPORTED_THROW');
                return 'MuScalar.throwError(' + quote(value.callee.name) + ', ' + (value.arguments[0] ? expr(value.arguments[0]) : 'MuScalar.undefined') + ')\n';
            }
            return 'MuScalar.throwValue(' + expr(value) + ')\n';
        }
        case 'ForOfStatement': {
            if (n.await || n.left.type !== 'VariableDeclaration' || n.left.declarations.length !== 1 || n.left.declarations[0].init) fail('SWIFT_FOR_OF_BINDING');
            const iterable = expr(n.right), iterator = fresh(), item = fresh(), label = fresh();
            scopes.push(new Map());
            const d = n.left.declarations[0]; const v = n.left.kind === 'var' ? scopes[functionScope].get(d.id.name) : declare(d.id, n.left.kind, localType(d.id));
            if (!v) fail('SWIFT_FOR_OF_BINDING'); v.ready = true; v.mutated = true;
            controls.push({ label, loop: true, tail: '' }); const body = statement(n.body); controls.pop();
            const iterationScope = scopes.pop(); const prefix = n.left.kind === 'var' ? '' : declarations(iterationScope);
            return 'do {\nlet ' + iterator + ' = ' + iterable + '.makeIterator()\ndefer { '+iterator+'.close() }\n' + label + ': while let ' + item + ' = ' + iterator + '.next() {\n' + prefix + v.name + ' = ' + checked(item, v) + '\n' + body + '}\n}\n';
        }
        case 'IfStatement': return 'if ' + expr(n.test) + '.truth {\n' + statement(n.consequent) + '}' + (n.alternate ? ' else {\n' + statement(n.alternate) + '}' : '') + '\n';
        case 'WhileStatement': case 'DoWhileStatement': case 'ForStatement': {
            scopes.push(new Map());
            if (n.init?.type === 'VariableDeclaration' && n.init.kind !== 'var') prepare([n.init]);
            const init = n.init ? n.init.type === 'VariableDeclaration' ? statement(n.init) : '_ = ' + expr(n.init) + '\n' : '';
            const label = fresh(), test = n.test ? expr(n.test) + '.truth' : 'true';
            const iterationBindings = n.type === 'ForStatement' && n.init?.kind === 'let' ? [...scopes.at(-1).values()] : [];
            for (const binding of iterationBindings) binding.rebind = true;
            const copyIteration = iterationBindings.map(v => v.cell + ' = MuScalar.cell(' + v.name + ')\n').join('');
            const tail = copyIteration + (n.type === 'DoWhileStatement' ? 'if !(' + test + ') { break ' + label + ' }\n' : n.update ? '_ = ' + expr(n.update) + '\n' : '');
            controls.push({ label, loop: true, tail }); const body = statement(n.body); controls.pop();
            const prefix = declarations(scopes.pop());
            return 'do {\n' + prefix + init + copyIteration + label + ': while ' + (n.type === 'DoWhileStatement' ? 'true' : test) + ' {\n' + body + tail + '}\n}\n';
        }
        case 'BreakStatement': case 'ContinueStatement': {
            if (n.label) fail('SWIFT_UNSUPPORTED_LABEL');
            const c = n.type === 'BreakStatement' ? controls.at(-1) : controls.findLast(c => c.loop);
            if (!c) fail('SWIFT_INVALID_CONTROL');
            return (n.type === 'ContinueStatement' ? c.tail + 'continue ' : 'break ') + c.label + '\n';
        }
        case 'SwitchStatement': {
            const label = fresh(), value = fresh(), index = fresh(); let fallback = -1;
            let select = 'let ' + value + ' = ' + expr(n.discriminant) + '\nvar ' + index + ' = -1\n';
            scopes.push(new Map()); prepare(n.cases.flatMap(c => c.consequent));
            for (const [i, c] of n.cases.entries()) {
                if (!c.test) { fallback = i; continue; }
                select += 'if ' + index + ' == -1 && MuScalar.equal(' + value + ', ' + expr(c.test) + ', strict: true) { ' + index + ' = ' + i + ' }\n';
            }
            if (fallback >= 0) select += 'if ' + index + ' == -1 { ' + index + ' = ' + fallback + ' }\n';
            controls.push({ label, loop: false });
            const cases = n.cases.map((c, i) => 'case ' + i + ':\n' + c.consequent.map(statement).join('') + (terminal(c.consequent.at(-1)) ? '' : i + 1 < n.cases.length ? 'fallthrough\n' : 'break\n')).join('');
            controls.pop(); const prefix = declarations(scopes.pop());
            return 'do {\n' + prefix + select + label + ': switch ' + index + ' {\n' + cases + 'default: break\n}\n}\n';
        }
        default: fail('SWIFT_UNSUPPORTED_STATEMENT', n.type);
        }
    };
    const closure = n => {
        if (n.async || n.generator || n.id || n.params.some(p => p.type !== 'Identifier')) fail('SWIFT_UNSUPPORTED_CLOSURE');
        const savedResult = result, savedScope = functionScope, savedControls = controls.splice(0);
        const frame = { depth: scopes.length, variables: new Set(), arrow: n.type === 'ArrowFunctionExpression', receiver: false };
        scopes.push(new Map()); functionScope = scopes.length - 1; captures.push(frame); closureDepth++; result = 'value';
        const parameters = n.params.map(p => declare(p, 'parameter', before(p) ?? 'value'));
        const nodes = n.body.type === 'BlockStatement' ? n.body.body : [{ type: 'ReturnStatement', argument: n.body }];
        hoist(n.body); prepare(nodes);
        const body = nodes.map(statement).join('');
        const prefix = [...scopes[functionScope].values()].map(v => { const i = parameters.indexOf(v); return 'let ' + v.cell + ' = MuScalar.cell(' + (i < 0 ? (v.kind === 'var' ? '.undefined' : '') : 'MuScalar.arg(mu_args,' + i + ').checked(' + quote(v.type) + ')') + ')\n'; }).join('');
        scopes.pop(); captures.pop(); closureDepth--; result = savedResult; functionScope = savedScope; controls.push(...savedControls);
        const captured = [...frame.variables];
        return 'MuScalar.function([' + captured.map(v => v.cell).concat(frame.receiver ? ['mu_this'] : []).join(',') + ']) { mu_env, mu_this, mu_args in\n' + captured.map((v,i) => 'let ' + v.cell + ' = mu_env[' + i + ']\n').join('') + (frame.receiver ? 'let mu_this = mu_env[' + captured.length + ']\n' : '') + prefix + body + (terminal(nodes.at(-1)) ? '' : 'return MuScalar.undefined\n') + '}';
    };
    // Lexical declarations share the function scope with parameters and var bindings.
    prepare(node.body.body);
    const body = node.body.body.map(statement).join('');
    const prefix = [...scopes[functionScope].values()].map(v => {
        const index = params.indexOf(v);
        return 'let ' + v.cell + ' = MuScalar.cell(' + (index < 0 ? (v.kind === 'var' ? '.undefined' : '') : 'mu_arg_' + index) + ')\n';
    }).join('');
    if (context.swiftInternal) return 'fileprivate func ' + name + '(_ mu_this: MuScalar, _ mu_args: [MuScalar]) -> MuScalar {\n' + parameters.map((p,i) => 'let mu_arg_' + i + ' = MuScalar.arg(mu_args,' + i + ').checked(' + quote(p.type) + ')\n').join('') + prefix + body + (terminal(node.body) ? '' : result === 'void' ? 'return MuScalar.undefined\n' : 'fatalError("Missing return")\n') + '}\n';
    const signature = parameters.map((p, i) => '_ mu_input_' + i + ': ' + (ABI[p.type] ?? 'MuScalar')).join(', ');
    const internalParams = parameters.map((p, i) => '_ mu_arg_' + i + ': MuScalar').join(', ');
    const argumentsText = parameters.map((p, i) => !ABI[p.type] ? 'mu_input_' + i + '.checked(' + quote(p.type) + ')' : 'MuScalar.' + (p.type === 'bool' ? 'boolean(mu_input_' + i + ')' : 'number(Double(mu_input_' + i + '))')).join(', ');
    const call = '__mu_swift_' + name + '(' + argumentsText + ')';
    const output = result === 'void' ? call : result === 'bool' ? 'return ' + call + '.truth' : 'return ' + (!ABI[result] ? call : result === 'double' ? call + '.number' : ABI[result] + '(' + call + '.number)');
    return 'public func mu_' + name + '(' + signature + ') -> ' + (ABI[result] ?? 'MuScalar') + ' {\n' + output + '\n}\nprivate func __mu_swift_' + name + '(' + internalParams + ') -> ' + (result === 'void' ? 'Void' : 'MuScalar') + ' {\n' + prefix + body + (result === 'void' || terminal(node.body) ? '' : 'fatalError("Missing scalar return")\n') + '}\n';
}
