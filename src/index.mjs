const NAME = /^[A-Za-z_][A-Za-z0-9_]*$/;
const TYPE = /^[A-Za-z_][A-Za-z0-9_]*(?:\.[A-Za-z_][A-Za-z0-9_]*)*(?:\[\])*$/;

function _Fail(_code) {
    const message = typeof String.prototype.i18xTrans === "function"
        ? "Unsupported annotated method syntax.<context=\"converter diagnostic\"/>".i18xTrans()
        : "Unsupported annotated method syntax.";
    throw Object.assign(new SyntaxError(message), { code: _code });
}

// Shared statements are deliberately limited to expressions with matching C# syntax.
function _Expression(_source, _names) {
    const operand = "(?:[A-Za-z_][A-Za-z0-9_]*|(?:0|[1-9][0-9]*)(?:\\.[0-9]+)?)";
    const expression = new RegExp("^" + operand + "(?:\\s*[+*-]\\s*" + operand + ")*$");
    if (!expression.test(_source) || /\+\+|--/.test(_source)) _Fail("UNSUPPORTED_SHARED_BODY");
    for (const identifier of _source.match(/[A-Za-z_][A-Za-z0-9_]*/g) || []) {
        if (!_names.has(identifier)) _Fail("UNSUPPORTED_SHARED_BODY");
    }
    return _source;
}

function _SharedLine(_line, _names, _returnType) {
    const statement = _line.trim();
    if (statement.startsWith("//") && !statement.startsWith("//@")) return _line;
    const result = /^return(?:\s+(.+?))?\s*;$/.exec(statement);
    if (result && Boolean(result[1]) === (_returnType !== "void")) {
        return result[1] ? "    return " + _Expression(result[1].trim(), _names) + ";" : "    return;";
    }
    const local = /^(?:var|let|const)\s+\/\*#([^*]+)\*\/\s*([A-Za-z_]\w*)\s*=\s*(.+?);$/.exec(statement);
    if (local && TYPE.test(local[1]) && local[1] !== "void" && !_names.has(local[2])) {
        const initializer = _Expression(local[3].trim(), _names);
        _names.add(local[2]);
        return "    " + local[1] + " " + local[2] + " = " + initializer + ";";
    }
    _Fail("UNSUPPORTED_SHARED_BODY");
}

function _Body(_source, _names, _returnType) {
    const lines = [];
    let section = null;
    let hasTarget = false;
    let hasVariant = false;
    for (const line of _source.split(/\r?\n/)) {
        const marker = line.trim();
        if (marker === "/*@ONLY_ANY_OF:UCS" || marker === "//@ONLY_ANY_OF:WJS") {
            if (section !== null) _Fail("NESTED_VARIANT");
            hasVariant = true;
            section = marker.endsWith("UCS") ? "UCS" : "WJS";
            if (section === "UCS") hasTarget = true;
        } else if (marker === "//@END*/" || marker === "//@END") {
            if (section !== (marker.endsWith("*/") ? "UCS" : "WJS")) _Fail("INVALID_END");
            section = null;
        } else if (/^(?:\/\/|\/\*)@/.test(marker)) {
            _Fail("UNSUPPORTED_DIRECTIVE");
        } else if (section === "UCS") {
            lines.push(line);
        } else if (section === null && marker) {
            lines.push(_SharedLine(line, _names, _returnType));
        }
    }
    if (section !== null || (hasVariant && !hasTarget)) _Fail("MISSING_VARIANT_BOUNDARY");
    return lines;
}

/** Emit one public instance method from an ordinary annotated function. */
export function ConvertMethod(_name, _method) {
    if (typeof _name !== "string" || !NAME.test(_name) || typeof _method !== "function") {
        _Fail("INVALID_METHOD");
    }
    const source = Function.prototype.toString.call(_method);
    const match = /^function\s*(?:[A-Za-z_]\w*\s*)?\(([^()]*)\)\s*(?:\/\*#([^*]+)\*\/\s*)?\{([\s\S]*)\}$/.exec(source);
    if (!match) _Fail("UNSUPPORTED_SIGNATURE");
    const [, parameters, returnType = "void", body] = match;
    if (!TYPE.test(returnType)) _Fail("UNSUPPORTED_TYPE");
    const declarations = [];
    const names = new Set();
    if (parameters.trim()) {
        for (const parameter of parameters.split(",")) {
            const parts = /^\s*\/\*#([^*]+)\*\/\s*([A-Za-z_]\w*)\s*$/.exec(parameter);
            if (!parts || !TYPE.test(parts[1]) || parts[1] === "void") _Fail("UNSUPPORTED_PARAMETER");
            names.add(parts[2]);
            declarations.push(parts[1] + " " + parts[2]);
        }
    }
    return ["public " + returnType + " " + _name + "(" + declarations.join(", ") + ") {",
        ..._Body(body, names, returnType), "}"].join("\n");
}
