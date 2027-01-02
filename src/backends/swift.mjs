const ABI = { double: 'Double', int: 'Int32', uint: 'UInt32', bool: 'Bool', void: 'Void' };
const binary = new Set(['+', '-', '*', '/', '%', '**', '&', '|', '^', '<<', '>>', '>>>', '<', '>', '<=', '>=', '==', '!=', '===', '!==']);
const math = new Set(['abs', 'floor', 'ceil', 'trunc', 'round', 'sign', 'sqrt', 'sin', 'cos', 'tan', 'atan2', 'pow', 'imul', 'min', 'max']);
export const errorConstructors = new Set(['Error', 'RangeError', 'TypeError', 'ReferenceError', 'SyntaxError', 'URIError', 'EvalError', 'AggregateError']);
const objectOps = new Set(['getPrototypeOf','setPrototypeOf','getOwnPropertyDescriptor','defineProperty','isExtensible','preventExtensions']);
const objectOnly = new Set(['create','defineProperties','getOwnPropertyDescriptors','getOwnPropertyNames','assign','freeze','seal','isFrozen','isSealed']);
const reflectOnly = new Set(['get','set','deleteProperty','has','ownKeys']);
const methods = new Set(['exec', 'test', 'toString', 'charAt', 'charCodeAt', 'codePointAt', 'at', 'slice', 'substring', 'trim', 'trimStart', 'trimEnd', 'concat', 'repeat', 'indexOf', 'lastIndexOf', 'includes', 'startsWith', 'endsWith', 'match', 'matchAll', 'replace', 'search', 'split', 'push', 'pop', 'shift', 'unshift', 'splice', 'join', 'reverse', 'fill', 'get', 'set', 'has', 'add', 'delete', 'clear', 'keys', 'values', 'entries', 'hasOwnProperty', 'propertyIsEnumerable', 'isPrototypeOf']);
const splitTypes = text => {
    let depth = 0, current = ''; const result = [];
    for (const c of text) { if (c === '<') depth++; if (c === '>') depth--; if (c === ',' && !depth) { result.push(current); current = ''; } else current += c; }
    return [...result, current];
};
const shape = type => type.endsWith('[]') ? ['array', '', type.slice(0, -2)] : /^(List|Queue|Stack)<(.+)>$/.test(type) ? ['array', '', type.slice(type.indexOf('<') + 1, -1)] : /^Dictionary<.+>$/.test(type) ? ['dictionary', ...splitTypes(type.slice(11, -1))] : ['Map', 'Set'].includes(type) ? [type.toLowerCase(), 'value', 'value'] : null;

/** Direct, bounded Swift value, class-method and closure backend. Unsupported shapes fail before code emission. */
export function EmitSwift(node, { name, before, metadata, parameters, result, fail, context, raw }) {
    let serial = 0, functionScope = 0, closureDepth = 0, completionDepth = 0;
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
    const reservePattern = (pattern, kind, scope = scopes.at(-1)) => {
        const reserve = p => {
            if (!p) return;
            switch (p.type) {
            case 'Identifier': declare(p, kind, 'value', scope); break;
            case 'AssignmentPattern': reserve(p.left); break;
            case 'ArrayPattern': for (const item of p.elements) reserve(item); break;
            case 'RestElement': reserve(p.argument); break;
            case 'ObjectPattern':
                for (const property of p.properties) {
                    reserve(property.type === 'RestElement' ? property.argument : property.value);
                }
                break;
            default: fail('SWIFT_UNSUPPORTED_BINDING', p.type);
            }
        };
        reserve(pattern);
    };
    const hoist = n => {
        if (!n || typeof n !== 'object') return;
        if (n.type === 'FunctionDeclaration') fail('SWIFT_UNSUPPORTED_FUNCTION');
        if (['FunctionExpression', 'ArrowFunctionExpression'].includes(n.type)) return;
        if (n.type === 'VariableDeclaration' && n.kind === 'var') for (const d of n.declarations) d.id.type === 'Identifier' ? declare(d.id, 'var', localType(d.id), scopes[functionScope]) : reservePattern(d.id, 'var', scopes[functionScope]);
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
    const blockExpression = s => '(try { () throws -> MuScalar in ' + s.replaceAll(';', '; try MuJS.check();') + ' }())';
    const text = s => 'MuScalar.text([' + Array.from({ length: s.length }, (_, i) => s.charCodeAt(i)).join(',') + '])';
    const valueType = n => n.type === 'Identifier' ? lookup(n.name)?.type ?? 'value' : n.type === 'MemberExpression' && (n.computed || shape(valueType(n.object))?.[0] === 'dictionary') ? shape(valueType(n.object))?.[2] ?? 'value' : 'value';
    const privateKey = n => !n.computed && Object.hasOwn(context.swiftPrivateNames ?? {}, n.property?.name) && context.swiftPrivateNames[n.property.name];
    const key = n => privateKey(n) ? text(privateKey(n)) : n.computed ? expr(n.property) : text(n.property.name);
    const superBase = () => '(try Mu_' + context.className + (context.swiftStaticMember ? '.Statics' : '.Prototype') + '.superBase())';
    const getOp = n => privateKey(n) ? '.privateGet(' : '.get(';
    const putOp = n => privateKey(n) ? '.privatePut(' : '.put(';
    const args = (nodes, expected = 'value', offset = 0) => {
        if (!nodes.some(n => n.type === 'SpreadElement')) return '[' + nodes.map((n, i) => expr(n, i >= offset ? expected : 'value')).join(', ') + ']';
        const v = fresh(); return '(try { () throws -> [MuScalar] in var ' + v + ': [MuScalar] = []; ' + nodes.map((n, i) => n.type === 'SpreadElement' ? v + ' += ' + expr(n.argument) + '.iterableValues();' : v + '.append(' + expr(n, i >= offset ? expected : 'value') + ');').join(' ') + ' return ' + v + ' }())';
    };
    const scopedValue = code => '(try { () throws -> MuScalar in\n' + code + '\n}())';
    // Exit the whole chain at the optional boundary, before evaluating keys or arguments.
    const chain = (node, deleting = false) => {
        const steps = [];
        let root = node;
        while (root.type === 'MemberExpression' || root.type === 'CallExpression') {
            steps.unshift(root);
            root = root.object ?? root.callee;
        }
        let current = fresh(), receiver = '.undefined';
        let code = 'let ' + current + ' = ' + expr(root) + '\n';
        const stop = deleting ? '.boolean(true)' : '.undefined';
        for (let i = 0; i < steps.length; ++i) {
            const step = steps[i], next = steps[i+1], out = fresh();
            if (step.optional) code += 'if ' + current + '.isNullish { return ' + stop + ' }\n';
            if (step.type === 'MemberExpression') {
                receiver = current;
                if (deleting && !next) return scopedValue(code + 'return ' + receiver + '.deleteProperty(' + key(step) + ')');
                const name = step.computed ? step.property.value : step.property.name;
                if (next?.type === 'CallExpression' && typeof name === 'string' && !privateKey(step)
                    && (methods.has(name) || ['some','every','find','findIndex','map','filter','forEach','call','bind'].includes(name))) {
                    code += 'let ' + out + ' = try MuJS.evaluate { ' + receiver + '.methodValue(' + quote(name) + ') }\n';
                } else code += 'let ' + out + ' = try MuJS.evaluate { ' + receiver + getOp(step) + key(step) + ') }\n';
            } else {
                code += 'let ' + out + ' = try MuJS.evaluate { ' + current + '.call(' + receiver + ', ' + args(step.arguments) + ') }\n';
                receiver = '.undefined';
            }
            current = out;
        }
        return scopedValue(code + 'return ' + (deleting ? stop : current));
    };
    const logicalAssignment = n => {
        const old = fresh(), rhs = fresh();
        let code, write, expected = 'value';
        if (n.left.type === 'Identifier') {
            const v = read(n.left);
            expected = v.type;
            code = 'let ' + old + ' = ' + v.name + '\n';
            write = v.kind === 'const' ? 'try MuScalar.throwError("TypeError", ' + text('Assignment to constant variable') + ')' : v.name + ' = ' + checked(rhs, v);
        } else if (n.left.type === 'MemberExpression') {
            const target = n.left, owner = fresh(), k = fresh(), parent = target.object.type === 'Super';
            if (parent && !context.swiftBase) fail('SWIFT_SUPER_CONTEXT');
            const receiver = parent ? expr({type:'ThisExpression'}) : owner;
            expected = valueType(target);
            code = 'let ' + owner + ' = ' + (parent ? superBase() : expr(target.object)) + '\n' +
                'let ' + k + ' = ' + key(target) + '\n' +
                'let ' + old + ' = try MuJS.evaluate { ' + owner + (parent ? '.getWithReceiver(' + k + ', ' + receiver : getOp(target) + k) + ') }\n';
            write = '_ = ' + owner + (parent ? '.putWithReceiver(' + k + ', ' + rhs + ', ' + receiver : putOp(target) + k + ', ' + rhs) + ')';
        } else fail('SWIFT_UNSUPPORTED_ASSIGNMENT');
        const skip = n.operator === '??=' ? '!' + old + '.isNullish' : (n.operator === '&&=' ? '!' : '') + old + '.truth';
        return scopedValue(code + 'if ' + skip + ' { return ' + old + ' }\nlet ' + rhs + ' = ' + expr(n.right,expected) + '\n' + write + '\nreturn ' + rhs);
    };
    const expr = (n, expected = 'value') => {
        const code = expression(n, expected);
        return ['Literal', 'ThisExpression', 'FunctionExpression', 'ArrowFunctionExpression'].includes(n.type) || n.type === 'Identifier' && !classNames.has(n.name) ? code : '(try MuJS.evaluate { ' + code + ' })';
    };
    const expression = (n, expected = 'value') => {
        if (['NewExpression', 'CallExpression'].includes(n.type) && n.callee.type === 'Identifier' && errorConstructors.has(n.callee.name) && !lookup(n.callee.name) && !classNames.has(n.callee.name)) {
            if (n.optional) fail('SWIFT_UNSUPPORTED_THROW');
            if (n.callee.name === 'AggregateError' || n.arguments.length > 1 || n.arguments[0]?.type === 'SpreadElement')
                return 'MuScalar.constructError(' + quote(n.callee.name) + ', ' + args(n.arguments) + ')';
            return 'MuScalar.error(' + quote(n.callee.name) + ', ' + (n.arguments[0] ? expr(n.arguments[0]) : 'MuScalar.undefined') + ')';
        }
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
            if (!lookup(n.name) && errorConstructors.has(n.name)) return 'MuScalar.intrinsic(' + quote(n.name) + ')';
            return read(n).name;
        case 'BinaryExpression':
            if(n.operator==='in' && Object.hasOwn(context.swiftPrivateNames ?? {}, n.left.name))return expr(n.right)+'.privateHas('+text(context.swiftPrivateNames[n.left.name])+')';
            if (n.operator === 'in') {
                const k = fresh(), owner = fresh();
                return blockExpression('let ' + k + ' = ' + expr(n.left) + '; let ' + owner + ' = ' + expr(n.right) + '; return MuScalar.boolean(' + owner + '.hasProperty(' + k + '.propertyKey()))');
            }
            if (n.operator === 'instanceof' && n.right.type === 'Identifier' && ['Object','Function'].includes(n.right.name) && !lookup(n.right.name) && !classNames.has(n.right.name))
                return 'MuScalar.boolean(MuScalar.intrinsic(' + quote(n.right.name + '.prototype') + ').isPrototypeOfValue(' + expr(n.left) + '))';
            if (n.operator === 'instanceof') return 'MuScalar.instanceOf('+expr(n.left)+', '+expr(n.right)+')';
            if (!binary.has(n.operator)) fail('SWIFT_UNSUPPORTED_OPERATOR', n.operator);
            return 'MuScalar.binary(' + quote(n.operator) + ', ' + expr(n.left) + ', ' + expr(n.right) + ')';
        case 'ChainExpression': return chain(n.expression);
        case 'UnaryExpression':
            if (n.operator === 'delete' && n.argument.type === 'ChainExpression') return chain(n.argument.expression,true);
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
            if (['??=', '&&=', '||='].includes(n.operator)) return logicalAssignment(n);
            if (['ObjectPattern','ArrayPattern'].includes(n.left.type)) {
                const rhs = fresh();
                return scopedValue('let ' + rhs + ' = ' + expr(n.right) + '\n' + bindPattern(n.left,rhs,true) + 'return ' + rhs);
            }
            if(n.left.type==='MemberExpression' && n.left.object.type==='Super') {
                if(!context.swiftBase || n.operator!=='=' && !binary.has(n.operator.slice(0,-1)))fail('SWIFT_UNSUPPORTED_ASSIGNMENT');
                const receiver=expr({type:'ThisExpression'}),base=superBase(),k=fresh(),old=fresh();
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
                const receiver=expr({type:'ThisExpression'}),base=superBase(),k=fresh(),old=fresh(),value=fresh();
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
            if (!n.computed && n.property.name === 'prototype' && ['Object','Function'].includes(n.object.name) && !lookup(n.object.name))
                return 'MuScalar.intrinsic(' + quote(n.object.name + '.prototype') + ')';
            if (n.object.type === 'Super') { if (!context.swiftBase) fail('SWIFT_SUPER_CONTEXT'); return superBase() + '.getWithReceiver(' + key(n) + ', ' + expr({type:'ThisExpression'}) + ')'; }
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
            if (n.properties.some(p => p.type === 'SpreadElement' || p.kind !== 'init')) {
                const copy = fresh();
                let code = 'let ' + copy + ' = MuScalar.dictionary([], ' + quote(collection[1]) + ', ' + quote(collection[2]) + ')\n';
                for (const p of n.properties) {
                    if (p.type === 'SpreadElement') code += 'try ' + copy + '.copyProperties(' + expr(p.argument) + ', assign: false)\n';
                    else {
                        if (!p.computed && (p.key.name ?? p.key.value) === '__proto__') fail('SWIFT_OBJECT_PROPERTY');
                        const k = p.computed ? 'try MuJS.evaluate { ' + expr(p.key) + '.propertyKey() }' : text(String(p.key.name ?? p.key.value));
                        code += 'try ' + copy + '.literalProperty(' + k + ', ' + quote(p.kind) + ', ' + expr(p.value,collection[2]) + ')\n';
                    }
                }
                return scopedValue(code + 'return ' + copy);
            }
            const pairs = n.properties.map(p => {
                if (p.type !== 'Property' || p.kind !== 'init' || (!p.computed && (p.key.name ?? p.key.value) === '__proto__')) fail('SWIFT_OBJECT_PROPERTY');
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
            if (c.type === 'Identifier' && !lookup(c.name) && context.swiftFunctions?.[c.name]) {
                const signature = context.swiftFunctions[c.name];
                if (signature.result === 'void' || signature.parameters.length !== n.arguments.length ||
                    n.arguments.some(a => a.type === 'SpreadElement')) fail('SWIFT_UNSUPPORTED_CALL', c.name);
                return '(try __mu_swift_' + c.name + '(' + n.arguments.map(expr).join(', ') + '))';
            }
            if (c.type === 'Identifier' && c.name === 'String' && !lookup('String') && n.arguments.length === 1 && n.arguments[0].type !== 'SpreadElement')
                return 'try ' + expr(n.arguments[0]) + '.asJSString()';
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
                const reflect = c.object.name === 'Reflect';
                if ((reflect || c.object.name === 'Object') && (objectOps.has(field) || (reflect ? reflectOnly : objectOnly).has(field)))
                    return 'try MuScalar.objectOperation(' + quote(field) + ', ' + args(n.arguments) + ', ' + reflect + ')';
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
        for (const n of nodes) if (n.type === 'VariableDeclaration' && n.kind !== 'var') for (const d of n.declarations) d.id.type === 'Identifier' ? declare(d.id, n.kind, localType(d.id)) : reservePattern(d.id, n.kind);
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
    // Declare the complete pattern before resolving keys and defaults. Each
    // value is read once and the binding cells outlive iterator cleanup.
    const bindPattern = (pattern, source, assignment = false) => {
        const bind = (p, value) => {
            if (p.type === 'Identifier') {
                const v = assignment ? writable(p) : lookup(p.name);
                v.ready = true;
                return v.name + ' = ' + (assignment ? checked(value,v) : value) + '\n';
            }
            if (assignment && p.type === 'MemberExpression') {
                const item = fresh();
                return 'let ' + item + ' = ' + value + '\n_ = ' + expr(p.object) + putOp(p) + key(p) + ', ' + item + ')\ntry MuJS.check()\n';
            }
            const temp = fresh();
            let code = 'let ' + temp + ' = ' + value + '\n';
            if (p.type === 'AssignmentPattern') {
                const selected = fresh();
                code += 'let ' + selected + ': MuScalar\nif case .undefined = ' + temp +
                    ' { ' + selected + ' = ' + expr(p.right) + ' } else { ' + selected + ' = ' + temp + ' }\n';
                return code + bind(p.left, selected);
            }
            if (p.type === 'ObjectPattern') {
                code += 'try ' + temp + '.requireCatchObject()\n';
                const excluded = [];
                for (const property of p.properties) {
                    if (property.type === 'RestElement') {
                        code += bind(property.argument, 'try ' + temp + '.catchRestObject([' + excluded.join(', ') + '])');
                        continue;
                    }
                    const k = property.computed ? expr(property.key) : property.key.type === 'Identifier'
                        ? text(property.key.name) : text(String(property.key.value));
                    const resolved = property.computed ? fresh() : k;
                    if (property.computed) code += 'let ' + resolved + ' = try MuJS.evaluate { ' + k + '.propertyKey() }\n';
                    excluded.push(resolved);
                    code += bind(property.value, 'try ' + temp + '.catchProperty(' + resolved + ')');
                }
                return code;
            }
            const iterator = fresh();
            code += 'try ' + temp + '.withCatchIterator { ' + iterator + ' in\n';
            for (const item of p.elements) {
                if (!item) code += '_ = try ' + iterator + '.catchNext(discard: true)\n';
                else if (item.type === 'RestElement') code += bind(item.argument, 'try ' + iterator + '.catchRest()');
                else code += bind(item, 'try ' + iterator + '.catchNext()');
            }
            return code + '}\n';
        };
        return bind(pattern, source);
    };
    const catchBindings = pattern => {
        if (!pattern) return '';
        reservePattern(pattern,'catch');
        return declarations(scopes.at(-1)) + bindPattern(pattern,'mu_exception.value');
    };
    const statement = n => emitStatement(n, []);
    const emitStatement = (n, labels) => {
        switch (n.type) {
        case 'LabeledStatement': {
            const names = [n.label.name];
            let target = n.body;
            while (target.type === 'LabeledStatement') {
                names.push(target.label.name);
                target = target.body;
            }
            if (['WhileStatement','DoWhileStatement','ForStatement','ForOfStatement','SwitchStatement'].includes(target.type))
                return emitStatement(target, names);
            const label = fresh();
            controls.push({ label, labels:names, namedOnly:true, loop:false, depth:completionDepth });
            const body = statement(target);
            controls.pop();
            return label + ': do {\n' + body + '}\n';
        }
        case 'BlockStatement': return 'do {\n' + block(n.body) + '}\n';
        case 'EmptyStatement': return '';
        case 'ExpressionStatement': return '_ = ' + expr(n.expression) + '\n';
        case 'VariableDeclaration': return n.declarations.map(d => {
            if (d.id.type !== 'Identifier') return bindPattern(d.id,expr(d.init));
            const v = n.kind === 'var' ? (lookup(d.id.name)?.kind === 'catch' ? lookup(d.id.name) : scopes[functionScope].get(d.id.name)) : scopes.at(-1).get(d.id.name);
            if (!v) fail('SWIFT_UNSUPPORTED_BINDING');
            const value = d.init ? checked(expr(d.init, v.type), v) : null; v.ready = true;
            if (value) v.mutated = true;
            return value ? v.name + ' = ' + value + '\n' : n.kind === 'var' ? '' : v.name + ' = MuScalar.undefined\n';
        }).join('');
        case 'TryStatement': {
            const completion = fresh();
            const capture = (body, prefix = '') => { completionDepth++; const code = prefix + statement(body); completionDepth--; return 'MuJSCompletion.capture {\n' + code + (terminal(body) ? '' : 'return .normal\n') + '}'; };
            let code = 'do {\nvar ' + completion + ' = ' + capture(n.block) + '\n';
            if (n.handler) {
                scopes.push(new Map());
                const binding = catchBindings(n.handler.param);
                code += 'if case .thrown(let mu_exception) = ' + completion + ' {\n' + completion + ' = ' + capture(n.handler.body, binding) + '\n}\n';
                scopes.pop();
            }
            if (n.finalizer) { const final = fresh(); code += 'let ' + final + ' = ' + capture(n.finalizer) + '\nif case .normal = ' + final + ' {} else { ' + completion + ' = ' + final + ' }\n'; }
            code += 'switch ' + completion + ' {\ncase .normal: break\ncase .thrown(let error): throw error\ncase .returned(let value): ' + (completionDepth ? 'return .returned(value)' : result === 'void' ? (context.swiftInternal || closureDepth ? 'return MuScalar.undefined' : 'return') : 'return value') + '\n';
            for (const kind of ['breaking', 'continuing']) {
                code += 'case .' + kind + '(let target):\n';
                const eligible = controls.filter(c => kind === 'breaking' || c.loop);
                for (const c of eligible) code += 'if target == ' + quote(c.label) + ' { ' + (c.depth < completionDepth ? 'return .' + kind + '(target)' : kind === 'breaking' ? 'break ' + c.label : c.tail + 'continue ' + c.label) + ' }\n';
                code += 'preconditionFailure("Invalid completion target")\n';
            }
            return code + '}\n}\n';
        }
        case 'ReturnStatement':
            if (!n.argument && result !== 'void' && !closureDepth) fail('SWIFT_MISSING_RETURN_VALUE');
            if (completionDepth) return 'return .returned(' + (result === 'void' ? (n.argument ? blockExpression('_ = ' + expr(n.argument) + '; return MuScalar.undefined') : 'MuScalar.undefined') : n.argument ? checked(expr(n.argument, result), { type: result }) : 'MuScalar.undefined') + ')\n';
            if (result === 'void') return (n.argument ? '_ = ' + expr(n.argument) + '\n' : '') + (context.swiftInternal || closureDepth ? 'return MuScalar.undefined\n' : 'return\n');
            if (!n.argument) { if (closureDepth) return 'return MuScalar.undefined\n'; fail('SWIFT_MISSING_RETURN_VALUE'); }
            return 'return ' + checked(expr(n.argument, result), { type: result }) + '\n';
        case 'ThrowStatement': {
            const value = n.argument;
            if (['NewExpression', 'CallExpression'].includes(value.type) && value.callee.type === 'Identifier'
                && errorConstructors.has(value.callee.name) && !lookup(value.callee.name) && !classNames.has(value.callee.name)) {
                if (value.callee.name === 'AggregateError' || value.arguments.length > 1 || value.arguments[0]?.type === 'SpreadElement')
                    return 'try MuScalar.throwValue(' + expr(value) + ')\n';
                return 'try MuScalar.throwError(' + quote(value.callee.name) + ', ' + (value.arguments[0] ? expr(value.arguments[0]) : 'MuScalar.undefined') + ')\n';
            }
            return 'try MuScalar.throwValue(' + expr(value) + ')\n';
        }
        case 'ForOfStatement': {
            if (n.await || n.left.type !== 'VariableDeclaration' || n.left.declarations.length !== 1 || n.left.declarations[0].init) fail('SWIFT_FOR_OF_BINDING');
            const iterable = expr(n.right), iterator = fresh(), item = fresh(), label = fresh();
            scopes.push(new Map());
            const d = n.left.declarations[0];
            let initialize;
            if (d.id.type === 'Identifier') {
                const v = n.left.kind === 'var' ? scopes[functionScope].get(d.id.name) : declare(d.id, n.left.kind, localType(d.id));
                if (!v) fail('SWIFT_FOR_OF_BINDING');
                v.ready = true;
                initialize = v.name + ' = ' + checked(item,v) + '\n';
            } else {
                if (n.left.kind !== 'var') reservePattern(d.id,n.left.kind);
                initialize = bindPattern(d.id,item);
            }
            controls.push({ label, labels, loop: true, tail: '', depth: completionDepth }); const body = statement(n.body); controls.pop();
            const iterationScope = scopes.pop(); const prefix = n.left.kind === 'var' ? '' : declarations(iterationScope);
            return 'do {\nlet ' + iterator + ' = try MuJS.evaluate { ' + iterable + '.makeIterator() }\ndefer { '+iterator+'.close() }\n' + label + ': while let ' + item + ' = try MuJS.evaluate({ ' + iterator + '.next() }) {\n' + prefix + initialize + body + '}\n}\ntry MuJS.check()\n';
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
            controls.push({ label, labels, loop: true, tail, depth: completionDepth }); const body = statement(n.body); controls.pop();
            const prefix = declarations(scopes.pop());
            return 'do {\n' + prefix + init + copyIteration + label + ': while ' + (n.type === 'DoWhileStatement' ? 'true' : test) + ' {\n' + body + tail + '}\n}\n';
        }
        case 'BreakStatement': case 'ContinueStatement': {
            const c = controls.findLast(target =>
                (n.label ? target.labels.includes(n.label.name) : !target.namedOnly) &&
                (n.type === 'BreakStatement' || target.loop));
            if (!c) fail('SWIFT_INVALID_CONTROL');
            if (c.depth < completionDepth) return 'return .' + (n.type === 'ContinueStatement' ? 'continuing' : 'breaking') + '(' + quote(c.label) + ')\n';
            return (n.type === 'ContinueStatement' ? c.tail + 'continue ' : 'break ') + c.label + '\n';
        }
        case 'SwitchStatement': {
            const label = fresh(), value = fresh(), index = fresh(); let fallback = -1;
            let select = 'let ' + value + ' = ' + expr(n.discriminant) + '\nvar ' + index + ' = -1\n';
            scopes.push(new Map()); prepare(n.cases.flatMap(c => c.consequent));
            for (const [i, c] of n.cases.entries()) {
                if (!c.test) { fallback = i; continue; }
                select += 'if ' + index + ' == -1 { if MuScalar.equal(' + value + ', ' + expr(c.test) + ', strict: true) { ' + index + ' = ' + i + ' } }\n';
            }
            if (fallback >= 0) select += 'if ' + index + ' == -1 { ' + index + ' = ' + fallback + ' }\n';
            controls.push({ label, labels, loop: false, depth: completionDepth });
            const cases = n.cases.map((c, i) => 'case ' + i + ':\n' + c.consequent.map(statement).join('') + (terminal(c.consequent.at(-1)) ? '' : i + 1 < n.cases.length ? 'fallthrough\n' : 'break\n')).join('');
            controls.pop(); const prefix = declarations(scopes.pop());
            return 'do {\n' + prefix + select + label + ': switch ' + index + ' {\n' + cases + 'default: break\n}\n}\n';
        }
        default: fail('SWIFT_UNSUPPORTED_STATEMENT', n.type);
        }
    };
    const closure = n => {
        if (n.async || n.generator || n.id || n.params.some(p => p.type !== 'Identifier')) fail('SWIFT_UNSUPPORTED_CLOSURE');
        const savedResult = result, savedScope = functionScope, savedControls = controls.splice(0), savedCompletionDepth = completionDepth;
        completionDepth = 0;
        const frame = { depth: scopes.length, variables: new Set(), arrow: n.type === 'ArrowFunctionExpression', receiver: false };
        scopes.push(new Map()); functionScope = scopes.length - 1; captures.push(frame); closureDepth++; result = 'value';
        const parameters = n.params.map(p => declare(p, 'parameter', before(p) ?? 'value'));
        const nodes = n.body.type === 'BlockStatement' ? n.body.body : [{ type: 'ReturnStatement', argument: n.body }];
        hoist(n.body); prepare(nodes);
        const body = nodes.map(statement).join('');
        const prefix = [...scopes[functionScope].values()].map(v => { const i = parameters.indexOf(v); return 'let ' + v.cell + ' = MuScalar.cell(' + (i < 0 ? (v.kind === 'var' ? '.undefined' : '') : 'MuScalar.arg(mu_args,' + i + ').checked(' + quote(v.type) + ')') + ')\n'; }).join('');
        scopes.pop(); captures.pop(); closureDepth--; result = savedResult; functionScope = savedScope; controls.push(...savedControls); completionDepth = savedCompletionDepth;
        const captured = [...frame.variables];
        return 'MuScalar.functionThrowing([' + captured.map(v => v.cell).concat(frame.receiver ? ['mu_this'] : []).join(',') + ']) { mu_env, mu_this, mu_args in\n' + captured.map((v,i) => 'let ' + v.cell + ' = mu_env[' + i + ']\n').join('') + (frame.receiver ? 'let mu_this = mu_env[' + captured.length + ']\n' : '') + prefix + body + (terminal(nodes.at(-1)) ? '' : 'return MuScalar.undefined\n') + '}';
    };
    // Lexical declarations share the function scope with parameters and var bindings.
    prepare(node.body.body);
    const body = node.body.body.map(statement).join('');
    const prefix = [...scopes[functionScope].values()].map(v => {
        const index = params.indexOf(v);
        return 'let ' + v.cell + ' = MuScalar.cell(' + (index < 0 ? (v.kind === 'var' ? '.undefined' : '') : 'mu_arg_' + index) + ')\n';
    }).join('');
    if (context.swiftInternal) return 'fileprivate func ' + name + '(_ mu_this: MuScalar, _ mu_args: [MuScalar]) -> MuScalar {\nreturn MuJS.bridge { () throws -> MuScalar in\n' + parameters.map((p,i) => 'let mu_arg_' + i + ' = MuScalar.arg(mu_args,' + i + ').checked(' + quote(p.type) + ')\n').join('') + prefix + body + (terminal(node.body) ? '' : result === 'void' ? 'return MuScalar.undefined\n' : 'fatalError("Missing return")\n') + '}\n}\n';
    const signature = parameters.map((p, i) => '_ mu_input_' + i + ': ' + (ABI[p.type] ?? 'MuScalar')).join(', ');
    const internalParams = parameters.map((p, i) => '_ mu_arg_' + i + ': MuScalar').join(', ');
    const argumentsText = parameters.map((p, i) => !ABI[p.type] ? 'mu_input_' + i + '.checked(' + quote(p.type) + ')' : 'MuScalar.' + (p.type === 'bool' ? 'boolean(mu_input_' + i + ')' : 'number(Double(mu_input_' + i + '))')).join(', ');
    const call = 'try __mu_swift_' + name + '(' + argumentsText + ')';
    const output = result === 'void' ? call : result === 'bool' ? 'return (' + call + ').truth' : 'return ' + (!ABI[result] ? call : result === 'double' ? '(' + call + ').number' : ABI[result] + '((' + call + ').number)');
    const nativeType = ABI[result] ?? 'MuScalar';
    const inputs = parameters.map((_, i) => 'mu_input_' + i).join(', ');
    return 'public func mu_' + name + '(' + signature + ') -> ' + nativeType + ' {\nreturn MuJS.unhandled { try mu_' + name + 'Throwing(' + inputs + ') }\n}\npublic func mu_' + name + 'Throwing(' + signature + ') throws -> ' + nativeType + ' {\n' + output + '\n}\nprivate func __mu_swift_' + name + '(' + internalParams + ') throws -> ' + (result === 'void' ? 'Void' : 'MuScalar') + ' {\nreturn try MuJS.evaluate { () throws -> ' + (result === 'void' ? 'Void' : 'MuScalar') + ' in\n' + prefix + body + (result === 'void' || terminal(node.body) ? '' : 'fatalError("Missing scalar return")\n') + '}\n}\n';
}
