import { Fail } from './source.mjs';

// Native spelling is independent of the validated representation in the JS transport.
export function DescribeNativeType(text, enums = {}) {
    if (typeof text !== 'string' || text.length > 1024) Fail('INVALID_NATIVE_TYPE');
    const tokens = text.match(/[A-Za-z_]\w*(?:\.[A-Za-z_]\w*)*|[^\s]/g) ?? [];
    let at = 0;
    const take = word => tokens[at] === word && (++at > 0);
    const invalid = () => Fail('INVALID_NATIVE_TYPE', text);
    function parse(depth) {
        const name = tokens[at++];
        if (depth > 32 || !name || !/^[a-zA-Z_]/.test(name)) invalid();
        const short = name.replace(/^System\.(?:Collections\.Generic\.)?/, '');
        let type;
        if (take('<')) {
            const args = [parse(depth + 1)];
            while (take(',')) args.push(parse(depth + 1));
            if (!take('>')) invalid();
            const sizes = {Nullable:1,List:1,HashSet:1,IEnumerable:1,Dictionary:2,Map:2,Set:1};
            if (Object.hasOwn(sizes, short) && args.length !== sizes[short]) invalid();
            type = short === 'Nullable' ? {kind:'nullable', element:args[0]} :
                {kind:Object.hasOwn(sizes,short) ? 'collection' : 'generic', name, arguments:args};
        } else if (Object.hasOwn(enums, name)) {
            const {underlying, values} = enums[name] ?? {};
            const min = underlying === 'uint' ? 0 : -2147483648;
            if (!['int','uint'].includes(underlying) || !values || typeof values !== 'object' ||
                Array.isArray(values) || !Object.keys(values).length ||
                Object.entries(values).some(([k,v])=>!/^[A-Za-z_]\w*$/.test(k) || !Number.isInteger(v) || v<min || v>min+4294967295))
                Fail('INVALID_ENUM', name);
            type = {kind:'enum', name, underlying, values:{...values}};
        } else type = {kind:'named', name};
        while (at < tokens.length) {
            if (take('?')) {
                if (type.kind === 'nullable') invalid();
                type = {kind:'nullable', element:type};
            } else if (take('[')) {
                if (!take(']')) invalid();
                type = {kind:'array', element:type};
            } else break;
            if (++depth > 32) invalid();
        }
        return type;
    }
    const result = parse(0);
    if (at !== tokens.length) invalid();
    return result;
}

export function DescribeDeclaration(original, enums) {
    const {name,type,native = type} = original;
    const descriptor = DescribeNativeType(native,enums);
    if (descriptor.kind === 'enum' && descriptor.underlying !== type)
        Fail('XXL2JS_TYPE_MISMATCH', name);
    return {name,type,native,descriptor};
}
