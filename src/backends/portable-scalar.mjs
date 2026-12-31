// Direct source printers over the existing typed, bound scalar IR.
// No foreign-language runtime, FFI, AST reparsing or source execution.
export function EmitPortableScalar(_ir, _target) {
    const python = _target === 'python', go = _target === 'go';
    const types = python ? { Number64: 'float', Boolean: 'bool' }
        : go ? { Number64: 'float64', Boolean: 'bool' } : { Number64: 'Double', Boolean: 'Boolean' };
    const names = _ir.symbols.map(s => 'muLocal' + s.id);
    const intrinsic = n => (python ? '_mu_' : 'mu') + (python ? n : n[0].toUpperCase() + n.slice(1));
    const Expr = n => {
        switch (n.kind) {
        case 'Constant':
            if (n.type === 'Boolean') return python ? (n.value === 'true' ? 'True' : 'False') : n.value;
            if (n.value === 'Infinity') return python ? "float('inf')" : go ? 'muInfinity()' : 'Double.POSITIVE_INFINITY';
            { const literal = /[.eE]/.test(n.value) ? n.value : n.value + '.0';
              return go ? 'muNumber(' + literal + ')' : literal; }
        case 'Read': return names[n.symbol];
        case 'Unary': return '(' + (python && n.operator === '!' ? 'not ' : n.operator) + Expr(n.operand) + ')';
        case 'Binary':
            if (n.operator === '/') return intrinsic('div') + '(' + Expr(n.left) + ', ' + Expr(n.right) + ')';
            return (go && n.type === 'Number64' ? 'float64' : '') + '(' + Expr(n.left) + ' ' + ({'===':'==','!==':'!=','==':'==','!=':'!='}[n.operator] ?? n.operator) + ' ' + Expr(n.right) + ')';
        case 'ShortCircuit': return '(' + Expr(n.left) + ' ' + (python ? (n.operator === '&&' ? 'and' : 'or') : n.operator) + ' ' + Expr(n.right) + ')';
        case 'Intrinsic': return intrinsic(n.operation.slice(7)) + '(' + (n.operands ?? [n.operand]).map(Expr).join(', ') + ')';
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
        case 'Block': return Statements(n.statements, depth);
        case 'Return': return pad + 'return ' + Expr(n.value);
        case 'Initialize': return pad + (python ? names[n.symbol] + ': ' + types[n.value.type] : go ? 'var ' + names[n.symbol] + ' ' + types[n.value.type] : 'val ' + names[n.symbol] + ': ' + types[n.value.type]) + ' = ' + Expr(n.value) + (go ? '\n' + pad + '_ = ' + names[n.symbol] : '');
        case 'If': {
            const body = Statements(n.consequent, depth + 1) || '    '.repeat(depth + 1) + (python ? 'pass' : '');
            const tail = n.alternate ? Statements(n.alternate, depth + 1) || '    '.repeat(depth + 1) + (python ? 'pass' : '') : null;
            if (python) return pad + 'if ' + Expr(n.condition) + ':\n' + body + (tail !== null ? '\n' + pad + 'else:\n' + tail : '');
            return pad + 'if (' + Expr(n.condition) + ') {\n' + body + '\n' + pad + '}' + (tail !== null ? ' else {\n' + tail + '\n' + pad + '}' : '');
        }
        default: throw new Error('Invalid portable scalar IR statement: ' + n.kind);
        }
    };
    const parameters = _ir.parameters.map(id => go ? names[id] + ' ' + types[_ir.symbols[id].type] : names[id] + ': ' + types[_ir.symbols[id].type]).join(', ');
    const prefix = python ? 'def mu_' : go ? 'func Mu_' : 'fun mu_';
    const result = python ? ' -> ' : go ? ' ' : ': ';
    const coercions = python ? _ir.parameters.filter(id => _ir.symbols[id].type === 'Number64').map(id => '    ' + names[id] + ' = float(' + names[id] + ')').join('\n') : '';
    const body = [coercions, Statements(_ir.body.statements, 1)].filter(Boolean).join('\n');
    return prefix + _ir.name + '(' + parameters + ')' + result + types[_ir.result] + (python ? ':\n' + body : ' {\n' + body + '\n}');
}
