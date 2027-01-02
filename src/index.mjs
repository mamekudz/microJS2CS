const NAME = /^[A-Za-z_][A-Za-z0-9_]*$/;
export { ConvertMethodSource, SelectSource } from "./source.mjs";
export { ConvertClass } from "./class.mjs";
export const CppRuntimeHeader = new URL("./runtime/cpp/mu_js_runtime.hpp", import.meta.url);
export const CsRuntimeSource = new URL("./runtime/cs/MuJsRuntime.cs", import.meta.url);
export const RustRuntimeSource = new URL("./runtime/rust/mu_js_runtime.rs", import.meta.url);
export const JavaRuntimeSource = new URL("./runtime/java/MuJs.java", import.meta.url);
const TYPE = /^[A-Za-z_][A-Za-z0-9_]*(?:\.[A-Za-z_][A-Za-z0-9_]*)*(?:\[\])*$/;

function _Fail(_code) {
    const message = typeof String.prototype.i18xTrans === "function"
        ? "Unsupported annotated method syntax.<context=\"converter diagnostic\"/>".i18xTrans()
        : "Unsupported annotated method syntax.";
    throw Object.assign(new SyntaxError(message), { code: _code });
}

// Read one supported operand at a time so member rewrites also work inside arithmetic.
function _Operand(_source, _names) {
    const number = /^(?:0|[1-9]\d*)(?:\.\d+)?/.exec(_source);
    if (number) return { text: number[0], size: number[0].length };

    const root = /^Math\.sqrt\(\s*([A-Za-z_]\w*|\d+(?:\.\d+)?)\s*\)/.exec(_source);
    if (root && !_names.has("Math") && (_names.has(root[1]) || /^\d/.test(root[1]))) {
        return { text: "System.Math.Sqrt(" + root[1] + ")", size: root[0].length };
    }
    const keys = /^\/\*#Dictionary\*\/\s*Object\.keys\(\s*([A-Za-z_]\w*)\s*\)\.length/.exec(_source);
    if (keys && !_names.has("Object") && _names.has(keys[1])) {
        return { text: keys[1] + ".Count", size: keys[0].length };
    }
    const name = /^[A-Za-z_]\w*/.exec(_source)?.[0];
    if (!_names.has(name)) _Fail("UNSUPPORTED_SHARED_BODY");
    const type = _names.get(name);
    const tail = _source.slice(name.length);
    const isString = ["string", "System.String"].includes(type);
    const split = /^\.split\(\s*("(?:[^"\\\x00-\x1f]|\\["\\])*")\s*\)\.length/.exec(tail);
    if (isString && split && split[1] !== '""') {
        return { text: name + ".Split(new string[] { " + split[1] +
            " }, System.StringSplitOptions.None).Length", size: name.length + split[0].length };
    }
    const members = [
        [".length", ".Length", isString || type.endsWith("[]")],
        ["./*#List*/length", ".Count", true],
        ["./*#Queue*/shift()", ".Dequeue()", true],
        ["./*#Stack*/pop()", ".Pop()", true]
    ];
    for (const [js, cs, allowed] of members) {
        if (allowed && tail.startsWith(js)) return { text: name + cs, size: name.length + js.length };
    }
    return { text: name, size: name.length };
}

function _Expression(_source, _names) {
    let remaining = _source;
    let result = "";
    while (true) {
        const { text, size } = _Operand(remaining, _names);
        result += text;
        remaining = remaining.slice(size);
        if (!remaining) return result;
        const operator = /^\s*[+*-]\s*/.exec(remaining);
        if (!operator) _Fail("UNSUPPORTED_SHARED_BODY");
        result += operator[0];
        remaining = remaining.slice(operator[0].length);
    }
}

function _SharedLine(_line, _names, _returnType, _types) {
    const statement = _line.trim();
    if (statement.startsWith("//") && !statement.startsWith("//@")) return _line;
    const append = /^([A-Za-z_]\w*)\.\/\*#List\*\/push\((.+)\);$/.exec(statement);
    if (append && _names.has(append[1])) {
        return "    " + append[1] + ".Add(" + _Expression(append[2].trim(), _names) + ");";
    }
    const result = /^return(?:\s+(.+?))?\s*;$/.exec(statement);
    if (result && Boolean(result[1]) === (_returnType !== "void")) {
        return result[1] ? "    return " + _Expression(result[1].trim(), _names) + ";" : "    return;";
    }
    const local = /^(?:var|let|const)\s+(?:\/\*#([^*]+)\*\/\s*)?([A-Za-z_]\w*)\s*=\s*(.+?);$/.exec(statement);
    const type = local && (_types[local[2]] ?? local[1]);
    if (local && type && TYPE.test(type) && type !== "void" && !_names.has(local[2])) {
        const initializer = _Expression(local[3].trim(), _names);
        _names.set(local[2], type);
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
        const cs = marker === "/*@ONLY_ANY_OF:CS" || marker === "/*@ONLY_ANY_OF:UCS";
        const js = marker === "//@ONLY_ANY_OF:JS" || marker === "//@ONLY_ANY_OF:WJS";
        if (cs || js) {
            if (section !== null) _Fail("NESTED_VARIANT");
            hasVariant = true;
            section = cs ? "CS" : "JS";
            if (section === "CS") hasTarget = true;
        } else if (marker === "//@END*/" || marker === "//@END") {
            if (section !== (marker.endsWith("*/") ? "CS" : "JS")) _Fail("INVALID_END");
            section = null;
        } else if (/^(?:\/\/|\/\*)@/.test(marker)) {
            _Fail("UNSUPPORTED_DIRECTIVE");
        } else if (section === "CS") {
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
    const names = new Map();
    if (parameters.trim()) {
        for (const parameter of parameters.split(",")) {
            const parts = /^\s*(?:\/\*#([^*]+)\*\/\s*)?([A-Za-z_]\w*)\s*$/.exec(parameter);
            const type = parts && (types[parts[2]] ?? parts[1]);
            if (!parts || !type || !TYPE.test(type) || type === "void" || names.has(parts[2])) _Fail("UNSUPPORTED_PARAMETER");
            names.set(parts[2], type);
            declarations.push(type + " " + parts[2]);
        }
    }
    return ["public " + returnType + " " + _name + "(" + declarations.join(", ") + ") {",
        ..._Body(body, names, returnType, types), "}"].join("\n");
}

export const SwiftRuntimeSource = new URL("./runtime/swift/MuScalar.swift", import.meta.url);

export { AnalyzeProject, ConvertProject, CompileXXL2JS, ProjectDiagnostic } from "./xxl2js.mjs";
export { DescribeNativeType } from "./native-types.mjs";
