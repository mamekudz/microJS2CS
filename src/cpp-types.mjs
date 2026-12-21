import { Fail, Type } from "./source.mjs";

/** Explicit logical-type mapping; unknown engine types require a caller mapping. */
export function CppType(_type, _context = {}) {
    Type(_type);
    if (_context.cppTypes?.[_type]) return _context.cppTypes[_type];
    if (_type.startsWith("const ")) return "const " + CppType(_type.slice(6), _context);
    if (_type.endsWith("[]")) return "std::vector<" + CppType(_type.slice(0, -2), _context) + ">";
    const simple = { void: "void", bool: "bool", int: "std::int32_t", uint: "std::uint32_t", long: "std::int64_t", ulong: "std::uint64_t", double: "double", float: "float", string: "std::u16string" };
    if (simple[_type]) return simple[_type];
    const generic = /^(List|Dictionary|Queue|Stack)<(.*)>$/.exec(_type);
    if (generic) {
        const parts = []; let depth = 0, start = 0;
        for (let i = 0; i < generic[2].length; i++) {
            const char = generic[2][i];
            if (char === "<") depth++;
            if (char === ">") depth--;
            if (char === "," && depth === 0) { parts.push(generic[2].slice(start, i).trim()); start = i + 1; }
        }
        parts.push(generic[2].slice(start).trim());
        if (parts.length !== (generic[1] === "Dictionary" ? 2 : 1)) Fail("UNSUPPORTED_CPP_TYPE", _type);
        const name = { List: "vector", Dictionary: "map", Queue: "deque", Stack: "vector" }[generic[1]];
        return "std::" + name + "<" + parts.map(t => CppType(t, _context)).join(", ") + ">";
    }
    if (_type === _context.className || _context.referenceTypes?.includes(_type)) return _type + "*";
    if (_type.startsWith("METH_") || _context.valueTypes?.includes(_type)) return _type;
    Fail("UNSUPPORTED_CPP_TYPE", _type);
}
