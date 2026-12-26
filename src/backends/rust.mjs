// Rust and wasm32 use the same verified scalar IR. No AST or host calls enter here.
export function EmitPureRust(_ir, _wasm = false) {
    const type = { Number64: "f64", Boolean: "bool" };
    const names = _ir.symbols.map(s => "mu_value_" + s.id);
    const helpers = new Set();
    const Binary = (op, left, right) => {
        if (["&", "|", "^", "<<", ">>", ">>>"].includes(op)) {
            helpers.add("to_int32");
            const a = "mu_js_to_int32(" + left + ")", b = "mu_js_to_int32(" + right + ")";
            if (op === ">>>") return "((" + a + " as u32 >> (" + b + " as u32 & 31)) as f64)";
            if (op === "<<") return "(" + a + ".wrapping_shl(" + b + " as u32 & 31) as f64)";
            return "((" + a + " " + op + " " + (op === ">>" ? "(" + b + " as u32 & 31)" : b) + ") as f64)";
        }
        return "(" + left + " " + ({ "===": "==", "!==": "!=" }[op] ?? op) + " " + right + ")";
    };
    const Expr = n => {
        switch (n.kind) {
        case "Constant": return n.type === "Boolean" ? n.value : n.value === "Infinity" ? "f64::INFINITY" : n.value + "_f64";
        case "Read": return names[n.symbol];
        case "Unary":
            if (n.operator === "~") { helpers.add("to_int32"); return "((!mu_js_to_int32(" + Expr(n.operand) + ")) as f64)"; }
            return n.operator === "+" ? "(" + Expr(n.operand) + ")" : n.operator + "(" + Expr(n.operand) + ")";
        case "Binary": return "{ let mu_left = " + Expr(n.left) + "; let mu_right = " + Expr(n.right) + "; " + Binary(n.operator, "mu_left", "mu_right") + " }";
        case "ShortCircuit": return "(" + Expr(n.left) + " " + n.operator + " " + Expr(n.right) + ")";
        case "Assign": {
            const name = names[n.symbol];
            if (n.operator === "=") return "{ let mu_right = " + Expr(n.value) + "; " + name + " = mu_right; " + name + " }";
            const op = n.operator === "++" ? "+" : n.operator === "--" ? "-" : n.operator.slice(0, -1);
            return "{ let mu_left = " + name + "; let mu_right = " + Expr(n.value) + "; " + name + " = " + Binary(op, "mu_left", "mu_right") + "; " + (n.prefix ? name : "mu_left") + " }";
        }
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
    const Ends = nodes => nodes.some(n => ["Return", "Break", "Continue"].includes(n.kind) || n.kind === "Block" && Ends(n.statements) || n.kind === "If" && n.alternate && Ends(n.consequent) && Ends(n.alternate));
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
    let loopId = 0;
    const loops = [];
    const Statement = n => {
        switch (n.kind) {
        case "Evaluate": return "let _ = " + Expr(n.value) + ";";
        case "Break": return "break 'mu_loop_" + loops.at(-1) + ";";
        case "Continue": return "break 'mu_body_" + loops.at(-1) + ";";
        case "Loop": {
            const id = loopId++;
            loops.push(id);
            const body = Statements(n.body);
            loops.pop();
            const condition = Expr(n.condition);
            return "{\n" + Statements(n.init) + "\n'mu_loop_" + id + ": loop {\n" + (n.mode === "DoWhileStatement" ? "" : "if !(" + condition + ") { break; }\n") + "'mu_body_" + id + ": {\n" + body + "\n}\n" + (n.update ? "let _ = " + Expr(n.update) + ";\n" : "") + (n.mode === "DoWhileStatement" ? "if !(" + condition + ") { break; }\n" : "") + "}\n}";
        }
        case "Block": return Braces(n.statements);
        case "Return": return "return " + (_wasm && _ir.result === "Boolean" ? "i32::from(" + Expr(n.value) + ")" : Expr(n.value)) + ";";
        case "Initialize": return "let " + (_ir.symbols[n.symbol].mutable ? "mut " : "") + names[n.symbol] + ": " + type[_ir.symbols[n.symbol].type] + " = " + Expr(n.value) + ";";
        case "If": return "if " + Expr(n.condition) + " " + Braces(n.consequent) + (n.alternate ? " else " + Braces(n.alternate) : "");
        default: throw new Error("Invalid scalar Rust IR statement: " + n.kind);
        }
    };
    const body = Statements(_ir.body.statements);
    const runtime = [...helpers].map(name => {
        if (name === "to_int32") return `fn mu_js_to_int32(value: f64) -> i32 {
    if !value.is_finite() || value == 0.0 { return 0; }
    let mut low = value.trunc() % 4294967296.0;
    if low < 0.0 { low += 4294967296.0; }
    if low >= 2147483648.0 { low -= 4294967296.0; }
    low as i32
}`;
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
    const parameters = _ir.parameters.map(id => (_ir.symbols[id].mutable && !(_wasm && _ir.symbols[id].type === "Boolean") ? "mut " : "") + names[id] + ": " + (_wasm && _ir.symbols[id].type === "Boolean" ? "i32" : type[_ir.symbols[id].type])).join(", ");
    const conversions = _wasm ? _ir.parameters.filter(id => _ir.symbols[id].type === "Boolean").map(id => "let " + (_ir.symbols[id].mutable ? "mut " : "") + names[id] + " = " + names[id] + " != 0;").join("\n") : "";
    // The prefix isolates exports from runtime symbols. Combining duplicate names is a build error.
    const exportAttribute = _wasm ? '#[cfg(target_arch = "wasm32")]\n// SAFETY: this generated module defines this prefixed export exactly once.\n#[unsafe(export_name = "mu_' + _ir.name + '")]\n' : "";
    // Prefix Rust identifiers as well, so JavaScript names such as match/self remain legal.
    // JS permits overwritten initial values and unreachable loop tails. Preserve
    // their semantics without treating these generated-code lints as failures.
    return exportAttribute + "#[allow(non_snake_case, unused_variables, unused_parens, unused_labels, unused_assignments, unused_mut, unreachable_code)]\npub " + (_wasm ? 'extern "C" ' : "") + "fn mu_" + _ir.name + "(" + parameters + ") -> " + (_wasm && _ir.result === "Boolean" ? "i32" : type[_ir.result]) + " {\n" + runtime + "\n" + conversions + "\n" + body + "\n}";
}
