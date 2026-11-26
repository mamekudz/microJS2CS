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

function _SharedLine(_line, _names, _returnType, _types) {
    const statement = _line.trim();
    if (statement.startsWith("//") && !statement.startsWith("//@")) return _line;
    const result = /^return(?:\s+(.+?))?\s*;$/.exec(statement);
    if (result && Boolean(result[1]) === (_returnType !== "void")) {
        return result[1] ? "    return " + _Expression(result[1].trim(), _names) + ";" : "    return;";
    }
    const local = /^(?:var|let|const)\s+(?:\/\*#([^*]+)\*\/\s*)?([A-Za-z_]\w*)\s*=\s*(.+?);$/.exec(statement);
    const type = local && (_types[local[2]] ?? local[1]);
    if (local && type && TYPE.test(type) && type !== "void" && !_names.has(local[2])) {
        const initializer = _Expression(local[3].trim(), _names);
        _names.add(local[2]);
        return "    " + type + " " + local[2] + " = " + initializer + ";";
    }
    _Fail("UNSUPPORTED_SHARED_BODY");
}

function _Body(_source, _names, _returnType, _types) {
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
            lines.push(_SharedLine(line, _names, _returnType, _types));
        }
    }
    if (section !== null || (hasVariant && !hasTarget)) _Fail("MISSING_VARIANT_BOUNDARY");
    return lines;
}

// Accept JSON and the historical object notation with bare identifier keys.
// Values remain JSON: no eval, expressions, calls or executable properties.
function _Metadata(_source) {
    const types = Object.create(null);
    let returnType;
    let header = true;
    const lines = [];
    for (const line of _source.split(/\r?\n/)) {
        const match = /^\s*\/\/@(?:UCS|CS):\s*(.*)$/.exec(line);
        if (match) {
            if (!header) _Fail("INVALID_METADATA_POSITION");
            let metadata;
            try {
                const json = match[1].replace(/"(?:\\.|[^"\\])*"|([A-Za-z_]\w*)\s*:/g,
                    (_token, _key) => _key ? JSON.stringify(_key) + ":" : _token);
                metadata = JSON.parse(json);
            } catch {
                _Fail("INVALID_METADATA");
            }
            if (!metadata || Array.isArray(metadata) || typeof metadata !== "object") _Fail("INVALID_METADATA");
            for (const key of Object.keys(metadata)) {
                if (key === "returnType") {
                    if (typeof metadata[key] !== "string" || !TYPE.test(metadata[key])) _Fail("UNSUPPORTED_TYPE");
                    returnType = metadata[key];
                } else if (key === "types") {
                    const entries = metadata[key];
                    if (!entries || Array.isArray(entries) || typeof entries !== "object") _Fail("INVALID_METADATA");
                    for (const [name, type] of Object.entries(entries)) {
                        if (!NAME.test(name) || typeof type !== "string" || !TYPE.test(type) || type === "void") _Fail("UNSUPPORTED_TYPE");
                        types[name] = type;
                    }
                } else {
                    _Fail("UNSUPPORTED_METADATA_KEY");
                }
            }
        } else {
            if (line.trim() && !/^\s*\/\/(?!@)/.test(line)) header = false;
            lines.push(line);
        }
    }
    return { types, returnType, body: lines.join("\n") };
}

/** Emit one public instance method from an ordinary annotated function. */
export function ConvertMethod(_name, _method) {
    if (typeof _name !== "string" || !NAME.test(_name) || typeof _method !== "function") {
        _Fail("INVALID_METHOD");
    }
    const source = Function.prototype.toString.call(_method);
    const match = /^function\s*(?:[A-Za-z_]\w*\s*)?\(([^()]*)\)\s*(?:\/\*#([^*]+)\*\/\s*)?\{([\s\S]*)\}$/.exec(source);
    if (!match) _Fail("UNSUPPORTED_SIGNATURE");
    const [, parameters, annotatedReturnType = "void", sourceBody] = match;
    const { types, returnType: metadataReturnType, body } = _Metadata(sourceBody);
    const returnType = metadataReturnType ?? annotatedReturnType;
    if (!TYPE.test(returnType)) _Fail("UNSUPPORTED_TYPE");
    const declarations = [];
    const names = new Set();
    if (parameters.trim()) {
        for (const parameter of parameters.split(",")) {
            const parts = /^\s*(?:\/\*#([^*]+)\*\/\s*)?([A-Za-z_]\w*)\s*$/.exec(parameter);
            const type = parts && (types[parts[2]] ?? parts[1]);
            if (!parts || !type || !TYPE.test(type) || type === "void" || names.has(parts[2])) _Fail("UNSUPPORTED_PARAMETER");
            names.add(parts[2]);
            declarations.push(type + " " + parts[2]);
        }
    }
    return ["public " + returnType + " " + _name + "(" + declarations.join(", ") + ") {",
        ..._Body(body, names, returnType, types), "}"].join("\n");
}
