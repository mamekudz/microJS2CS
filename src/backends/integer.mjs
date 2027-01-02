// A closed scalar profile. Each temporary holds the low 32 bits. Signed
// conversion happens only at a signed boundary (comparison, >>, return).
export function EmitInteger(node, name, parameters, result, context, fail) {
    const target = context.target;
    const go = target === 'go', kt = target === 'kotlin', php = target === 'php', py = target === 'python';
    const integer = t => t === 'int' || t === 'uint';
    const reject = n => {
        try { fail('PORTABLE_INTEGER_PROFILE', target + ': ' + n.type); }
        catch (error) { error.methodOffset = n.start - 1; throw error; }
    };
    if (!parameters.every(p => integer(p.type) && !p.value) || !(integer(result) || result === 'bool') ||
        node.body.body.length !== 1 || node.body.body[0].type !== 'ReturnStatement' || !node.body.body[0].argument)
        reject(node.body);
    const types = go ? {int:'int32',uint:'uint32',bool:'bool'} :
        kt ? {int:'Int',uint:'UInt',bool:'Boolean'} : {int:'int',uint:'int',bool:'bool'};
    const id = i => (php ? '$v' : 'v') + i;
    const args = parameters.map((p,i) => go ? id(i)+' '+types[p.type] :
        php ? 'int '+id(i) : id(i)+': '+types[p.type]).join(', ');
    const signature = go ? 'func Mu_'+name+'('+args+') '+types[result] :
        py ? 'def mu_'+name+'('+args+') -> '+types[result]+':' :
        (kt ? 'fun ' : 'function ')+'mu_'+name+'('+args+'): '+types[result];
    const lines = [signature + (py ? '' : ' {')];
    const emit = s => lines.push('    '+s+(php ? ';' : ''));
    const mask = x => go ? 'uint32('+x+')' : kt ? '('+x+').toUInt()' : '(('+x+') & 4294967295)';
    const signed = x => go ? 'int32('+x+')' : kt ? x+'.toInt()' : '(('+x+' ^ 2147483648) - 2147483648)';
    const value = r => r.type === 'int' ? signed(r.ref) : r.ref;
    let next = parameters.length;
    const temp = (expr,type) => {
        const ref = id(next++);
        emit((kt ? 'val ' : '') + ref + (go ? ' := ' : ' = ') + (type === 'bool' ? expr : mask(expr)));
        return {ref,type};
    };
    const scope = new Map(parameters.map((p,i) => [p.name,{ref:id(i),type:p.type,input:true}]));
    // Emit conversions lazily. Go rejects unused local temporaries.

    function lower(n) {
        if (n.type === 'Identifier' && scope.has(n.name)) {
            const binding = scope.get(n.name);
            if (binding.input) scope.set(n.name,temp(binding.ref,binding.type));
            return scope.get(n.name);
        }
        if (n.type === 'Literal' && Number.isInteger(n.value) && n.value >= 0 && n.value <= 4294967295)
            return temp(String(n.value)+(kt?'u':''), n.value > 2147483647 ? 'uint':'int');
        if (n.type === 'UnaryExpression' && ['~','-','+'].includes(n.operator)) {
            const a = lower(n.argument);
            if (!integer(a.type)) reject(n);
            if (n.operator === '+') return a;
            return temp(n.operator === '-' ? (kt?'0u':'0')+' - '+a.ref :
                kt ? a.ref+'.inv()' : (go?'^':'~')+a.ref,'int');
        }
        if (n.type === 'CallExpression' && n.callee.type === 'Identifier') {
            const fn = context.portableFunctions?.[n.callee.name];
            if (n.optional || !fn || !integer(fn.result) || n.arguments.length !== fn.parameters.length ||
                scope.has(n.callee.name) || fn.alias || fn.advanced) reject(n);
            const args = n.arguments.map((arg,i) => {
                const a = lower(arg);
                if (a.type !== fn.parameters[i]) reject(arg);
                return value(a);
            });
            return temp((go?'Mu_':'mu_')+n.callee.name+'('+args.join(', ')+')',fn.result);
        }
        const imul = n.type === 'CallExpression' && !n.callee.computed && n.callee.object?.name === 'Math' &&
            n.callee.property?.name === 'imul' && !scope.has('Math') && !n.optional && !n.callee.optional && n.arguments.length === 2;
        if (!imul && n.type !== 'BinaryExpression') reject(n);
        const a = lower(imul?n.arguments[0]:n.left), b = lower(imul?n.arguments[1]:n.right);
        if (!integer(a.type) || !integer(b.type)) reject(n);
        const x = a.ref, y = b.ref, op = n.operator;
        if (imul) {
            // Keep the PHP product within a signed 64-bit integer.
            return temp(php ? '('+x+' & 65535) * '+y+' + ('+x+' >> 16) * ('+y+' & 65535) * 65536' : x+' * '+y,'int');
        }
        if (['<','<=','>','>=','===','!==','==','!='].includes(op)) {
            const normalized = op.replace('===','==').replace('!==','!=');
            if (a.type !== b.type && (go || kt)) {
                const wide = v => go ? 'int64('+value(v)+')' : value(v)+'.toLong()';
                return temp(wide(a)+' '+normalized+' '+wide(b),'bool');
            }
            return temp(value(a)+' '+normalized+' '+value(b),'bool');
        }
        if (['>>','>>>','<<'].includes(op)) {
            const count = kt ? '('+y+'.toInt() and 31)' : '('+y+' & 31)';
            return temp((op==='>>'?signed(x):x)+' '+(kt ? (op==='<<'?'shl':'shr') : op==='>>>'?'>>':op)+' '+count,
                op==='>>>'?'uint':'int');
        }
        if (!['+','-','|','&','^'].includes(op)) reject(n);
        const operator = kt ? ({'|':'or','&':'and','^':'xor'}[op] ?? op) : op;
        return temp(x+' '+operator+' '+y,'int');
    }
    const expression = node.body.body[0].argument;
    const out = lower(expression);
    if ((result === 'bool') !== (out.type === 'bool')) reject(expression);
    emit('return '+(result === 'int' ? signed(out.ref) : out.ref));
    if (!py) lines.push('}');
    return lines.join('\n');
}
