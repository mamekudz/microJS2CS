import { EmitInteger } from './backends/integer.mjs';
import { EmitSwift } from './backends/swift.mjs';
import { EmitReference } from './backends/reference.mjs';
import { ValidateSourceArtifact } from "./source-artifact.mjs";
import { CppParameterAttribute } from "./backends/cpp-parameters.mjs";
import { parse } from "acorn";
import { CppType, CppParameterType, CppReferenceCollection } from "./cpp-types.mjs";
import { BuildPureIR } from "./ir/pure.mjs";
import { EmitPureCs, EmitPureCpp } from "./backends/pure.mjs";
import { EmitPureRust } from "./backends/rust.mjs";
import { EmitRustCompatibility } from "./backends/rust-compat.mjs";
import { EmitJava } from "./backends/java.mjs";
import { EmitPhp } from './backends/php.mjs';
import { EmitPortableScalar } from './backends/portable-scalar.mjs';
import { LanguageRegistry, ResolveTarget } from './languages.mjs';

const NATIVE_VARIANT_TAGS = new Set([...LanguageRegistry.filter(l => l.id !== 'javascript').map(l => l.tag), 'UCS', 'WASM']);

export function Fail(_code, _detail = "") {
    const message = typeof String.prototype.i18xTrans === "function"
        ? 'Unsupported annotated source: <detail/><context="converter diagnostic"/>'.i18xTrans({ detail: String(_detail) })
        : "Unsupported annotated source: " + _detail;
    throw Object.assign(new SyntaxError(message), { code: _code });
}
export function Name(_name) {
    if (!/^[A-Za-z_]\w*$/.test(_name)) Fail("INVALID_IDENTIFIER", _name);
    return _name;
}
export function Type(_type) {
    if (typeof _type !== "string" || !/^(?:const )?[\w.]+(?:<[\w.,<>\[\] ]+>)?(?:\[[,]*\])*\??$/.test(_type)) Fail("UNSUPPORTED_TYPE", _type);
    return _type;
}
function _Data(_node) {
    if (_node.type === "Literal" && !_node.regex) return _node.value;
    if (_node.type === "ArrayExpression") return _node.elements.map(_Data);
    if (_node.type === "ObjectExpression") return Object.fromEntries(_node.properties.map(p => {
        if (p.type !== "Property" || p.computed || p.method || p.kind !== "init") Fail("INVALID_METADATA");
        return [p.key.name ?? p.key.value, _Data(p.value)];
    }));
    Fail("INVALID_METADATA");
}
// Select original target blocks without ever parsing activated C# as JavaScript.
export function SelectSource(_source, _variants = ["UCS"]) {
    const raw = new Map(), lines = [];
    let block = null, active = true, native = false, buffered = [];
    const Flush = () => {
        if (!buffered.length) return;
        const key = "__muNative" + raw.size;
        raw.set(key, buffered.join("\n"));
        lines.push(key + "();");
        buffered = [];
    };
    for (const line of _source.split(/\r?\n/)) {
        const tag = /^\s*(\/\/|\/\*)@(ONLY|NEVER)_(ANY|ALL)_OF:(.*)$/.exec(line);
        if (tag) {
            if (block) Fail("NESTED_VARIANT");
            block = tag[1];
            const tags = tag[4].split(",").map(s => s.trim());
            const match = tag[3] === "ANY" ? tags.some(t => _variants.includes(t)) : tags.every(t => _variants.includes(t));
            active = tag[2] === "ONLY" ? match : !match;
            native = tags.some(t => NATIVE_VARIANT_TAGS.has(t)) && !tags.some(t => ["JS", "WJS"].includes(t));
        } else if (/^\s*\/\/@END(?:\*\/)?\s*$/.test(line)) {
            if (!block || (line.trim().endsWith("*/") !== (block === "/*"))) Fail("INVALID_END");
            Flush(); block = null; active = true; native = false;
        } else if (active) {
            if (native) buffered.push(line);
            else lines.push(line);
        }
    }
    if (block) Fail("MISSING_VARIANT_BOUNDARY");
    return { source: lines.join("\n"), raw };
}

/** Compile inert annotated function text; engine symbols are supplied by the containing class. */
export function ConvertMethodSource(_name, _source, _context = {}) {
    if (typeof _source === "string") return _ConvertMethodSource(_name, _source, _context);
    const artifact = ValidateSourceArtifact(_source);
    try {
        const generatedText = _ConvertMethodSource(_name, artifact.text, _context);
        if (_context.sourceMap) _context.sourceMap.push({ method: _name, sourceId: artifact.sourceId, precision: "method", generatedStart: 0, generatedEnd: generatedText.length, generatedText, inputMappings: artifact.mappings.map(m => ({ ...m })) });
        return generatedText;
    } catch (error) {
        error.origin = { sourceId: artifact.sourceId, precision: "method", ranges: artifact.mappings.map(m => ({ start: m.originalStart, end: m.originalEnd, line: m.line, column: m.column })) };
        throw error;
    }
}
function _ConvertMethodSource(_name, _source, _context = {}) {
    Name(_name);
    if (typeof _source !== "string" || _source.length > 4_000_000) Fail("INVALID_SOURCE");
    if (_source.includes("####C####")) Fail("FILTERED_SOURCE", "Use the annotated source before the build filter.");
    if (_context.target !== undefined) _context = { ..._context, target: ResolveTarget(_context.target) };
    const cpp = _context.target === "cpp";
    const rust = ["rust", "wasm"].includes(_context.target);
    const java = _context.target === "java";
    const swift = _context.target === "swift";
    const portable = ['python', 'kotlin', 'go', 'php'].includes(_context.target);
    if (java && /^\s*\/\*@(?:ONLY|NEVER)_(?:ANY|ALL)_OF:[^\n]*(?:UCS|CS|CPP|RUST|WASM)/m.test(_source) && !/@(?:ONLY|NEVER)_(?:ANY|ALL)_OF:[^\n]*JAVA/.test(_source)) Fail("MISSING_JAVA_VARIANT");
    if (rust && /^\s*\/\*@(?:ONLY|NEVER)_(?:ANY|ALL)_OF:[^\n]*(?:UCS|CS|CPP)/m.test(_source) && !/@(?:ONLY|NEVER)_(?:ANY|ALL)_OF:[^\n]*(?:RUST|WASM)/.test(_source)) Fail("MISSING_RUST_VARIANT");
    const TargetType = type => cpp ? CppType(type, _context) : Type(type);
    if (cpp && /@ONLY_(?:ANY|ALL)_OF:[^\n]*(?:UCS|CS)/.test(_source) && !/@ONLY_(?:ANY|ALL)_OF:[^\n]*CPP/.test(_source)) Fail("MISSING_CPP_VARIANT");
    if (swift && /@(?:ONLY|NEVER)_(?:ANY|ALL)_OF:/.test(_source)) Fail("SWIFT_VARIANTS_UNSUPPORTED");
    const selected = SelectSource(_source, _context.variants ?? (portable ? [_context.target.toUpperCase()] : swift ? ["SWIFT"] : java ? ["JAVA"] : rust ? (_context.target === "wasm" ? ["RUST", "WASM"] : ["RUST"]) : cpp ? ["CPP"] : ["UCS"]));
    const source = "(" + selected.source + "\n)";
    const comments = [];
    let node;
    try { node = parse(source, { ecmaVersion: 2022, onComment: comments, allowSuperOutsideMethod: swift && !!_context.swiftBase }).body[0].expression; }
    catch (error) { Fail("SOURCE_SYNTAX", error.message); }
    if (node.type !== "FunctionExpression" || node.async || node.generator) Fail("UNSUPPORTED_SIGNATURE");
    const parents = new WeakMap();
    const Parent = n => {
        for (const value of Object.values(n)) {
            for (const child of Array.isArray(value) ? value : [value]) if (child?.type) { parents.set(child, n); Parent(child); }
        }
    };
    Parent(node);
    const metadata = { types: { ..._context.types }, casts: {}, usings: [] };
    for (const comment of comments) {
        const match = /^@(UCS|CS):\s*(.*)$/.exec(comment.value);
        if (!match) continue;
        let value;
        try { value = _Data(parse("(" + match[2] + ")", { ecmaVersion: 2022 }).body[0].expression); }
        catch { Fail("INVALID_METADATA"); }
        Object.assign(metadata.types, value.types);
        Object.assign(metadata.casts, value.casts);
        metadata.returnType = value.returnType ?? metadata.returnType;
        metadata.usings.push(...(value.usings ?? []));
    }
    const Before = n => {
        const c = comments.findLast(c => c.end <= n.start && /^\s*$/.test(source.slice(c.end, n.start)));
        if (c?.value.startsWith("#")) return c.value.slice(1);
        if (c && (c.value === _context.className || _context.legacyTypeComments?.includes(c.value))) return c.value;
    };
    const signatureEnd = source.lastIndexOf(")", node.body.start);
    const result = Type(metadata.returnType ?? comments.find(c => c.start > signatureEnd && c.end <= node.body.start && c.value.startsWith("#"))?.value.slice(1) ?? (rust && _context.rustDynamicValues ? "value" : "void"));
    const types = new Map(Object.entries(metadata.types));
    if(portable)node.params=node.params.map((p,i)=>_context.portableOptionalParameters?.includes(i)&&p.type==='Identifier'?{type:'AssignmentPattern',left:p,right:{type:'Identifier',name:'undefined',start:p.end,end:p.end},start:p.start,end:p.end}:p);
    const parameters = node.params.map((p, parameterIndex) => {
        const id = p.type === "AssignmentPattern" ? p.left : p.type === "RestElement" ? p.argument : p;
        if (portable && (p.type === "RestElement" || ["ObjectPattern","ArrayPattern"].includes(id.type))) return {name:"mu_parameter_"+parameterIndex,type:"key",value:null};
        if (id.type !== "Identifier") {
            if(rust && _context.rustDynamicValues && ["ObjectPattern","ArrayPattern"].includes(id.type))return {name:"mu_parameter_"+parameterIndex,type:"value",value:p.type==="AssignmentPattern"?p.right:null};
            Fail("UNSUPPORTED_PARAMETER");
        }
        const type = Type(metadata.types[id.name] ?? Before(id) ?? (rust && _context.rustDynamicValues ? "value" : undefined));
        types.set(id.name, type);
        return { name: Name(id.name), type, value: p.type === "AssignmentPattern" ? p.right : null };
    });
    if (portable) {
        if (_context.referenceCompatibility || selected.raw.size || Object.keys(metadata.casts).length) Fail('PORTABLE_SCALAR_PROFILE', _context.target);
        if (['int','uint'].includes(result) || parameters.some(p => ['int','uint'].includes(p.type)))
            return EmitInteger(node, _name, parameters, result, _context, Fail);
        const ir = BuildPureIR(node, { name: _name, parameters, result, localType: id => metadata.types[id.name] ?? Before(id), fail: Fail, functions: _context.portableFunctions, shadowedGlobals:_context.portableGlobalNames, collections:true, updates:true, denseArrayMethods:_context.target==='php', partialApplication:_context.target==='php', mutable:_context.target==='php' });
        if (!ir) Fail('PORTABLE_SCALAR_PROFILE', _context.target + ': direct scalar profile; other forms are pending');
        if (_context.target === 'php') return EmitPhp(ir, Fail, _context.portableClassReceiver);
        return EmitPortableScalar(ir, _context.target, _context.portableClassReceiver);
    }
    if (_context.referenceCompatibility) {
        if (_context.target && !['cs','cpp'].includes(_context.target)) Fail('UNSUPPORTED_REFERENCE_TARGET');
        return EmitReference(node, { name: _name, source, before: Before, metadata, parameters, result, fail: Fail, context: _context, raw: selected.raw });
    }
    if (swift) return EmitSwift(node, { name: _name, source, before: Before, metadata, parameters, result, fail: Fail, context: _context, raw: selected.raw });
    if (java) return EmitJava(node, { name: _name, source, before: Before, metadata, parameters, result, fail: Fail, context: _context, raw: selected.raw });
    // Null defaults are portable; allocating defaults need a separate C# contract.
    for (const p of parameters) if (cpp && CppReferenceCollection(p.type, _context) && p.value && !(p.value.type === "Literal" && p.value.value === null)) Fail("UNSUPPORTED_CPP_COLLECTION_DEFAULT", p.name);
    // Explicit cast annotations and native blocks remain on the compatibility path.
    if (!_context.rustInternal && !_context.rustCompatibility && !selected.raw.size && !comments.some(c => c.value.startsWith("#(")) && !Object.keys(metadata.casts).length) {
        const ir = BuildPureIR(node, { name: _name, parameters, result, localType: id => metadata.types[id.name] ?? Before(id), fail: Fail, mutable: rust });
        if (ir) return rust ? EmitPureRust(ir, _context.target === "wasm") : (cpp ? EmitPureCpp : EmitPureCs)(ir, _context.static);
    }
    if (rust) return EmitRustCompatibility(node, { name: _name, source, before: Before, metadata, parameters, result, fail: Fail, context: _context, raw: selected.raw });
    const MemberName = n => n.computed ? (n.property.type === "Literal" ? n.property.value : null) : n.property.name;
    const GetType = n => {
        if (!n) return "";
        if (n.type === "Identifier") return types.get(n.name) ?? "";
        if (n.type === "Literal") return typeof n.value === "number" ? "double" : typeof n.value === "boolean" ? "bool" : typeof n.value === "string" ? "string" : "";
        if (n.type === "MemberExpression") {
            const direct = metadata.types[source.slice(n.start, n.end)] ?? metadata.types[MemberName(n)];
            if (direct) return direct;
            if (n.computed) {
                const parent = GetType(n.object);
                if (parent.endsWith("[]")) return parent.slice(0, -2);
                return /^List<(.*?)>$/.exec(parent)?.[1] ?? /^Dictionary<[^,]+,(.*?)>$/.exec(parent)?.[1] ?? "";
            }
            return "";
        }
        return "";
    };
    let temporaryId = 0;
    const Temporary = () => {
        let name;
        do { name = "muShiftTemporary" + temporaryId++; } while (source.includes(name));
        return name;
    };
    const KnownType = n => GetType(n) || metadata.types[source.slice(n.start, n.end)] ||
        (n.type === "CallExpression" && n.callee.type === "MemberExpression" &&
            (_context.methodSignatures?.[source.slice(n.callee.start, n.callee.end)] ??
            (n.callee.object.type === "ThisExpression" && _context.methodSignatures?.[MemberName(n.callee)]))?.returnType) || "";
    const Checked = value => (cpp ? "mu_js::checked_int32(" : "MuJs.Runtime.CheckedInt32(") + value + ")";
    // Snapshot handles and keys, never native element references across the RHS.
    const NumericTarget = (left, bitwise) => {
        const reject = () => Fail(bitwise ? "UNSUPPORTED_BITWISE_ASSIGNMENT_TARGET" : "UNSUPPORTED_SHIFT_ASSIGNMENT_TARGET", source.slice(left.start, left.end));
        const numeric = t => t === "double" || t === "int";
        let setup = "";
        const save = (expression, storage) => {
            const id = Temporary();
            setup += (storage ? TargetType(storage) : cpp ? "auto" : "var") + " " + id + " = " + expression + "; ";
            return id;
        };
        const single = (type, target, read = target) => {
            if (!numeric(type)) reject();
            return { type, setup, target, read, write: value => target + " = " + value + ";" };
        };
        if (left.type === "Identifier") return single(GetType(left), Expr(left));
        if (left.type !== "MemberExpression" || Before(left)?.startsWith("(")) reject();
        const object = left.object;
        const receiverType = KnownType(object);
        if (left.computed) {
            const rect = object.type === "MemberExpression" && object.computed && KnownType(object.object).endsWith("[,]");
            const list = /^List<(.+)>$/.exec(receiverType);
            const dict = /^Dictionary<([^,]+),\s*(.+)>$/.exec(receiverType);
            if (rect || list || dict || receiverType.endsWith("[]")) {
                if (cpp && (rect || !CppReferenceCollection(receiverType, _context))) reject();
                const receiver = save(Expr(rect ? object.object : object));
                const index = key => {
                    if (["string", "bool"].includes(KnownType(key)) || (key.type === "Literal" && typeof key.value !== "number")) reject();
                    return save(Index(key));
                };
                if (rect) {
                    const row = index(object.property), column = index(left.property);
                    return single(KnownType(object.object).slice(0, -3), receiver + "[" + row + ", " + column + "]");
                }
                if (!dict) return single(list ? list[1] : receiverType.slice(0, -2), receiver + "[" + index(left.property) + "]");
                const keyType = dict[1].trim(), actual = KnownType(left.property);
                if (!["int", "double", "string"].includes(keyType) || (actual && actual !== keyType &&
                    !(numeric(keyType) && numeric(actual)))) reject();
                const key = keyType === "int" ? index(left.property) : save(Expr(left.property, keyType), keyType);
                const target = receiver + "[" + key + "]";
                // A missing value coerces to zero. Do not insert before the RHS.
                return single(dict[2], target, receiver + (cpp ? ".contains(" : ".ContainsKey(") + key + ") ? " + target + " : 0");
            }
        }
        const own = object.type === "ThisExpression";
        const classAccess = object.type === "Identifier" && (object.name === _context.className || _context.staticTypes?.includes(object.name));
        let receiver;
        if (!own && !classAccess) {
            const reference = receiverType === _context.className || _context.cppTypes?.[receiverType]?.endsWith("*") ||
                (Array.isArray(_context.referenceTypes) && _context.referenceTypes.includes(receiverType));
            if (!receiverType || !reference) reject();
            receiver = save(Expr(object));
        }
        const field = name => {
            if (_context.instanceMethods?.includes(name)) reject();
            if (receiver) return receiver + (cpp ? "->" : ".") + Name(name);
            const isStatic = classAccess || _context.staticMembers?.includes(name);
            const owner = classAccess ? Name(object.name) : isStatic ? _context.className : "this";
            if (!owner || (!isStatic && _context.static)) reject();
            return owner + (cpp ? isStatic ? "::" : "->" : ".") + Name(name);
        };
        if (typeof MemberName(left) === "string") return single(GetType(left), field(MemberName(left)));
        if (!left.computed || KnownType(left.property) !== "string") reject();
        // Dispatch only over declared numeric names. Qualified entries override short names.
        const prefix = source.slice(object.start, object.end) + ".";
        const fields = new Map();
        for (const [path, type] of Object.entries(metadata.types)) {
            const qualified = path.startsWith(prefix);
            const name = qualified ? path.slice(prefix.length) : path;
            if (!/^[A-Za-z_]\w*$/.test(name) || _context.instanceMethods?.includes(name)) continue;
            if (!qualified && !own && receiverType !== _context.className && object.name !== _context.className) continue;
            if (!qualified && _context.nativeFieldNames && !_context.nativeFieldNames.has(name)) continue;
            if (!qualified && Boolean(_context.staticMembers?.includes(name)) !== Boolean(classAccess || (own && _context.static))) continue;
            if (qualified || !fields.has(name)) fields.set(name, type);
        }
        const key = save(Expr(left.property), "string");
        const choices = [...fields].filter(([, type]) => numeric(type)).map(([name, type]) =>
            ({ test: key + " == " + StringLiteral(name), target: field(name), type }));
        if (!choices.length) reject();
        const type = choices.every(c => c.type === "int") ? "int" : "double";
        const error = cpp ? 'throw std::out_of_range("Unknown numeric property")' : 'throw new System.Collections.Generic.KeyNotFoundException()';
        const read = choices.map(c => c.test + " ? (double)" + c.target + " : ").join("") + error;
        const write = value => choices.map(c => "if (" + c.test + ") " + c.target + " = " +
            (c.type === "int" && type === "double" ? Checked(value) : value) + ";").join(" else ");
        return { type, setup, read, write };
    };
    const Shift = (op, left, right) => {
        if (op === ">>>") return (cpp ? "mu_js::unsigned_shift({" : "MuJs.Runtime.UnsignedShift(") + "(double)(" + left + "), (double)(" + right + ")" + (cpp ? "})" : ")");
        const convert = cpp ? "mu_js::to_int32" : "MuJs.Runtime.ToInt32";
        const count = "(" + convert + "(" + right + ") & 31)";
        if (cpp && op === "<<") return "static_cast<std::int32_t>(static_cast<std::uint32_t>(" + convert + "(" + left + ")) << " + count + ")";
        return "(" + convert + "(" + left + ") " + op + " " + count + ")";
    };
    const Bitwise = (op, left, right) => {
        const convert = cpp ? "mu_js::to_int32" : "MuJs.Runtime.ToInt32";
        return "(" + convert + "(" + left + ") " + op + " " + convert + "(" + right + "))";
    };
    // Number arithmetic remains double; only the native indexing boundary narrows.
    // Never truncate fractional keys or apply this rule to dictionary keys.
    const Index = n => {
        const text = Expr(n);
        if (n.type === "Literal" && Number.isInteger(n.value) && n.value >= 0 && n.value <= 2147483647) return text;
        if (n.type === "Identifier" && GetType(n) === "int") return text;
        return (cpp ? "mu_js::checked_int32(" : "MuJs.Runtime.CheckedInt32(") + text + ")";
    };
    const Expr = (n, expected = "", usage = "") => {
        if (!n) return "";
        const annotation = Before(n);
        const parent = parents.get(n);
        const partOfAccess = (parent?.type === "MemberExpression" && parent.object === n) || (parent?.type === "CallExpression" && parent.callee === n);
        const Cast = text => annotation?.startsWith("(") && !partOfAccess ? annotation + "(" + text + ")" : text;
        switch (n.type) {
        case "Identifier":
            if (!types.has(n.name) && ["NaN", "Infinity"].includes(n.name)) return cpp ? "std::numeric_limits<double>::" + (n.name === "NaN" ? "quiet_NaN()" : "infinity()") : "double." + (n.name === "NaN" ? "NaN" : "PositiveInfinity");
            return n.name === "undefined" ? (cpp ? "nullptr" : "null") : Name(n.name);
        case "ThisExpression": return "this";
        case "Literal":
            if (n.regex || typeof n.value === "bigint") Fail("UNSUPPORTED_LITERAL");
            if (typeof n.value === "number" && ["double", "float"].includes(expected)) return String(n.value) + (Number.isInteger(n.value) && !/[eE]/.test(String(n.value)) ? ".0" : "") + (expected === "float" ? "f" : "");
            return typeof n.value === "string" ? StringLiteral(n.value) : n.value === null ? (cpp ? "nullptr" : "null") : source.slice(n.start, n.end);
        case "MemberExpression": {
            const name = MemberName(n), receiver = Expr(n.object), type = GetType(n.object);
            if (!cpp && n.computed && n.object.type === "MemberExpression" && n.object.computed && GetType(n.object.object).endsWith("[,]")) return Expr(n.object.object) + "[" + Index(n.object.property) + ", " + Index(n.property) + "]";
            if (name === "length") {
                const keys = n.object;
                if (keys.type === "CallExpression" && keys.callee.type === "MemberExpression" && keys.callee.object.name === "Object" && MemberName(keys.callee) === "keys" && keys.arguments.length === 1 && (annotation === "Dictionary" || GetType(keys.arguments[0]).startsWith("Dictionary<"))) return Expr(keys.arguments[0]) + (cpp ? ".size()" : ".Count");
                const marker = source.slice(n.object.end, n.property.start).match(/\/\*#(.*?)\*\//)?.[1];
                if (marker && ["List", "Queue", "Stack", "Dictionary", "JArray"].includes(marker)) return cpp ? "static_cast<std::int32_t>(" + receiver + ".size())" : receiver + ".Count";
                if (type === "string" || type.endsWith("[]")) return cpp ? "static_cast<std::int32_t>(" + receiver + ".size())" : receiver + ".Length";
                Fail("UNKNOWN_LENGTH_TYPE", receiver);
            }
            const own = n.object.type === "ThisExpression" || n.object.name === _context.className;
            if (own && typeof name === "string") {
                const owner = _context.staticMembers?.includes(name) ? _context.className : receiver;
                if (cpp) {
                    const access = owner === _context.className ? "::" : "->";
                    if (usage !== "call" && owner === "this" && _context.instanceMethods?.includes(name)) return "[this](auto&&... args) -> decltype(auto) { return this->" + name + "(std::forward<decltype(args)>(args)...); }";
                    return Cast(owner + access + Name(name));
                }
                return Cast(owner + "." + Name(name));
            }
            if (cpp && !n.computed) {
                const pointer = type === _context.className || _context.referenceTypes?.includes(type);
                const separator = _context.staticTypes?.includes(receiver) ? "::" : pointer ? "->" : ".";
                if (usage !== "call" && pointer && _context.instanceMethods?.includes(name)) return "[object = " + receiver + "](auto&&... args) -> decltype(auto) { return object->" + name + "(std::forward<decltype(args)>(args)...); }";
                return Cast(receiver + separator + Name(name));
            }
            return Cast(n.computed ? receiver + "[" + (type.endsWith("[]") || type.startsWith("List<") ? Index(n.property) : Expr(n.property)) + "]" : receiver + "." + Name(name));
        }
        case "CallExpression": {
            if (["eval", "Function"].includes(n.callee.name)) Fail("UNSUPPORTED_CALL", n.callee.name);
            if (selected.raw.has(n.callee.name)) Fail("NATIVE_EXPRESSION");
            let callee;
            if (n.callee.type === "MemberExpression") {
                const member = n.callee, name = MemberName(member), object = Expr(member.object);
                const marker = source.slice(member.object.end, member.property.start).match(/\/\*#(.*?)\*\//)?.[1];
                const math = { sqrt: "Sqrt", abs: "Abs", min: "Min", max: "Max", floor: "Floor", ceil: "Ceiling", trunc: "Truncate", sin: "Sin", cos: "Cos", tan: "Tan", pow: "Pow", sign: "Sign" };
                if (object === "Math" && ["min", "max"].includes(name)) return (cpp ? "mu_js::" + name + "({" : "MuJs.Runtime." + math[name] + "(") + n.arguments.map(a => "(double)(" + Expr(a) + ")").join(", ") + (cpp ? "})" : ")");
                if (object === "Math" && ["round", "sign"].includes(name)) callee = cpp ? "mu_js::" + name : "MuJs.Runtime." + (name === "round" ? "Round" : "Sign");
                else if (object === "Math" && math[name]) callee = cpp ? "std::" + name : "System.Math." + math[name];
                else if (object === "Math") Fail("UNSUPPORTED_MATH", name);
                const mapped = { List: { push: "Add", indexOf: "IndexOf", removeAt: "RemoveAt" }, Queue: { push: "Enqueue", shift: "Dequeue" }, Stack: { push: "Push", pop: "Pop" } }[marker]?.[name];
                if (name === "hasOwnProperty") callee = object + (cpp ? ".contains" : ".ContainsKey");
                if (mapped) {
                    if (cpp) {
                        if (["shift", "pop", "indexOf", "removeAt"].includes(name)) Fail("UNSUPPORTED_CPP_COLLECTION", name);
                        callee = object + ".push_back";
                    } else callee = object + "." + mapped;
                }
            }
            // Foreign calls require an exact path. A bare method name only describes this class.
            const ownMethod = n.callee.type === "MemberExpression" && !n.callee.computed &&
                (n.callee.object.type === "ThisExpression" || n.callee.object.name === _context.className);
            const qualified = n.callee.type === "MemberExpression" && !n.callee.computed
                ? _context.methodSignatures?.[source.slice(n.callee.start, n.callee.end)] : null;
            const signature = qualified ?? (ownMethod ? _context.methodSignatures?.[MemberName(n.callee)] : null);
            return Cast((callee ?? Expr(n.callee, "", "call")) + "(" + n.arguments.map((a, i) => Expr(a, callee?.startsWith("std::") || callee?.startsWith("System.Math.") || callee?.startsWith("MuJs.Runtime.") || callee?.startsWith("mu_js::") ? "double" : signature?.parameters[i]?.type ?? "")).join(", ") + ")");
        }
        case "NewExpression": {
            if (n.callee.name === "Array") {
                const type = annotation || expected;
                if (!type?.endsWith("[]") || n.arguments.length !== 1) Fail("MISSING_ARRAY_TYPE");
                return cpp ? TargetType(type) + "(" + Expr(n.arguments[0]) + ")" : "new " + Type(type.slice(0, -2)) + "[" + Expr(n.arguments[0]) + "]";
            }
            return "new " + Expr(n.callee) + "(" + n.arguments.map(a => Expr(a)).join(", ") + ")";
        }
        case "BinaryExpression": case "LogicalExpression": {
            const op = ({ "===": "==", "!==": "!=" })[n.operator] ?? n.operator;
            if (["in", "instanceof", "**"].includes(op)) Fail("UNSUPPORTED_OPERATOR", op);
            if (["<<", ">>", ">>>"].includes(op)) return Shift(op, Expr(n.left), Expr(n.right));
            if (["|", "&", "^"].includes(op)) return Bitwise(op, Expr(n.left), Expr(n.right));
            // Perform Number arithmetic before explicit bitwise coercion or storage.
            if (["+", "-", "*", "/", "%"].includes(op) && !(op === "+" && [GetType(n.left), GetType(n.right)].includes("string"))) {
                const left = "(double)(" + Expr(n.left) + ")", right = "(double)(" + Expr(n.right) + ")";
                const text = cpp && op === "%" ? "std::fmod(" + left + ", " + right + ")" : "(" + left + " " + op + " " + right + ")";
                return expected === "int" ? (cpp ? "mu_js::checked_int32(" : "MuJs.Runtime.CheckedInt32(") + text + ")" : text;
            }
            return "(" + Expr(n.left) + " " + op + " " + Expr(n.right) + ")";
        }
        case "AssignmentExpression": {
            if (["<<=", ">>=", ">>>=", "&=", "|=", "^="].includes(n.operator)) {
                const bitwise = ["&=", "|=", "^="].includes(n.operator);
                const { type, setup, target, read, write } = NumericTarget(n.left, bitwise);
                const old = Temporary(), right = Temporary();
                let value = (bitwise ? Bitwise : Shift)(n.operator.slice(0, -1), old, right);
                if (type === "int") value = Checked(value);
                // JS reads the old value before evaluating the RHS, including
                // when the RHS reassigns this same variable. Evaluate it once.
                const rhs = Expr(n.right);
                let body = setup + "double " + old + " = " + read + "; double " + right + " = " + (cpp ? "static_cast<double>(" + rhs + ")" : rhs) + "; ";
                if (n.left.type === "MemberExpression") {
                    // A C++ proxy assignment may return void or expose a transformed value.
                    const assigned = Temporary();
                    body += TargetType(type) + " " + assigned + " = " + value + "; " + write(assigned) + " return " + assigned + ";";
                } else body += "return " + target + " = " + value + ";";
                const expression = cpp ? "([&]() -> " + TargetType(type) + " { " + body + " }())" : "((System.Func<" + type + ">)(() => { " + body + " }))()";
                return type === "double" && expected === "int" ? Checked(expression) : expression;
            }
            if (cpp && n.operator !== "=" && CppReferenceCollection(GetType(n.left), _context)) Fail("UNSUPPORTED_COLLECTION_OPERATOR", n.operator);
            const marker = Before(n.right);
            if (["Dictionaryclear", "Listclear", "Queueclear", "Stackclear"].includes(marker)) return Expr(n.left) + (cpp ? ".clear()" : ".Clear()");
            const text = Expr(n.left) + " " + n.operator + " " + Expr(n.right, GetType(n.left));
            return parent?.type === "ExpressionStatement" || parent?.type === "ForStatement" ? text : "(" + text + ")";
        }
        case "UpdateExpression":
            if (cpp && CppReferenceCollection(GetType(n.argument), _context)) Fail("UNSUPPORTED_COLLECTION_OPERATOR", n.operator);
            return n.prefix ? n.operator + Expr(n.argument) : Expr(n.argument) + n.operator;
        case "UnaryExpression":
            if (n.operator === "delete" && ["Dictionary", "DictionaryArray"].includes(annotation) && n.argument.type === "MemberExpression") return Expr(n.argument.object) + (cpp ? ".erase(" : ".Remove(") + Expr(n.argument.property) + ")";
            if (!["!", "~", "+", "-"].includes(n.operator)) Fail("UNSUPPORTED_OPERATOR", n.operator);
            if (n.operator === "~") return "~(" + (cpp ? "mu_js::to_int32(" : "MuJs.Runtime.ToInt32(") + Expr(n.argument) + "))";
            return n.operator + "(" + Expr(n.argument, ["+", "-"].includes(n.operator) && expected !== "int" ? "double" : expected) + ")";
        case "ConditionalExpression": return "(" + Expr(n.test) + " ? " + Expr(n.consequent, expected) + " : " + Expr(n.alternate, expected) + ")";
        case "ArrayExpression": {
            const type = (annotation || expected).replace(/^new /, "");
            const list = /^List<(.*)>$/.exec(type ?? "");
            if (!type?.endsWith("[]") && !list) Fail("MISSING_ARRAY_TYPE");
            const values = n.elements.map(e => { if (!e) Fail("SPARSE_ARRAY"); return Expr(e, list?.[1] ?? type.slice(0, -2)); }).join(", ");
            return cpp && CppReferenceCollection(type, _context) ? TargetType(type) + "::from({ " + values + " })" : (cpp ? "" : "new ") + TargetType(type) + " { " + values + " }";
        }
        case "ObjectExpression": {
            const type = annotation || expected, match = /^Dictionary<([^,]+),(.+)>$/.exec(type ?? "");
            if (!match) Fail("MISSING_OBJECT_TYPE", type);
            const values = n.properties.map(p => {
                if (p.type !== "Property" || p.computed || p.method || p.kind !== "init") Fail("UNSUPPORTED_PROPERTY");
                const key = p.key.name ?? String(p.key.value);
                if (match[1] !== "string" && !/^-?\d+$/.test(key)) Fail("INVALID_DICTIONARY_KEY");
                return "{ " + (match[1] === "string" ? StringLiteral(key) : key) + ", " + Expr(p.value, match[2]) + " }";
            }).join(", ");
            return cpp && CppReferenceCollection(type, _context) ? TargetType(type) + "::from({ " + values + " })" : (cpp ? "" : "new ") + TargetType(type) + " { " + values + " }";
        }
        default: Fail("UNSUPPORTED_EXPRESSION", n.type);
        }
    };
    const StringLiteral = value => cpp ? "std::u16string({" + value.split("").map(c => "char16_t(" + c.charCodeAt(0) + ")").join(", ") + "})" : JSON.stringify(value);
    // Deliberately narrow proof: one native return statement, without strings,
    // comments, preprocessor directives or compound bodies. Unknown syntax stays.
    const NativeReturns = n => {
        if (n?.type !== "ExpressionStatement" || n.expression.type !== "CallExpression") return false;
        const text = selected.raw.get(n.expression.callee.name);
        if (typeof text !== "string" || /\/\/|\/\*/.test(text)) return false;
        return /^\s*return(?:\s+[\w\s.+*/%<>=!&|^~?:,()[\]-]+)?;\s*$/.test(text);
    };
    const Statements = nodes => nodes.filter((n, i) =>
        // Only a final shared return is redundant; retain declarations and all
        // other nodes, and never infer termination from a conditional parent.
        !(i === nodes.length - 1 && n.type === "ReturnStatement" && NativeReturns(nodes[i - 1]))
    ).map(n => Statement(n)).join("\n");
    const identifiers = new Map();
    const Count = n => {
        if (!n || typeof n !== "object") return;
        if (n.type === "Identifier") identifiers.set(n.name, (identifiers.get(n.name) ?? 0) + 1);
        for (const [key, value] of Object.entries(n)) if (!["start", "end"].includes(key)) {
            if (Array.isArray(value)) value.forEach(Count);
            else if (value && typeof value === "object") Count(value);
        }
    };
    Count(node.body);
    const Declaration = n => n.declarations.filter(d => d.init || identifiers.get(d.id.name) > 1 || metadata.types[d.id.name] || Before(d.id)).map(d => {
        if (d.id.type !== "Identifier") Fail("UNSUPPORTED_DECLARATION");
        const type = Type(metadata.types[d.id.name] ?? Before(d.id));
        if (cpp && CppReferenceCollection(type, _context) && parameters.some(p => p.name === d.id.name)) Fail("UNSUPPORTED_COLLECTION_REDECLARATION", d.id.name);
        types.set(d.id.name, type);
        return TargetType(type) + " " + Name(d.id.name) + (d.init ? " = " + Expr(d.init, type) : "");
    });
    const Statement = n => {
        switch (n.type) {
        case "BlockStatement": return "{\n" + Statements(n.body) + "\n}";
        case "EmptyStatement": return ";";
        case "ExpressionStatement":
            if (n.expression.type === "CallExpression" && selected.raw.has(n.expression.callee.name)) return selected.raw.get(n.expression.callee.name);
            return Expr(n.expression) + ";";
        case "ReturnStatement": return "return" + (n.argument ? " " + Expr(n.argument, result) : "") + ";";
        case "VariableDeclaration": return Declaration(n).join(";\n") + ";";
        case "IfStatement": return "if (" + Expr(n.test) + ") " + Statement(n.consequent) + (n.alternate ? " else " + Statement(n.alternate) : "");
        case "WhileStatement": return "while (" + Expr(n.test) + ") " + Statement(n.body);
        case "DoWhileStatement": return "do " + Statement(n.body) + " while (" + Expr(n.test) + ");";
        case "SwitchStatement": return "switch (" + Expr(n.discriminant) + ") {\n" + n.cases.map((c, i) => {
            const label = c.test ? "case " + Expr(c.test) + ":" : "default:";
            if (!c.consequent.length) return label;
            const next = n.cases[i + 1];
            const last = c.consequent.at(-1);
            const transfer = cpp || ["BreakStatement", "ReturnStatement", "ThrowStatement", "ContinueStatement"].includes(last.type) ? "" : next ? next.test ? "\ngoto case " + Expr(next.test) + ";" : "\ngoto default;" : "\nbreak;";
            return label + "\n" + Statements(c.consequent) + transfer;
        }).join("\n") + "\n}";
        case "ForStatement": {
            if (n.init?.type === "VariableDeclaration" && n.init.declarations.length !== 1) Fail("MULTIPLE_FOR_DECLARATIONS");
            const init = n.init?.type === "VariableDeclaration" ? Declaration(n.init)[0] : Expr(n.init);
            return "for (" + init + "; " + Expr(n.test) + "; " + Expr(n.update) + ") " + Statement(n.body);
        }
        case "ForInStatement": {
            if (n.left.type !== "Identifier") Fail("UNSUPPORTED_FOR_IN");
            const annotation = Before(n.left), shape = /^<([^,]+),(.+)>$/.exec(annotation ?? "");
            if (!shape) Fail("MISSING_DICTIONARY_ITERATION_TYPE");
            const keyType = TargetType(shape[1]), key = Expr(n.left), dict = Expr(n.right);
            const temporary = "__muKey" + n.start;
            if (cpp) return "{ std::vector<" + keyType + "> " + temporary + "; for (const auto& pair : " + dict + ") " + temporary + ".push_back(pair.first);\nfor (auto " + temporary + "Value : " + temporary + ") { if (!" + dict + ".contains(" + temporary + "Value)) continue; " + key + " = " + temporary + "Value;\n" + Statement(n.body) + "\n}}";
            return "foreach (" + keyType + " " + temporary + " in new System.Collections.Generic.List<" + keyType + ">(" + dict + ".Keys)) {\nif (!" + dict + ".ContainsKey(" + temporary + ")) continue;\n" + key + " = " + temporary + ";\n" + Statement(n.body) + "\n}";
        }
        case "BreakStatement": case "ContinueStatement":
            if (n.label) Fail("UNSUPPORTED_LABEL");
            return n.type === "BreakStatement" ? "break;" : "continue;";
        case "ThrowStatement": return "throw " + Expr(n.argument) + ";";
        default: Fail("UNSUPPORTED_STATEMENT", n.type);
        }
    };
    const body = Statements(node.body.body);
    const declaration = parameters.map(p => (cpp ? CppParameterAttribute(p.name, body) + CppParameterType(p.type, _context) : TargetType(p.type)) + " " + p.name + (p.value ? " = " + Expr(p.value, p.type) : "")).join(", ");
    return (cpp ? "" : "public ") + (_context.static ? "static " : "") + TargetType(result) + " " + _name + "(" + declaration + ") {\n" + body + "\n}";
}
