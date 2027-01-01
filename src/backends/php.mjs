import { CallbackTypes, KeyArrays } from '../ir/portable-keys.mjs';

// Emit function fragments for a strict PHP compilation unit with MuScalar.php.
export function EmitPhp(_ir, _fail, _receiver) {
    const reject = detail => _fail('PHP_UNSUPPORTED_PROFILE', detail);
    if (_ir.advanced) reject('parameter defaults, rest or destructuring');
    const type = t => CallbackTypes[t] ? 'Closure' :
        KeyArrays.has(t) ? 'MuArray' :
        /^(Number|Boolean|Key|KeyValue)(Map|Set)$/.test(t) ? 'MuOrdered' :
        t.endsWith('Iterator') ? 'MuCursor' : t.endsWith('Step') ? 'MuStep' :
        ({Key:'mixed', Number64:'float', Boolean:'bool', String:'string'})[t] ?? reject(t);
    const variable = id => '$v' + id;
    const parameter = id => type(_ir.symbols[id].type) + (_receiver && _ir.parameters.indexOf(id)>=0 && _ir.parameters.indexOf(id)<_receiver.fields.length ? ' &' : ' ') + variable(id);
    const name = id => 'mu_' + id;
    const args = nodes => nodes.map(expr).join(', ');
    const has = (node, kind) => node && typeof node === 'object' &&
        (node.kind === kind || Object.values(node).some(value => has(value, kind)));

    function closure(ids, body) {
        const used = new Set(), bound = new Set(ids);
        function visit(n) {
            if (!n || typeof n !== 'object') return;
            if (n.symbol !== undefined) used.add(n.symbol);
            if (n.kind === 'Closure') n.parameters.forEach(id => bound.add(id));
            if (n.kind === 'InlineCall') n.params.forEach(id => bound.add(id));
            Object.values(n).forEach(visit);
        }
        visit(body);
        const captures = [...used].filter(id => !bound.has(id)).map(id => '&' + variable(id));
        const use = captures.length ? ' use (' + captures.join(', ') + ')' : '';
        return (_receiver?.method && !_receiver.method.static ? 'function (' : 'static function (') + ids.map(parameter).join(', ') + ')' + use +
            ': ' + type(body.type) + ' { return ' + expr(body) + '; }';
    }

    function binary(op, a, b) {
        if (op === '/') return 'fdiv(' + a + ', ' + b + ')';
        if (op === '%') return 'fmod(' + a + ', ' + b + ')';
        if (!['+','-','*','<','>','<=','>=','===','!==','==','!=','&&','||'].includes(op)) reject(op);
        // Same-type comparisons must not coerce numeric-looking strings.
        return '(' + a + ' ' + (op === '==' ? '===' : op === '!=' ? '!==' : op) + ' ' + b + ')';
    }

    function binding(n) {
        const member = _receiver?.members?.[n.index];
        const graph = _receiver?.graph;
        const read = () => {
            if (!member) return graph + '::read(' + n.index + ')';
            if (!member.read) reject('write-only property');
            return member.read;
        };
        const write = value => {
            if (!member) return graph + '::write(' + n.index + ', ' + value + ')';
            if (!member.write) reject('read-only property');
            return member.write(value);
        };
        if (n.kind === 'ModuleRead') return read();
        const rhs = expr(n.value);
        if (n.operator === '=') return write(rhs);
        const op = n.operator[0];
        // Freeze the old value before a setter or a nested write on the RHS.
        const next = binary(op, '$old', '$rhs');
        const result = n.prefix ? 'return ' + write(next) : write(next) + '; return $old';
        return '(function ($old, $rhs)'+(_receiver?.method?.rebound?' use ($muReceiver)':'')+' { ' + result + '; })(' + read() + ', ' + rhs + ')';
    }

    function expr(n) {
        switch (n.kind) {
        case 'Constant':
            if (n.type === 'String') {
                if (!n.value.isWellFormed()) reject('unpaired surrogate');
                return "hex2bin('" + Buffer.from(n.value).toString('hex') + "')";
            }
            if (n.type === 'Boolean') return n.value;
            if (n.value === 'Infinity') return 'INF';
            return /[.eE]/.test(n.value) ? n.value : n.value + '.0';
        case 'ModuleRead':
        case 'ModuleAssign': return binding(n);
        case 'Read':
            // PHP may otherwise defer a variable read past a sibling write.
            return _ir.symbols[n.symbol].mutable ? 'MuScalar::read(' + variable(n.symbol) + ')' : variable(n.symbol);
        case 'StringLength': return 'MuScalar::length(' + expr(n.object) + ')';
        case 'Unary':
            if (!['!', '+', '-'].includes(n.operator)) reject(n.operator);
            return '(' + n.operator + expr(n.operand) + ')';
        case 'Binary':
        case 'ShortCircuit': return binary(n.operator, expr(n.left), expr(n.right));
        case 'Select': return '(' + expr(n.condition) + ' ? ' + expr(n.consequent) + ' : ' + expr(n.alternate) + ')';
        case 'Assign': {
            const v = variable(n.symbol), op = n.operator;
            if (op === '++' || op === '--') return '(' + (n.prefix ? op + v : v + op) + ')';
            const right = expr(n.value);
            return '(' + v + ' = ' + (op === '=' ? right : binary(op.slice(0,-1), 'MuScalar::read(' + v + ')', right)) + ')';
        }
        case 'Intrinsic': {
            const op = n.operation.slice(7), values = n.operands ?? [n.operand];
            if (op === 'min' || op === 'max') return 'MuScalar::extreme(' +
                [String(op === 'min'), ...values.map(expr)].join(', ') + ')';
            return (['round','sign','trunc'].includes(op) ? 'MuScalar::' : '') + op + '(' + args(values) + ')';
        }
        case 'NumberArray':
        case 'ArrayObject': return '(new MuArray([' + args(n.elements) + ']))';
        case 'ArrayLength': return expr(n.array) + '->length()';
        case 'ArrayBoxKeys':
        case 'ArrayUnboxKeys':
        case 'ArrayCopy': return expr(n.array) + '->copy()';
        case 'ArrayConcat': return expr(n.left) + '->concat(' + expr(n.right) + ')';
        case 'KeyNull': return 'null';
        case 'KeyUndefined': return 'MuMissing::Value';
        case 'KeyUnbox': return 'MuScalar::checked(' + expr(n.value) + ", '" + type(n.type) + "')";
        case 'ObjectNew': {
            const pairs = [];
            for (let i=0; i<n.pairs.length; i+=3) {
                if (n.pairs[i].value?.value !== '0') reject('object method or prototype');
                pairs.push(n.pairs[i+1], n.pairs[i+2]);
            }
            return '(new MuRecord(' + args(pairs) + '))';
        }
        case 'ObjectCall':
            if (n.home) reject('object super');
            return "(MuScalar::checked(MuScalar::get(" + args([n.object,n.key]) + "), 'Closure'))(" + args(n.operands) + ')';
        case 'ObjectGet': return 'MuScalar::get(' + args([n.object,n.key]) + ')';
        case 'ObjectSet': return expr(n.object) + '->put(' + args([n.key,n.value]) + ')';
        case 'ObjectUpdate':
            return expr(n.object) + '->update(' + expr(n.key) + ')->apply(' + n.operation + ', ' + expr(n.value) + ')';
        case 'CollectionNew': return '(new MuOrdered(' + (args(n.values)||'null') + ', ' + (/Map$/.test(n.type)?'true':'false') + '))';
        case 'DenseArrayCall':
        case 'CollectionCall': return expr(n.object) + '->' + n.method + '(' + args(n.operands) + ')';
        case 'ArrayIterator': return expr(n.object) + '->cursor()';
        case 'Entries': return expr(n.object) + '->entries()';
        case 'IteratorDone': return expr(n.object) + '->done';
        case 'IteratorValueOr':
        case 'CollectionGetOr':
        case 'ObjectValueOr':
        case 'KeyValueOr': {
            const value = n.kind === 'KeyValueOr' ? expr(n.value) :
                n.kind === 'IteratorValueOr' ? expr(n.object) + '->value' :
                n.kind === 'CollectionGetOr' ? expr(n.object) + '->lookup(' + expr(n.key) + ')' :
                'MuScalar::get(' + args([n.object,n.key]) + ')';
            return '(muNullable(' + value + ') ?? ' + expr(n.fallback) + ')';
        }
        case 'KeyBox': return expr(n.value);
        case 'KeyEqual':
        case 'CollectionIdentity': return binary(n.negated ? '!==' : '===', expr(n.left), expr(n.right));
        case 'FunctionReference': return "MuScalar::reference('" + name(n.name) + "')";
        case 'FunctionCall':
            if (n.advanced || n.spreads.some(Boolean)) reject('advanced call');
            return (_receiver?.calls?.get(n.name) ?? name(n.name)) + '(' + args(n.operands) + ')';
        case 'Closure': return closure(n.parameters, n.body);
        case 'InlineCall': return '(' + closure(n.params, n.body) + ')(' + args(n.operands) + ')';
        case 'BindSpread': return 'MuScalar::bindParts(' + expr(n.object) + ', ' + n.count + ', ' +
            n.operands.map((v,i)=>n.spreads[i]?'MuScalar::spread('+expr(v)+')':'['+expr(v)+']').join(', ')+')';
        case 'BindValue': return 'MuScalar::bind(' + args([n.object,n.receiver,...n.operands]) + ')';
        case 'InvokeValue': return variable(n.symbol) + '(' + args(n.operands) + ')';
        case 'InvokeExpression': return '(' + expr(n.callable) + ')(' + args(n.operands) + ')';
        default: return reject(n.kind);
        }
    }

    function statements(nodes, depth) {
        const pad = '    '.repeat(depth);
        const block = list => '{\n' + statements(list, depth + 1) + '\n' + pad + '}';
        return nodes.map(n => {
            switch (n.kind) {
            case 'Block': return statements(n.statements, depth);
            case 'Return': return pad + 'return ' + expr(n.value) + ';';
            case 'Evaluate': return pad + expr(n.value) + ';';
            case 'Initialize':
                type(_ir.symbols[n.symbol].type);
                return pad + variable(n.symbol) + ' = ' + expr(n.value) + ';';
            case 'If': return pad + 'if (' + expr(n.condition) + ') ' + block(n.consequent) +
                (n.alternate ? ' else ' + block(n.alternate) : '');
            case 'Break': return pad + 'break;';
            case 'Continue': return pad + 'continue;';
            case 'IteratorLoop': {
                if (has(n, 'Closure')) reject('loop captures');
                const cursor = '$cursor' + n.scope, step = '$step' + n.scope;
                const bindings = n.bindings.map(b => {
                    const value = step + '->value' + (b.index === null ? '' : '->get(' + b.index + ')');
                    return pad + '    ' + variable(b.symbol) + ' = MuScalar::checked(' + value +
                        ", '" + type(_ir.symbols[b.symbol].type) + "');";
                });
                return [pad + cursor + ' = ' + expr(n.iterator) + ';',
                    pad + 'while (!(' + step + ' = ' + cursor + '->next())->done) {',
                    ...bindings, statements(n.body,depth+1), pad + '}', pad + 'unset(' + cursor + ', ' + step + ');'].join('\n');
            }
            case 'Loop': {
                if (has(n, 'Closure')) reject('loop captures');
                const condition = expr(n.condition);
                if (n.mode === 'DoWhileStatement') return pad + 'do ' + block(n.body) + ' while (' + condition + ');';
                const init = n.init.length ? statements(n.init, depth) + '\n' : '';
                return init + pad + 'for (; ' + condition + '; ' + (n.update ? expr(n.update) : '') + ') ' + block(n.body);
            }
            default: return reject(n.kind);
            }
        }).join('\n');
    }
    const method = _receiver?.method;
    if (method) {
        const signature = method.ctor ? '__construct' : method.name;
        const body = method.void ? _ir.body.statements.slice(0,-1) : _ir.body.statements;
        const params = _ir.parameters.map((id,i)=>{
            const value=method.params[i].defaultValue;
            return parameter(id)+(value==null?'':' = '+value);
        });
        if (method.rebound) params.unshift('mixed $muReceiver');
        const result = method.ctor ? '' : ': ' + (method.void ? 'void' : type(_ir.result));
        return '    ' + (method.private ? 'private ' : 'public ') + (method.static ? 'static ' : '') +
            'function ' + signature + '(' + params.join(', ') + ')' + result + ' {\n' +
            (method.before ?? '') + statements(body,2) + '\n    }';
    }
    const keys=_receiver?.keys;
    const check=keys ? '    if (!in_array('+variable(_ir.parameters[0])+', ['+
        keys.map(k=>"hex2bin('"+Buffer.from(k).toString('hex')+"')").join(', ')+
        "], true)) throw new TypeError('Invalid namespace key');\n" : '';
    return (_ir.moduleFactory?'private static ':'') + 'function ' + name(_ir.name) + '(' + _ir.parameters.map(parameter).join(', ') +
        '): ' + type(_ir.result) + ' {\n' + check + statements(_ir.body.statements, 1) + '\n}';
}
