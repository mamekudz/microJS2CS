import { CppParameterAttribute } from "./cpp-parameters.mjs";
// Only verified scalar IR reaches these printers; neither printer reads an AST.
const CS = {
    visibility: "public ", type: { Number64: "double", Boolean: "bool" },
    intrinsic: { "number.sqrt": "System.Math.Sqrt", "number.round": "MuJs.Runtime.Round", "number.floor": "System.Math.Floor", "number.ceil": "System.Math.Ceiling", "number.trunc": "System.Math.Truncate", "number.abs": "System.Math.Abs", "number.sign": "MuJs.Runtime.Sign", "number.min": "MuJs.Runtime.Min", "number.max": "MuJs.Runtime.Max" },
    infinity: "double.PositiveInfinity"
};
const CPP = {
    visibility: "", type: { Number64: "double", Boolean: "bool" },
    intrinsic: { "number.sqrt": "std::sqrt", "number.round": "mu_js::round", "number.floor": "std::floor", "number.ceil": "std::ceil", "number.trunc": "std::trunc", "number.abs": "std::abs", "number.sign": "mu_js::sign", "number.min": "mu_js::min", "number.max": "mu_js::max" },
    infinity: "std::numeric_limits<double>::infinity()"
};
function _Emit(_ir, _target, _static) {
    // Renaming locals also avoids C# restrictions on nested variable shadowing.
    const used = new Set(_ir.symbols.map(s => s.name));
    const names = _ir.symbols.map(s => {
        if (s.kind === "parameter") return s.name;
        let name = "muLocal" + s.id;
        while (used.has(name)) name += "_";
        used.add(name);
        return name;
    });
    const Expr = n => {
        switch (n.kind) {
        case "Constant": return n.type === "Boolean" ? n.value : n.value === "Infinity" ? _target.infinity : /[.eE]/.test(n.value) ? n.value : n.value + ".0";
        case "Read": return names[n.symbol];
        case "Unary": return n.operator + "(" + Expr(n.operand) + ")";
        case "Intrinsic": return _target.intrinsic[n.operation] + "(" + (n.operands ? (_target === CPP ? "{" : "") + n.operands.map(Expr).join(", ") + (_target === CPP ? "}" : "") : Expr(n.operand)) + ")";
        case "Binary": case "ShortCircuit": return "(" + Expr(n.left) + " " + ({ "===": "==", "!==": "!=" }[n.operator] ?? n.operator) + " " + Expr(n.right) + ")";
        case "Select": return "(" + Expr(n.condition) + " ? " + Expr(n.consequent) + " : " + Expr(n.alternate) + ")";
        default: throw new Error("Invalid scalar IR expression: " + n.kind);
        }
    };
    const Statements = nodes => nodes.map(Statement).join("\n");
    const Braces = nodes => "{\n" + Statements(nodes) + "\n}";
    const Statement = n => {
        switch (n.kind) {
        case "Block": return Braces(n.statements);
        case "Return": return "return " + Expr(n.value) + ";";
        case "Initialize": return _target.type[_ir.symbols[n.symbol].type] + " " + names[n.symbol] + " = " + Expr(n.value) + ";";
        case "If": return "if (" + Expr(n.condition) + ") " + Braces(n.consequent) + (n.alternate ? " else " + Braces(n.alternate) : "");
        default: throw new Error("Invalid scalar IR statement: " + n.kind);
        }
    };
    const body = Braces(_ir.body.statements);
    const parameters = _ir.parameters.map(id => (_target === CPP ? CppParameterAttribute(names[id], body) : "") + _target.type[_ir.symbols[id].type] + " " + names[id]).join(", ");
    return _target.visibility + (_static ? "static " : "") + _target.type[_ir.result] + " " + _ir.name + "(" + parameters + ") " + body;
}
export function EmitPureCs(_ir, _static = false) { return _Emit(_ir, CS, _static); }
export function EmitPureCpp(_ir, _static = false) { return _Emit(_ir, CPP, _static); }
