// Rust and wasm32 use the same verified scalar IR. No AST or host calls enter here.
export function EmitPureRust(_ir, _wasm = false) {
    const type = { Number64: "f64", Boolean: "bool" };
    const names = _ir.symbols.map(s => "mu_value_" + s.id);
    const helpers = new Set();
    const Expr = n => {
        switch (n.kind) {
        case "Constant": return n.type === "Boolean" ? n.value : n.value === "Infinity" ? "f64::INFINITY" : n.value + "_f64";
        case "Read": return names[n.symbol];
        case "Unary": return n.operator === "+" ? "(" + Expr(n.operand) + ")" : n.operator + "(" + Expr(n.operand) + ")";
        case "Binary": case "ShortCircuit": return "(" + Expr(n.left) + " " + ({ "===": "==", "!==": "!=" }[n.operator] ?? n.operator) + " " + Expr(n.right) + ")";
        case "Select": return "(if " + Expr(n.condition) + " { " + Expr(n.consequent) + " } else { " + Expr(n.alternate) + " })";
        case "Intrinsic": {
            const name = n.operation.slice("number.".length);
            if (["round", "sign", "min", "max"].includes(name)) {
                helpers.add(name);
                return "mu_js_" + name + "(" + (n.operands ? "&[" + n.operands.map(Expr).join(", ") + "]" : Expr(n.operand)) + ")";
            }
            return "(" + Expr(n.operand) + ")." + name + "()";
        }
        default: throw new Error("Invalid scalar Rust IR expression: " + n.kind);
        }
    };
    const Ends = nodes => nodes.some(n => n.kind === "Return" || n.kind === "Block" && n.returns || n.kind === "If" && n.alternate && Ends(n.consequent) && Ends(n.alternate));
    const Statements = nodes => {
        const output = [];
        for (const n of nodes) {
            output.push(Statement(n));
            // Pure IR retains unreachable statements for diagnostics; Rust output need not.
            if (Ends([n])) break;
        }
        return output.join("\n");
    };
    const Braces = nodes => "{\n" + Statements(nodes) + "\n}";
    const Statement = n => {
        switch (n.kind) {
        case "Block": return Braces(n.statements);
        case "Return": return "return " + (_wasm && _ir.result === "Boolean" ? "i32::from(" + Expr(n.value) + ")" : Expr(n.value)) + ";";
        case "Initialize": return "let " + names[n.symbol] + ": " + type[_ir.symbols[n.symbol].type] + " = " + Expr(n.value) + ";";
        case "If": return "if " + Expr(n.condition) + " " + Braces(n.consequent) + (n.alternate ? " else " + Braces(n.alternate) : "");
        default: throw new Error("Invalid scalar Rust IR statement: " + n.kind);
        }
    };
    const body = Statements(_ir.body.statements);
    const runtime = [...helpers].map(name => {
        if (name === "round") return `fn mu_js_round(value: f64) -> f64 {
    if !value.is_finite() || value == 0.0 || value.abs() >= 4503599627370496.0 { return value; }
    if value >= -0.5 && value < 0.0 { return -0.0; }
    let lower = value.floor();
    if value - lower < 0.5 { lower } else { lower + 1.0 }
}`;
        if (name === "sign") return `fn mu_js_sign(value: f64) -> f64 {
    if value.is_nan() || value == 0.0 { value } else if value < 0.0 { -1.0 } else { 1.0 }
}`;
        const max = name === "max";
        return `fn mu_js_${name}(values: &[f64]) -> f64 {
    let mut result = f64::${max ? "NEG_INFINITY" : "INFINITY"};
    for &value in values {
        if value.is_nan() { return value; }
        if value ${max ? ">" : "<"} result || (value == 0.0 && result == 0.0 && ${max ? "!" : ""}value.is_sign_negative()) { result = value; }
    }
    result
}`;
    }).join("\n");
    const parameters = _ir.parameters.map(id => names[id] + ": " + (_wasm && _ir.symbols[id].type === "Boolean" ? "i32" : type[_ir.symbols[id].type])).join(", ");
    const conversions = _wasm ? _ir.parameters.filter(id => _ir.symbols[id].type === "Boolean").map(id => "let " + names[id] + " = " + names[id] + " != 0;").join("\n") : "";
    // The prefix isolates exports from runtime symbols. Combining duplicate names is a build error.
    const exportAttribute = _wasm ? '#[cfg(target_arch = "wasm32")]\n// SAFETY: this generated module defines this prefixed export exactly once.\n#[unsafe(export_name = "mu_' + _ir.name + '")]\n' : "";
    // Prefix Rust identifiers as well, so JavaScript names such as match/self remain legal.
    return exportAttribute + "#[allow(non_snake_case, unused_variables, unused_parens)]\npub " + (_wasm ? 'extern "C" ' : "") + "fn mu_" + _ir.name + "(" + parameters + ") -> " + (_wasm && _ir.result === "Boolean" ? "i32" : type[_ir.result]) + " {\n" + runtime + "\n" + conversions + "\n" + body + "\n}";
}
