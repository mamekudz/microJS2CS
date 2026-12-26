// Internal, target-neutral IR for the first pure scalar subset.
const TYPE = Object.freeze({ __proto__: null, double: "Number64", bool: "Boolean" });
const OUTSIDE = Symbol("outside pure subset");

function _Freeze(_value) {
    if (_value && typeof _value === "object") {
        Object.values(_value).forEach(_Freeze);
        Object.freeze(_value);
    }
    return _value;
}

/** Null means outside this migration slice, never a failed semantic check. */
export function BuildPureIR(_node, _options) {
    const { name, parameters, result, localType, fail } = _options;
    const mutable = !!_options.mutable;
    if (!TYPE[result] || parameters.some(p => !TYPE[p.type] || p.value) || _node.id?.name === "Math") return null;
    // Eligibility is checked before binding: unsupported syntax keeps the old path.
    const Eligible = n => {
        switch (n.type) {
        case "EmptyStatement": return mutable;
        case "ExpressionStatement": return mutable && Eligible(n.expression);
        case "WhileStatement": case "DoWhileStatement": return mutable && Eligible(n.test) && Eligible(n.body);
        case "ForStatement": return mutable && (!n.init || Eligible(n.init)) && (!n.test || Eligible(n.test)) && (!n.update || Eligible(n.update)) && Eligible(n.body);
        case "BreakStatement": case "ContinueStatement": return mutable && !n.label;
        case "AssignmentExpression": return mutable && n.left.type === "Identifier" && ["=", "+=", "-=", "*=", "/=", "%=", "&=", "|=", "^=", "<<=", ">>=", ">>>="].includes(n.operator) && Eligible(n.right);
        case "UpdateExpression": return mutable && n.argument.type === "Identifier" && ["++", "--"].includes(n.operator);
        case "BlockStatement": return n.body.every(Eligible);
        case "ReturnStatement": return !!n.argument && Eligible(n.argument);
        case "IfStatement": return Eligible(n.test) && Eligible(n.consequent) && (!n.alternate || Eligible(n.alternate));
        case "VariableDeclaration": return ["let", "const"].includes(n.kind) && n.declarations.every(d => d.id.type === "Identifier" && TYPE[localType(d.id)] && d.init && Eligible(d.init));
        case "Identifier": return true;
        case "Literal": return typeof n.value === "number" || typeof n.value === "boolean";
        case "UnaryExpression": return (["+", "-", "!"].includes(n.operator) || mutable && n.operator === "~") && Eligible(n.argument);
        case "BinaryExpression": return (["+", "-", "*", "/", "<", "<=", ">", ">=", "===", "!==", "==", "!="].includes(n.operator) || mutable && ["%", "&", "|", "^", "<<", ">>", ">>>"].includes(n.operator)) && Eligible(n.left) && Eligible(n.right);
        case "LogicalExpression": return ["&&", "||"].includes(n.operator) && Eligible(n.left) && Eligible(n.right);
        case "ConditionalExpression": return Eligible(n.test) && Eligible(n.consequent) && Eligible(n.alternate);
        case "CallExpression": return !n.optional && n.callee.type === "MemberExpression" && !n.callee.computed && !n.callee.optional && n.callee.object.name === "Math" && ["sqrt", "round", "floor", "ceil", "trunc", "abs", "sign", "min", "max"].includes(n.callee.property.name) && (["min", "max"].includes(n.callee.property.name) || n.arguments.length === 1) && n.arguments.every(Eligible);
        default: return false;
        }
    };
    if (!Eligible(_node.body)) return null;
    const symbols = [], scopes = [];
    const Span = n => ({ start: n.start - 1, end: n.end - 1 });
    const NewScope = parent => {
        const scope = { id: scopes.length, parent: parent?.id ?? null, bindings: new Map() };
        scopes.push(scope);
        return scope;
    };
    const Declare = (scope, n, type, kind) => {
        if (scope.bindings.has(n.name)) fail("IR_DUPLICATE_BINDING", n.name);
        const symbol = { id: symbols.length, name: n.name, type, kind, scope: scope.id, span: Span(n) };
        symbols.push(symbol);
        scope.bindings.set(n.name, symbol);
        return symbol;
    };
    const Lookup = (scope, name) => {
        for (let current = scope; current; current = scopes[current.parent]) {
            if (current.bindings.has(name)) return current.bindings.get(name);
        }
        return null;
    };
    const Require = (actual, expected, n) => {
        if (actual !== expected) fail("IR_TYPE_MISMATCH", `${n.type} at ${n.start - 1}: expected ${expected}, got ${actual}`);
    };
    const Expr = (n, scope, initialized) => {
        const make = (kind, type, fields) => ({ kind, type, effect: mutable ? "local-state" : "pure", span: Span(n), ...fields });
        const child = c => Expr(c, scope, initialized);
        if (n.type === "AssignmentExpression" || n.type === "UpdateExpression") {
            const id = n.left ?? n.argument, symbol = Lookup(scope, id.name);
            if (!symbol) throw OUTSIDE;
            if (!initialized.has(symbol.id)) fail("IR_UNINITIALIZED_BINDING", id.name);
            if (symbol.kind === "const") fail("IR_CONST_ASSIGNMENT", id.name);
            const value = n.right ? child(n.right) : make("Constant", "Number64", { value: "1" });
            Require(value.type, symbol.type, n);
            if (n.operator !== "=") Require(symbol.type, "Number64", n);
            symbol.mutable = true;
            return { ...make("Assign", symbol.type, { symbol: symbol.id, operator: n.operator, value, prefix: n.prefix ?? true }), effect: "write" };
        }
        if (n.type === "Literal") return make("Constant", typeof n.value === "boolean" ? "Boolean" : "Number64", { value: String(n.value) });
        if (n.type === "Identifier") {
            const symbol = Lookup(scope, n.name);
            if (!symbol) throw OUTSIDE; // External symbols need the future module binder.
            if (!initialized.has(symbol.id)) fail("IR_UNINITIALIZED_BINDING", n.name);
            return make("Read", symbol.type, { symbol: symbol.id });
        }
        if (n.type === "UnaryExpression") {
            const operand = child(n.argument), type = n.operator === "!" ? "Boolean" : "Number64";
            Require(operand.type, type, n);
            return make("Unary", type, { operator: n.operator, operand });
        }
        if (n.type === "CallExpression") {
            if (Lookup(scope, "Math")) throw OUTSIDE;
            const operands = n.arguments.map(child);
            operands.forEach(operand => Require(operand.type, "Number64", n));
            return make("Intrinsic", "Number64", { operation: "number." + n.callee.property.name, ...(["min", "max"].includes(n.callee.property.name) ? { operands } : { operand: operands[0] }) });
        }
        if (n.type === "ConditionalExpression") {
            const condition = child(n.test), consequent = child(n.consequent), alternate = child(n.alternate);
            Require(condition.type, "Boolean", n.test);
            Require(alternate.type, consequent.type, n);
            return make("Select", consequent.type, { condition, consequent, alternate });
        }
        const left = child(n.left), right = child(n.right);
        const logical = n.type === "LogicalExpression", equality = ["===", "!==", "==", "!="].includes(n.operator);
        Require(left.type, logical ? "Boolean" : equality ? right.type : "Number64", n);
        Require(right.type, left.type, n);
        const type = logical || equality || ["<", "<=", ">", ">="].includes(n.operator) ? "Boolean" : "Number64";
        return make(logical ? "ShortCircuit" : "Binary", type, { operator: n.operator, left, right });
    };
    const root = NewScope(null), initialized = new Set();
    const params = parameters.map((p, i) => {
        const symbol = Declare(root, _node.params[i], TYPE[p.type], "parameter");
        initialized.add(symbol.id);
        return symbol.id;
    });
    const Block = (n, parent, incoming, reuse = false) => {
        const scope = reuse ? parent : NewScope(parent), ready = new Set(incoming);
        for (const statement of n.body) if (statement.type === "VariableDeclaration") {
            for (const d of statement.declarations) Declare(scope, d.id, TYPE[localType(d.id)], statement.kind);
        }
        let returns = false;
        const statements = n.body.flatMap(statement => {
            const lowered = Statement(statement, scope, ready);
            returns ||= lowered.returns;
            return lowered.nodes;
        });
        return { kind: "Block", scope: scope.id, span: Span(n), statements, returns };
    };
    let loopDepth = 0;
    const Statement = (n, scope, ready) => {
        if (n.type === "EmptyStatement") return { nodes: [], returns: false };
        if (n.type === "ExpressionStatement") return { nodes: [{ kind: "Evaluate", value: Expr(n.expression, scope, ready), span: Span(n) }], returns: false };
        if (["BreakStatement", "ContinueStatement"].includes(n.type)) {
            if (!loopDepth) fail("IR_LOOP_CONTROL", n.type);
            return { nodes: [{ kind: n.type === "BreakStatement" ? "Break" : "Continue", span: Span(n) }], returns: false };
        }
        if (["WhileStatement", "DoWhileStatement", "ForStatement"].includes(n.type)) {
            const loopScope = n.type === "ForStatement" ? NewScope(scope) : scope;
            const loopReady = new Set(ready);
            let init = [];
            if (n.init?.type === "VariableDeclaration") {
                for (const d of n.init.declarations) Declare(loopScope, d.id, TYPE[localType(d.id)], n.init.kind);
                init = Statement(n.init, loopScope, loopReady).nodes;
            } else if (n.init) init = [{ kind: "Evaluate", value: Expr(n.init, loopScope, loopReady), span: Span(n.init) }];
            const condition = n.test ? Expr(n.test, loopScope, loopReady) : { kind: "Constant", type: "Boolean", effect: "pure", value: "true", span: Span(n) };
            Require(condition.type, "Boolean", n.test ?? n);
            const update = n.update ? Expr(n.update, loopScope, loopReady) : null;
            loopDepth++;
            const body = Statement(n.body, loopScope, loopReady).nodes;
            loopDepth--;
            return { nodes: [{ kind: "Loop", mode: n.type, init, condition, update, body, span: Span(n) }], returns: false };
        }
        if (n.type === "BlockStatement") {
            const block = Block(n, scope, ready);
            return { nodes: [block], returns: block.returns };
        }
        if (n.type === "VariableDeclaration") return { returns: false, nodes: n.declarations.map(d => {
            const symbol = scope.bindings.get(d.id.name), value = Expr(d.init, scope, ready);
            Require(value.type, symbol.type, d);
            ready.add(symbol.id);
            return { kind: "Initialize", symbol: symbol.id, value, span: Span(d) };
        }) };
        if (n.type === "ReturnStatement") {
            const value = Expr(n.argument, scope, ready);
            Require(value.type, TYPE[result], n);
            return { nodes: [{ kind: "Return", value, span: Span(n) }], returns: true };
        }
        const condition = Expr(n.test, scope, ready);
        Require(condition.type, "Boolean", n.test);
        const consequent = Statement(n.consequent, scope, new Set(ready));
        const alternate = n.alternate ? Statement(n.alternate, scope, new Set(ready)) : null;
        return { nodes: [{ kind: "If", condition, consequent: consequent.nodes, alternate: alternate?.nodes ?? null, span: Span(n) }], returns: consequent.returns && !!alternate?.returns };
    };
    try {
        const body = Block(_node.body, root, initialized, true);
        if (!body.returns) fail("IR_MISSING_RETURN", name);
        return _Freeze({ kind: "Function", version: mutable ? 2 : 1, name, result: TYPE[result], parameters: params, symbols, scopes: scopes.map(s => ({ id: s.id, parent: s.parent })), body, effect: mutable ? "local-state" : "pure", span: Span(_node) });
    } catch (error) {
        if (error === OUTSIDE) return null;
        throw error;
    }
}
