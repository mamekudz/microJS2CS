import Foundation

// Bounded scalar JavaScript semantics. No Rust/C ABI or host interpreter.
public enum MuScalar {
    case number(Double), boolean(Bool), text([UInt16]), reference(MuStore), iterator(MuIterator), null, undefined, hole

    public var number: Double {
        switch self {
        case .number(let n): return n
        case .boolean(let b): return b ? 1 : 0
        case .text(let units): return MuScalar.parseNumber(units)
        case .null: return 0
        case .reference, .iterator: return primitive.number
        case .undefined, .hole: return .nan
        }
    }
    public var truth: Bool {
        switch self {
        case .number(let n): return n != 0 && !n.isNaN
        case .boolean(let b): return b
        case .text(let units): return !units.isEmpty
        case .reference, .iterator: return true
        case .null, .undefined, .hole: return false
        }
    }
    public func checked(_ type: String) -> MuScalar {
        if type == "value" { return self }
        if type == "string" {
            if case .text = self { return self }
            if case .null = self { return self }
            fatalError("Expected UTF16 string")
        }
        if let shape = MuScalar.shape(type) {
            if case .null = self { return self }
            guard case .reference(let store) = self else { fatalError("Expected collection") }
            precondition(store.kind == shape.0 && store.keyType == shape.1 && store.valueType == shape.2, "Collection type mismatch")
            return self
        }
        if type == "bool" {
            guard case .boolean = self else { fatalError("Expected bool") }
        } else {
            guard case .number(let n) = self else { fatalError("Expected number") }
            if type == "int" || type == "uint" {
                precondition(n.isFinite && n.rounded(.towardZero) == n &&
                    n >= (type == "int" ? -2147483648 : 0) &&
                    n <= (type == "int" ? 2147483647 : 4294967295), "Integer range")
            }
        }
        return self
    }
    public static func uint32(_ n: Double) -> UInt32 {
        if !n.isFinite || n == 0 { return 0 }
        let r = n.rounded(.towardZero).truncatingRemainder(dividingBy: 4294967296)
        return UInt32(r < 0 ? r + 4294967296 : r)
    }
    public static func unary(_ op: String, _ a: MuScalar) -> MuScalar {
        switch op {
        case "typeof": return text(Array(a.typeName.utf16))
        case "!": return .boolean(!a.truth)
        case "+": return .number(a.number)
        case "-": return .number(-a.number)
        case "~": return .number(Double(Int32(bitPattern: ~uint32(a.number))))
        default: fatalError("Unsupported unary operator")
        }
    }
    public static func equal(_ a: MuScalar, _ b: MuScalar, strict: Bool) -> Bool {
        switch (a,b) {
        case (.undefined,.undefined): return true
        case (.number(let x),.number(let y)): return x == y
        case (.boolean(let x),.boolean(let y)): return x == y
        case (.text(let x),.text(let y)): return x == y
        case (.null,.null): return true
        case (.reference(let x),.reference(let y)): return x === y
        case (.iterator(let x),.iterator(let y)): return x === y
        case (.reference,.iterator),(.iterator,.reference): return false
        case (.null,.undefined),(.undefined,.null): return !strict
        default:
            if strict { return false }
            if case .null = a { return false }; if case .null = b { return false }
            if case .undefined = a { return false }; if case .undefined = b { return false }
            return equalPrimitive(a.primitive,b.primitive)
        }
    }
    public static func binary(_ op: String, _ a: MuScalar, _ b: MuScalar) -> MuScalar {
        if ["==","===","!=","!=="].contains(op) {
            let result = equal(a,b,strict: op == "===" || op == "!==")
            return .boolean(op == "!=" || op == "!==" ? !result : result)
        }
        if op == "+" {
            let left = a.primitive, right = b.primitive
            if case .text = left { bounded(left.units.count+right.units.count); return .text(left.units + right.units) }
            if case .text = right { bounded(left.units.count+right.units.count); return .text(left.units + right.units) }
        }
        if ["<", ">", "<=", ">="].contains(op), case .text(let x) = a.primitive, case .text(let y) = b.primitive {
            let less = x.lexicographicallyPrecedes(y), same = x == y
            return .boolean(op == "<" ? less : op == ">" ? !less && !same : op == "<=" ? less || same : !less)
        }
        let x = a.number, y = b.number
        switch op {
        case "+": return .number(x + y)
        case "-": return .number(x - y)
        case "*": return .number(x * y)
        case "/": return .number(x / y)
        case "%": return .number(x.truncatingRemainder(dividingBy: y))
        case "**": return .number(power(x,y))
        case "&": return .number(Double(Int32(bitPattern: uint32(x) & uint32(y))))
        case "|": return .number(Double(Int32(bitPattern: uint32(x) | uint32(y))))
        case "^": return .number(Double(Int32(bitPattern: uint32(x) ^ uint32(y))))
        case "<<": return .number(Double(Int32(bitPattern: uint32(x) << (uint32(y) & 31))))
        case ">>": return .number(Double(Int32(bitPattern: uint32(x)) >> (uint32(y) & 31)))
        case ">>>": return .number(Double(uint32(x) >> (uint32(y) & 31)))
        case "<": return .boolean(x < y)
        case ">": return .boolean(x > y)
        case "<=": return .boolean(x <= y)
        case ">=": return .boolean(x >= y)
        case "==", "===": return .boolean(equal(a,b,strict: op == "==="))
        case "!=", "!==": return .boolean(!equal(a,b,strict: op == "!=="))
        default: fatalError("Unsupported binary operator")
        }
    }
    static func power(_ x: Double, _ y: Double) -> Double {
        if y == 0 { return 1 }
        if y.isNaN { return .nan }
        if abs(x) == 1 && !y.isFinite { return .nan }
        return Foundation.pow(x,y)
    }
    public static func math(_ name: String, _ args: [MuScalar]) -> MuScalar {
        let x = args.first?.number ?? .nan
        let y = args.count > 1 ? args[1].number : .nan
        switch name {
        case "abs": return .number(abs(x))
        case "floor": return .number(x.rounded(.down))
        case "ceil": return .number(x.rounded(.up))
        case "trunc": return .number(x.rounded(.towardZero))
        case "round":
            if !x.isFinite || x == 0 { return .number(x) }
            if x < 0 && x >= -0.5 { return .number(-0.0) }
            let f = x.rounded(.down)
            return .number(x - f < 0.5 ? f : f + 1)
        case "sign": return .number(x.isNaN || x == 0 ? x : x < 0 ? -1 : 1)
        case "sqrt": return .number(Foundation.sqrt(x))
        case "sin": return .number(Foundation.sin(x))
        case "cos": return .number(Foundation.cos(x))
        case "tan": return .number(Foundation.tan(x))
        case "atan2": return .number(Foundation.atan2(x,y))
        case "pow": return .number(power(x,y))
        case "imul": return .number(Double(Int32(bitPattern: uint32(x) &* uint32(y))))
        case "min", "max":
            var result: Double = name == "min" ? .infinity : -.infinity
            for value in args {
                let n = value.number
                if n.isNaN { return .number(.nan) }
                if name == "min" {
                    if n < result || (n == 0 && result == 0 && n.sign == .minus) { result = n }
                } else if n > result || (n == 0 && result == 0 && n.sign == .plus) { result = n }
            }
            return .number(result)
        default: fatalError("Unsupported Math operation")
        }
    }
}

// Mutable containers deliberately use reference semantics, not Swift Array copies.
// Edges are checked before mutation: this first collection profile is acyclic.
public final class MuStore {
    let kind: String
    let keyType: String
    let valueType: String
    var values: [MuScalar] = []
    var entries: [(key: MuScalar, value: MuScalar, active: Bool)] = []
    fileprivate init(_ kind: String, _ key: String, _ value: String) {
        self.kind = kind; keyType = key; valueType = value
    }
    func checkEdge(_ value: MuScalar) {
        var seen = Set<ObjectIdentifier>()
        precondition(!value.reaches(self, &seen), "Cyclic Swift collections are not supported")
    }
    func entry(_ key: MuScalar) -> Int? {
        entries.firstIndex { $0.active && MuScalar.sameValueZero($0.key,key) }
    }
}

public final class MuIterator {
    let owner: MuScalar
    let mode: String
    var index = 0
    var exhausted = false
    fileprivate init(_ owner: MuScalar, _ mode: String) { self.owner = owner; self.mode = mode }
    public func next() -> MuScalar? {
        if exhausted { return nil }
        switch owner {
        case .text(let units):
            if index < units.count {
                let start = index; index += 1
                if units[start] >= 0xD800 && units[start] <= 0xDBFF && index < units.count && units[index] >= 0xDC00 && units[index] <= 0xDFFF { index += 1 }
                return .text(Array(units[start..<index]))
            }
        case .reference(let store):
            if store.kind == "array" && index < store.values.count {
                let i = index; index += 1
                let value = store.values[i].visible
                return mode == "keys" ? .number(Double(i)) : mode == "entries" ? MuScalar.array([.number(Double(i)),value]) : value
            }
            if store.kind == "map" || store.kind == "set" {
                while index < store.entries.count {
                    let entry = store.entries[index]; index += 1
                    if !entry.active { continue }
                    if mode == "keys" { return entry.key }
                    if mode == "entries" { return MuScalar.array([entry.key,entry.value]) }
                    return entry.value
                }
            }
        default: fatalError("Not iterable")
        }
        exhausted = true; return nil
    }
}

extension MuScalar {
    public static func isArray(_ value: MuScalar) -> MuScalar {
        if case .reference(let store) = value { return .boolean(store.kind == "array") }; return .boolean(false)
    }
    public static func fromCharCodes(_ args: [MuScalar], points: Bool = false) -> MuScalar {
        var units: [UInt16] = []
        for value in args {
            if !points { units.append(UInt16(truncatingIfNeeded:uint32(value.number))); continue }
            let n = value.number; precondition(n.isFinite && n >= 0 && n <= 0x10FFFF && n.rounded(.towardZero) == n,"Code point")
            let point = UInt32(n)
            if point <= 0xFFFF { units.append(UInt16(point)) }
            else { units.append(UInt16(0xD800 + ((point-0x10000) >> 10))); units.append(UInt16(0xDC00 + ((point-0x10000) & 1023))) }
        }; bounded(units.count); return .text(units)
    }
    func stringMethod(_ name: String, _ args: [MuScalar]) -> MuScalar {
        guard case .text(let s) = self else { fatalError("Expected string") }
        let a = MuScalar.arg(args,0), b = MuScalar.arg(args,1), length = s.count
        switch name {
        case "charAt","charCodeAt","codePointAt","at":
            var n = MuScalar.integer(a)
            if name == "at" && n < 0 { n += Double(length) }
            if !n.isFinite || n < 0 || n >= Double(length) { return name == "charAt" ? .text([]) : name == "charCodeAt" ? .number(.nan) : .undefined }
            let i = Int(n), first = s[i]
            if name == "charAt" || name == "at" { return .text([first]) }
            if name == "codePointAt" && first >= 0xD800 && first <= 0xDBFF && i+1 < length && s[i+1] >= 0xDC00 && s[i+1] <= 0xDFFF { return .number(Double(0x10000 + (UInt32(first)-0xD800)*1024 + UInt32(s[i+1])-0xDC00)) }
            return .number(Double(first))
        case "slice","substring":
            var start = MuScalar.position(a,length,0,relative:name == "slice"), end = MuScalar.position(b,length,length,relative:name == "slice")
            if name == "substring" && start > end { swap(&start,&end) }
            return .text(Array(s[start..<max(start,end)]))
        case "trim","trimStart","trimEnd":
            var start = 0, end = length
            if name != "trimEnd" { while start < end && MuScalar.whitespace(s[start]) { start += 1 } }
            if name != "trimStart" { while end > start && MuScalar.whitespace(s[end-1]) { end -= 1 } }
            return .text(Array(s[start..<end]))
        case "concat":
            var result = s
            for value in args { MuScalar.bounded(result.count+value.units.count); result += value.units }; return .text(result)
        case "repeat":
            let n = MuScalar.integer(a); precondition(n.isFinite && n >= 0 && n <= Double(Int.max/2),"String repeat count")
            if s.isEmpty { return .text([]) }; precondition(n <= Double(MuScalar.collectionLimit / s.count),"String repeat limit")
            var result: [UInt16] = []; for _ in 0..<Int(n) { result += s }; return .text(result)
        case "indexOf","lastIndexOf","includes","startsWith","endsWith":
            let needle = a.units
            let fallback = name == "endsWith" || name == "lastIndexOf" ? length : 0
            let position = name == "lastIndexOf" && b.number.isNaN ? length : MuScalar.position(b,length,fallback)
            func matches(_ i: Int) -> Bool { i >= 0 && i+needle.count <= length && Array(s[i..<i+needle.count]) == needle }
            if name == "startsWith" { return .boolean(matches(position)) }
            if name == "endsWith" { return .boolean(matches(position-needle.count)) }
            var found = -1
            if name == "lastIndexOf" {
                for i in stride(from:min(position,length),through:0,by:-1) { if matches(i) { found = i; break } }
            } else if position <= length {
                for i in position...length { if matches(i) { found = i; break } }
            }
            return name == "includes" ? .boolean(found >= 0) : .number(Double(found))
        case "split":
            let limit: Int; if case .undefined = b { limit = MuScalar.collectionLimit } else { limit = min(Int(MuScalar.uint32(b.number)),MuScalar.collectionLimit) }
            if limit == 0 { return MuScalar.array([],"string") }
            if case .undefined = a { return MuScalar.array([self],"string") }
            let separator = a.units
            if separator.isEmpty { return MuScalar.array(s.prefix(limit).map { .text([$0]) },"string") }
            var result: [MuScalar] = [], start = 0, cursor = 0
            while cursor+separator.count <= length {
                if Array(s[cursor..<cursor+separator.count]) == separator {
                    result.append(.text(Array(s[start..<cursor])))
                    if result.count == limit { return MuScalar.array(result,"string") }
                    cursor += separator.count; start = cursor
                } else { cursor += 1 }
            }
            result.append(.text(Array(s[start..<length]))); return MuScalar.array(result,"string")
        default: fatalError("Unsupported string method")
        }
    }
    public func method(_ name: String, _ args: [MuScalar]) -> MuScalar {
        if case .text = self { return stringMethod(name,args) }
        guard case .reference(let store) = self else { fatalError("Expected collection") }
        let a = MuScalar.arg(args,0), b = MuScalar.arg(args,1)
        if name == "hasOwnProperty" { return .boolean(hasOwn(a)) }
        if ["keys","values","entries"].contains(name) { return .iterator(makeIterator(name)) }
        if store.kind == "map" || store.kind == "set" {
            let key: MuScalar; if case .number(let n) = a, n == 0 { key = .number(0) } else { key = a }
            switch name {
            case "has": return .boolean(store.entry(key) != nil)
            case "get": precondition(store.kind == "map"); return store.entry(key).map { store.entries[$0].value } ?? .undefined
            case "set","add":
                precondition(name == "set" ? store.kind == "map" : store.kind == "set")
                let value = name == "set" ? b : key
                store.checkEdge(key); store.checkEdge(value)
                if let i = store.entry(key) { store.entries[i].value = value }
                else { MuScalar.bounded(store.entries.count+1); store.entries.append((key,value,true)) }; return self
            case "delete":
                guard let i = store.entry(key) else { return .boolean(false) }
                store.entries[i] = (.undefined,.undefined,false); return .boolean(true)
            case "clear":
                for i in store.entries.indices { store.entries[i] = (.undefined,.undefined,false) }; return .undefined
            default: fatalError("Unsupported keyed collection method")
            }
        }
        precondition(store.kind == "array","Unsupported dictionary method")
        switch name {
        case "push","unshift":
            let items = args.map { $0.checked(store.valueType) }
            MuScalar.bounded(store.values.count+items.count); for item in items { store.checkEdge(item) }
            if name == "push" { store.values += items } else { store.values.insert(contentsOf:items,at:0) }; return .number(Double(store.values.count))
        case "pop","shift":
            if store.values.isEmpty { return .undefined }
            return (name == "pop" ? store.values.removeLast() : store.values.removeFirst()).visible
        case "at":
            var i = MuScalar.integer(a); if i < 0 { i += Double(store.values.count) }
            if !i.isFinite || i < 0 || i >= Double(store.values.count) { return .undefined }; return store.values[Int(i)].visible
        case "slice":
            let start = MuScalar.position(a,store.values.count,0,relative:true), end = MuScalar.position(b,store.values.count,store.values.count,relative:true)
            return MuScalar.array(Array(store.values[start..<max(start,end)]),store.valueType)
        case "splice":
            let start = MuScalar.position(a,store.values.count,0,relative:true)
            let count = args.isEmpty ? 0 : args.count == 1 ? store.values.count-start : Int(max(0,min(Double(store.values.count-start),MuScalar.integer(b))))
            let items = args.dropFirst(2).map { $0.checked(store.valueType) }
            MuScalar.bounded(store.values.count-count+items.count); for item in items { store.checkEdge(item) }
            let removed = Array(store.values[start..<start+count]); store.values.replaceSubrange(start..<start+count,with:items)
            return MuScalar.array(removed,store.valueType)
        case "includes","indexOf":
            let start = MuScalar.position(b,store.values.count,0,relative:true)
            for i in start..<store.values.count {
                if name == "indexOf", case .hole = store.values[i] { continue }
                if name == "includes" ? MuScalar.sameValueZero(store.values[i].visible,a) : MuScalar.equal(store.values[i],a,strict:true) { return name == "includes" ? .boolean(true) : .number(Double(i)) }
            }; return name == "includes" ? .boolean(false) : .number(-1)
        case "lastIndexOf":
            let length = store.values.count
            if length == 0 { return .number(-1) }
            var start = args.count > 1 ? MuScalar.integer(b) : Double(length-1)
            if start < 0 { start += Double(length) }; start = min(start,Double(length-1))
            if start < 0 { return .number(-1) }
            for i in stride(from:Int(start),through:0,by:-1) {
                if case .hole = store.values[i] { continue }
                if MuScalar.equal(store.values[i],a,strict:true) { return .number(Double(i)) }
            }; return .number(-1)
        case "join":
            let separator: [UInt16]; if case .undefined = a { separator = [44] } else { separator = a.units }
            var units: [UInt16] = []
            for (i,item) in store.values.enumerated() {
                if i > 0 { MuScalar.bounded(units.count+separator.count); units += separator }
                switch item { case .undefined,.null,.hole: break; default: let text = item.units; MuScalar.bounded(units.count+text.count); units += text }
            }; return .text(units)
        case "concat":
            var items = store.values
            for item in args {
                if case .reference(let other) = item, other.kind == "array" { MuScalar.bounded(items.count+other.values.count); items += other.values }
                else { MuScalar.bounded(items.count+1); items.append(item) }
            }; return MuScalar.array(items,store.valueType)
        case "reverse": store.values.reverse(); return self
        case "fill":
            let start = MuScalar.position(b,store.values.count,0,relative:true), end = MuScalar.position(MuScalar.arg(args,2),store.values.count,store.values.count,relative:true)
            if start >= end { return self }
            let value = a.checked(store.valueType); store.checkEdge(value)
            for i in start..<max(start,end) { store.values[i] = value }; return self
        default: fatalError("Unsupported array method")
        }
    }
    public static let collectionLimit = 1_048_576
    static func bounded(_ count: Int) { precondition(count >= 0 && count <= collectionLimit, "Swift collection limit") }
    static func arg(_ args: [MuScalar], _ i: Int) -> MuScalar { i < args.count ? args[i] : .undefined }
    var visible: MuScalar { if case .hole = self { return .undefined }; return self }
    var typeName: String {
        switch self {
        case .number: return "number"
        case .boolean: return "boolean"
        case .text: return "string"
        case .undefined,.hole: return "undefined"
        default: return "object"
        }
    }
    var primitive: MuScalar {
        switch self {
        case .reference(let store):
            if store.kind == "array" { return method("join",[]) }
            return .text(Array((store.kind == "map" ? "[object Map]" : store.kind == "set" ? "[object Set]" : "[object Object]").utf16))
        case .iterator: return .text(Array("[object Iterator]".utf16))
        default: return self
        }
    }
    // Expose lossless code units to hosts. Decoding these as Swift String is lossy
    // for lone surrogates and must be an explicit host choice.
    public var units: [UInt16] {
        switch self {
        case .text(let units): return units
        case .number(let n): return Array(MuScalar.numberText(n).utf16)
        case .boolean(let b): return Array((b ? "true" : "false").utf16)
        case .null: return Array("null".utf16)
        case .undefined,.hole: return Array("undefined".utf16)
        default: return primitive.units
        }
    }
    static func equalPrimitive(_ a: MuScalar, _ b: MuScalar) -> Bool {
        if case .text(let x) = a, case .text(let y) = b { return x == y }
        return a.number == b.number
    }
    static func sameValueZero(_ a: MuScalar, _ b: MuScalar) -> Bool {
        if case .number(let x) = a, case .number(let y) = b, x.isNaN && y.isNaN { return true }
        return equal(a,b,strict:true)
    }
    static func numberText(_ n: Double) -> String {
        if n.isNaN { return "NaN" }; if n == 0 { return "0" }
        if n.isInfinite { return n < 0 ? "-Infinity" : "Infinity" }
        var text = String(n)
        if let position = text.firstIndex(of: "e") {
            var mantissa = String(text[..<position]); let exponent = Int(text[text.index(after:position)...])!
            if mantissa.hasSuffix(".0") { mantissa.removeLast(2) }
            if exponent >= -6 && exponent < 21 {
                let negative = mantissa.hasPrefix("-"); if negative { mantissa.removeFirst() }
                let digits = mantissa.replacingOccurrences(of:".",with:"")
                let decimal = (mantissa.firstIndex(of:".").map { mantissa.distance(from:mantissa.startIndex,to:$0) } ?? mantissa.count) + exponent
                if decimal <= 0 { text = "0." + String(repeating:"0",count:-decimal) + digits }
                else if decimal >= digits.count { text = digits + String(repeating:"0",count:decimal-digits.count) }
                else { let split = digits.index(digits.startIndex,offsetBy:decimal); text = String(digits[..<split]) + "." + String(digits[split...]) }
                return (negative ? "-" : "") + text
            }
            return mantissa + "e" + (exponent >= 0 ? "+" : "") + String(exponent)
        }
        if text.hasSuffix(".0") { text.removeLast(2) }; return text
    }
    static func whitespace(_ c: UInt16) -> Bool {
        [9,10,11,12,13,32,160,0x1680,0x2028,0x2029,0x202F,0x205F,0x3000,0xFEFF].contains(Int(c)) || (c >= 0x2000 && c <= 0x200A)
    }
    static func parseNumber(_ input: [UInt16]) -> Double {
        let trimmed = Array(input.drop(while:whitespace).reversed().drop(while:whitespace).reversed())
        if trimmed.isEmpty { return 0 }; if trimmed.contains(where: { $0 > 127 }) { return .nan }
        let text = String(decoding:trimmed,as:UTF16.self)
        if text == "Infinity" || text == "+Infinity" { return .infinity }; if text == "-Infinity" { return -.infinity }
        if text.count > 2 && text.hasPrefix("0") {
            let chars = Array(text.utf8), radix = chars[1] == 120 || chars[1] == 88 ? 16 : chars[1] == 98 || chars[1] == 66 ? 2 : chars[1] == 111 || chars[1] == 79 ? 8 : 0
            if radix != 0 {
                let width = radix == 16 ? 4 : radix == 8 ? 3 : 1
                var count = 0, significand: UInt64 = 0, guardBit = false, sticky = false
                for c in chars.dropFirst(2) {
                    let digit = c >= 48 && c <= 57 ? Int(c)-48 : c >= 65 && c <= 70 ? Int(c)-55 : c >= 97 && c <= 102 ? Int(c)-87 : 99
                    if digit >= radix { return .nan }
                    for shift in stride(from:width-1,through:0,by:-1) {
                        let bit = (digit >> shift) & 1
                        if count == 0 && bit == 0 { continue }
                        if count < 53 { significand = (significand << 1) | UInt64(bit) }
                        else if count == 53 { guardBit = bit != 0 }
                        else { sticky = sticky || bit != 0 }
                        count += 1
                    }
                }
                if count <= 53 { return Double(significand) }
                if guardBit && (sticky || significand & 1 != 0) { significand += 1 }
                if count > 1024 { return .infinity }
                return Double(significand) * Foundation.pow(2,Double(count-53))
            }
        }
        guard text.range(of:"^[+-]?(?:[0-9]+(?:\\.[0-9]*)?|\\.[0-9]+)(?:[eE][+-]?[0-9]+)?$",options:.regularExpression) != nil else { return .nan }
        return Double(text) ?? .nan
    }
    static func splitTypes(_ text: String) -> [String] {
        var depth = 0, current = "", result: [String] = []
        for c in text { if c == "<" { depth += 1 }; if c == ">" { depth -= 1 }; if c == "," && depth == 0 { result.append(current); current = "" } else { current.append(c) } }
        result.append(current); return result
    }
    static func shape(_ type: String) -> (String,String,String)? {
        if type.hasSuffix("[]") { return ("array","",String(type.dropLast(2))) }
        for prefix in ["List<","Queue<","Stack<"] where type.hasPrefix(prefix) && type.hasSuffix(">") { return ("array","",String(type.dropFirst(prefix.count).dropLast())) }
        if type.hasPrefix("Dictionary<") && type.hasSuffix(">") { let parts = splitTypes(String(type.dropFirst(11).dropLast())); if parts.count == 2 { return ("dictionary",parts[0],parts[1]) } }
        if type == "Map" { return ("map","value","value") }
        if type == "Set" { return ("set","value","value") }
        return nil
    }
    public static func array(_ items: [MuScalar], _ element: String = "value") -> MuScalar {
        bounded(items.count); let store = MuStore("array","",element)
        store.values = items.map { if case .hole = $0 { return $0 }; return $0.checked(element) }
        return .reference(store)
    }
    public static func dictionary(_ pairs: [(MuScalar,MuScalar)], _ key: String = "string", _ value: String = "value") -> MuScalar {
        let result = MuScalar.reference(MuStore("dictionary",key,value))
        for (k,v) in pairs { _ = result.put(k,v) }; return result
    }
    public static func collection(_ kind: String, _ input: MuScalar = .undefined) -> MuScalar {
        precondition(kind == "Map" || kind == "Set")
        let result = MuScalar.reference(MuStore(kind == "Map" ? "map" : "set","value","value"))
        if case .undefined = input { return result }; if case .null = input { return result }
        let iterator = input.makeIterator()
        while let value = iterator.next() {
            if kind == "Map" {
                guard case .reference(let pair) = value, pair.kind == "array" else { fatalError("Expected map entry") }
                _ = result.method("set",[value.get(.number(0)),value.get(.number(1))])
            } else { _ = result.method("add",[value]) }
        }; return result
    }
    func reaches(_ target: MuStore, _ seen: inout Set<ObjectIdentifier>) -> Bool {
        if case .iterator(let it) = self { return it.owner.reaches(target,&seen) }
        guard case .reference(let store) = self else { return false }
        if store === target { return true }
        if !seen.insert(ObjectIdentifier(store)).inserted { return false }
        return store.values.contains { $0.reaches(target,&seen) } || store.entries.contains { $0.active && ($0.key.reaches(target,&seen) || $0.value.reaches(target,&seen)) }
    }
    static func index(_ key: MuScalar) -> Int? {
        let units = key.units
        if units.isEmpty || units.count > 10 || (units.count > 1 && units[0] == 48) || units.contains(where: { $0 < 48 || $0 > 57 }) { return nil }
        let number = units.reduce(0) { $0 * 10 + Int($1-48) }
        return number < 4294967295 ? number : nil
    }
    static func integer(_ value: MuScalar) -> Double { let n = value.number; return n.isNaN ? 0 : n.rounded(.towardZero) }
    static func position(_ value: MuScalar, _ length: Int, _ fallback: Int, relative: Bool = false) -> Int {
        if case .undefined = value { return fallback }
        let n = integer(value); let result = relative && n < 0 ? Double(length) + n : n
        return Int(max(0,min(Double(length),result)))
    }
    public func get(_ key: MuScalar) -> MuScalar {
        let name = key.units
        if case .text(let units) = self {
            if name == Array("length".utf16) { return .number(Double(units.count)) }
            if let i = MuScalar.index(key), i < units.count { return .text([units[i]]) }; return .undefined
        }
        guard case .reference(let store) = self else { fatalError("Property read on non-object") }
        if store.kind == "array" {
            if name == Array("length".utf16) { return .number(Double(store.values.count)) }
            if let i = MuScalar.index(key), i < store.values.count { return store.values[i].visible }; return .undefined
        }
        if store.kind == "map" || store.kind == "set" {
            return name == Array("size".utf16) ? .number(Double(store.entries.filter(\.active).count)) : .undefined
        }
        return store.entry(.text(name)).map { store.entries[$0].value } ?? .undefined
    }
    @discardableResult public func put(_ key: MuScalar, _ value: MuScalar) -> MuScalar {
        guard case .reference(let store) = self else { fatalError("Property write on non-object") }
        if store.kind == "array" {
            if key.units == Array("length".utf16) {
                let n = value.number; precondition(n.isFinite && n >= 0 && n <= Double(MuScalar.collectionLimit) && n.rounded(.towardZero) == n,"Array length")
                let count = Int(n)
                if count < store.values.count { store.values.removeLast(store.values.count-count) }
                else { store.values.append(contentsOf:Array(repeating:.hole,count:count-store.values.count)) }; return value
            }
            guard let i = MuScalar.index(key) else { fatalError("Array index required") }
            MuScalar.bounded(i+1); let checked = value.checked(store.valueType); store.checkEdge(checked)
            if i >= store.values.count { store.values.append(contentsOf:Array(repeating:.hole,count:i+1-store.values.count)) }
            store.values[i] = checked; return value
        }
        precondition(store.kind == "dictionary","Use collection methods")
        let units = key.units
        if store.keyType != "string" && store.keyType != "value" { _ = MuScalar.number(MuScalar.parseNumber(units)).checked(store.keyType) }
        let checked = value.checked(store.valueType); store.checkEdge(checked)
        let property = MuScalar.text(units)
        if let i = store.entry(property) { store.entries[i].value = checked }
        else { MuScalar.bounded(store.entries.count+1); store.entries.append((property,checked,true)) }
        return value
    }
    public func hasOwn(_ key: MuScalar) -> Bool {
        if case .text(let units) = self { return key.units == Array("length".utf16) || (MuScalar.index(key).map { $0 < units.count } ?? false) }
        guard case .reference(let store) = self else { fatalError("Expected object") }
        if store.kind == "array" {
            if key.units == Array("length".utf16) { return true }
            guard let i = MuScalar.index(key), i < store.values.count else { return false }
            if case .hole = store.values[i] { return false }; return true
        }
        return store.kind == "dictionary" && store.entry(.text(key.units)) != nil
    }
    public func deleteProperty(_ key: MuScalar) -> MuScalar {
        guard case .reference(let store) = self else { fatalError("Expected object") }
        if store.kind == "array" {
            if key.units == Array("length".utf16) { return .boolean(false) }
            if let i = MuScalar.index(key), i < store.values.count { store.values[i] = .hole }
        } else if store.kind == "dictionary", let i = store.entry(.text(key.units)) { store.entries[i] = (.undefined,.undefined,false) }
        return .boolean(true)
    }
    public func makeIterator(_ mode: String = "default") -> MuIterator {
        if case .iterator(let iterator) = self { return iterator }
        if case .text = self { return MuIterator(self,"values") }
        guard case .reference(let store) = self, ["array","map","set"].contains(store.kind) else { fatalError("Not iterable") }
        return MuIterator(self,mode == "default" ? (store.kind == "map" ? "entries" : "values") : mode)
    }
    public func iterableValues() -> [MuScalar] {
        var values: [MuScalar] = []; let iterator = makeIterator()
        while let value = iterator.next() { MuScalar.bounded(values.count+1); values.append(value) }; return values
    }
    public func objectKeys(_ mode: String = "keys") -> MuScalar {
        var keys: [MuScalar] = []
        if case .text(let units) = self { keys = units.indices.map { .text(Array(String($0).utf16)) } }
        else if case .reference(let store) = self {
            if store.kind == "array" { keys = store.values.indices.filter { if case .hole = store.values[$0] { return false }; return true }.map { .text(Array(String($0).utf16)) } }
            if store.kind == "dictionary" {
                let active = store.entries.filter(\.active).map(\.key)
                keys = active.filter { MuScalar.index($0) != nil }.sorted { MuScalar.index($0)! < MuScalar.index($1)! } + active.filter { MuScalar.index($0) == nil }
            }
        } else { fatalError("Expected object") }
        return MuScalar.array(keys.map { mode == "values" ? get($0) : mode == "entries" ? MuScalar.array([$0,get($0)]) : $0 },mode == "keys" ? "string" : "value")
    }
}
