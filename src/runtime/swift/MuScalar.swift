import Foundation

/// A JavaScript exception preserves the original thrown value, including identity.
public struct MuJSException: Error, @unchecked Sendable {
    public let value: MuScalar
    public init(_ value: MuScalar) { self.value = value }
}

/// Bridge synchronous runtime callbacks without changing the existing host ABI.
public enum MuJS {
    private final class Pending { var error: MuJSException? }
    private static var pending: Pending {
        let key = "microJS2XXL.Swift.pendingException"
        if let value = Thread.current.threadDictionary[key] as? Pending { return value }
        let value = Pending(); Thread.current.threadDictionary[key] = value; return value
    }
    public static var hasException: Bool { pending.error != nil }
    public static var currentException: MuJSException? { pending.error }
    public static func restore(_ error: MuJSException) { pending.error = error }
    public static func check() throws {
        if let error = pending.error { pending.error = nil; throw error }
    }
    public static func evaluate<T>(_ body: () throws -> T) throws -> T {
        try check()
        let value: T
        do { value = try body() }
        catch { pending.error = nil; throw error }
        try check()
        return value
    }
    public static func bridge(_ body: () throws -> MuScalar) -> MuScalar {
        if hasException { return .undefined }
        do { return try evaluate(body) }
        catch let error as MuJSException { pending.error = error; return .undefined }
        catch { preconditionFailure("Unexpected native error: \(error)") }
    }
    public static func unhandled<T>(_ body: () throws -> T) -> T {
        do { return try evaluate(body) }
        catch let error as MuJSException {
            let value = error.value
            if case .reference(let store) = value, store.errorName != nil {
                let name = String(decoding: value.get(.text(Array("name".utf16))).units, as: UTF16.self)
                let message = String(decoding: value.get(.text(Array("message".utf16))).units, as: UTF16.self)
                fatalError(name + (message.isEmpty ? "" : ": " + message))
            }
            fatalError("Uncaught JavaScript throw: " + String(decoding: value.units, as: UTF16.self))
        } catch { preconditionFailure("Unexpected native error: \(error)") }
    }
}

public enum MuJSCompletion {
    case normal, returned(MuScalar), thrown(MuJSException), breaking(String), continuing(String)
    public static func capture(_ body: () throws -> MuJSCompletion) -> MuJSCompletion {
        do { return try MuJS.evaluate(body) }
        catch let error as MuJSException { return .thrown(error) }
        catch { preconditionFailure("Unexpected native error: \(error)") }
    }
}

// Bounded scalar JavaScript semantics. No Rust/C ABI or host interpreter.
public enum MuScalar {
    case number(Double), boolean(Bool), text([UInt16]), reference(MuStore), iterator(MuIterator), null, undefined, hole

    fileprivate static func keyText(_ s: String) -> MuScalar { .text(Array(s.utf16)) }

    // One identity per intrinsic. Only the permanent constructor/prototype
    // backlinks bypass the acyclic user-value check.
    nonisolated(unsafe) private static let intrinsics: [String:MuScalar] = {
        var table: [String:MuScalar] = [:]
        func hidden(_ target: MuScalar, _ key: String, _ value: MuScalar) {
            guard case .reference(let store) = target else { return }
            store.hidden.insert(Array(key.utf16))
            store.entries.append((keyText(key), value, true))
        }
        let root = dictionary([])
        table["Object.prototype"] = root
        hidden(root,"toString",function([]) { _, receiver, _ in receiver.objectTag() })
        hidden(root,"valueOf",function([]) { _, receiver, _ in receiver })
        hidden(root,"hasOwnProperty",function([]) { _, receiver, args in .boolean(receiver.hasOwn(arg(args,0))) })
        hidden(root,"isPrototypeOf",function([]) { _, receiver, args in .boolean(receiver.isPrototypeOfValue(arg(args,0))) })
        let functionRoot = function([]) { _,_,_ in .undefined }
        if case .reference(let f) = functionRoot { f.prototype = root }
        table["Function.prototype"] = functionRoot
        let stringify = function([]) { _, receiver, _ in receiver.errorString() }
        hidden(stringify,"name",keyText("toString"))
        hidden(stringify,"length",.number(0))
        for name in ["Error","TypeError","RangeError","ReferenceError","URIError","SyntaxError","EvalError","AggregateError"] {
            let proto = dictionary([])
            let ctor = function([]) { _,_,args in constructError(name,args) }
            guard case .reference(let p) = proto, case .reference(let c) = ctor else { continue }
            c.errorConstructor = name
            c.prototype = table["Error"] ?? functionRoot
            p.prototype = table["Error.prototype"] ?? root
            hidden(ctor,"prototype",proto)
            hidden(ctor,"name",keyText(name))
            hidden(ctor,"length",.number(name == "AggregateError" ? 2 : 1))
            hidden(proto,"constructor",ctor)
            hidden(proto,"name",keyText(name))
            hidden(proto,"message",keyText(""))
            if name == "Error" {
                hidden(proto,"toString",stringify)
                hidden(ctor,"isError",function([]) { _,_,args in
                    if case .reference(let value) = arg(args,0) { return .boolean(value.errorName != nil) }
                    return .boolean(false)
                })
            }
            table[name] = ctor
            table[name+".prototype"] = proto
        }
        return table
    }()
    public static func intrinsic(_ name: String) -> MuScalar { intrinsics[name]! }
    public func prototypeValue() -> MuScalar {
        guard case .reference(let store) = self else { return .null }
        if let parent = store.prototype { return parent }
        if MuJS.hasException || sameKey(Self.intrinsic("Object.prototype")) { return .null }
        return Self.intrinsic(store.kind == "function" ? "Function.prototype" : "Object.prototype")
    }
    public func isPrototypeOfValue(_ value: MuScalar) -> Bool {
        if MuJS.hasException || value.isPrimitive { return false }
        var cursor = value
        while case .reference = cursor {
            cursor = cursor.prototypeValue()
            if !cursor.isNullish && sameKey(cursor) { return true }
        }
        return false
    }
    public static func objectWithPrototype(_ parent: MuScalar) -> MuScalar {
        let value = dictionary([])
        if case .reference(let s) = value { s.prototype = parent }
        return value
    }
    public static func error(_ name: String, _ message: MuScalar = .undefined) -> MuScalar {
        constructError(name,[message])
    }
    public func initializeError(_ name: String, _ args: [MuScalar]) -> MuScalar {
        guard case .reference(let target) = self,
              case .reference(let source) = Self.constructError(name,args) else { return .undefined }
        target.errorName = name
        target.hidden.formUnion(source.hidden)
        for entry in source.entries {
            target.checkEdge(entry.value)
            target.entries.append(entry)
        }
        return .undefined
    }
    public func superBase() throws -> MuScalar {
        let base = prototypeValue()
        if base.isNullish { try Self.invalidProperty("Missing super prototype") }
        return base
    }
    public func linkClassPrototype(_ prototype: MuScalar) {
        guard case .reference(let ctor) = self, case .reference(let proto) = prototype else { return }
        ctor.hidden.insert(Array("prototype".utf16))
        ctor.entries.append((Self.keyText("prototype"),prototype,true))
        proto.hidden.insert(Array("constructor".utf16))
        proto.entries.append((Self.keyText("constructor"),self,true))
        proto.constructorBacklink = ctor
    }
    public static func constructError(_ name: String, _ args: [MuScalar]) -> MuScalar {
        MuJS.bridge {
            let value = objectWithPrototype(intrinsic(name + ".prototype"))
            guard case .reference(let store) = value else { return .undefined }
            store.errorName = name
            func install(_ key: String, _ item: MuScalar) {
                value.put(keyText(key),item)
                store.hidden.insert(Array(key.utf16))
            }
            let offset = name == "AggregateError" ? 1 : 0
            let message = arg(args,offset)
            if case .undefined = message {} else { install("message",try message.asJSString()) }
            let options = arg(args,offset+1)
            if case .reference = options, !options.isSymbol, options.hasProperty(keyText("cause")) {
                install("cause",try options.catchProperty(keyText("cause")))
            }
            if offset == 1 {
                try arg(args,0).withCatchIterator { iterator in install("errors",try iterator.catchRest()) }
            }
            return value
        }
    }
    public func asJSString() throws -> MuScalar {
        let result = try MuJS.evaluate { propertyKey() }
        if result.isSymbol { try Self.throwError("TypeError", Self.keyText("Cannot convert a Symbol value to a string")) }
        return result
    }
    private func errorString() -> MuScalar {
        MuJS.bridge {
            if isPrimitive { try Self.throwError("TypeError",Self.keyText("Error.prototype.toString called on non-object")) }
            func part(_ key: String, _ fallback: String) throws -> [UInt16] {
                let item = try catchProperty(Self.keyText(key))
                if case .undefined = item { return Array(fallback.utf16) }
                return try item.asJSString().units
            }
            let name = try part("name","Error")
            let message = try part("message","")
            if name.isEmpty { return .text(message) }
            return message.isEmpty ? .text(name) : .text(name + [58,32] + message)
        }
    }
    public static func throwError(_ name: String, _ message: MuScalar = .undefined) throws -> Never {
        let value = try MuJS.evaluate { error(name, message) }
        throw MuJSException(value)
    }
    public static func throwValue(_ value: MuScalar) throws -> Never {
        try MuJS.check()
        throw MuJSException(value)
    }
    public static func functionThrowing(_ captures: [MuScalar], _ callback: @escaping ([MuScalar], MuScalar, [MuScalar]) throws -> MuScalar) -> MuScalar {
        if MuJS.hasException { return .undefined }
        return function(captures) { env, receiver, args in MuJS.bridge { try callback(env, receiver, args) } }
    }

    public var number: Double {
        switch self {
        case .number(let n): return n
        case .boolean(let b): return b ? 1 : 0
        case .text(let units): return MuScalar.parseNumber(units)
        case .null: return 0
        case .reference, .iterator: precondition(!isSymbol,"Cannot convert Symbol to number"); return primitive.number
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
        if MuJS.hasException { return .undefined }
        if type == "value" { return self }
        if !["double","int","uint","bool","string"].contains(type) && MuScalar.shape(type) == nil {
            if case .null = self { return self }
            guard case .reference(let store) = self, store.kind == "object", store.classNames.contains(type) else { fatalError("Expected class instance") }; return self
        }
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
        if MuJS.hasException { return .undefined }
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
        if MuJS.hasException { return false }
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
            if strict || a.isSymbol || b.isSymbol { return false }
            if case .null = a { return false }; if case .null = b { return false }
            if case .undefined = a { return false }; if case .undefined = b { return false }
            return equalPrimitive(a.primitive,b.primitive)
        }
    }
    public static func binary(_ op: String, _ a: MuScalar, _ b: MuScalar) -> MuScalar {
        if MuJS.hasException { return .undefined }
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
        if MuJS.hasException { return .undefined }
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
    fileprivate var regex: MuRegex?
    let kind: String
    let keyType: String
    let valueType: String
    var values: [MuScalar] = []
    var methods: [(key: MuScalar, value: MuScalar)] = []
    var className = ""
    fileprivate var attributes: [MuAttributes] = []
    var sealed = false
    var frozen = false
    var extensible = true
    var ordinaryProperties: Bool { kind == "object" || kind == "class" || kind == "dictionary" || kind == "function" }
    var hidden = Set<[UInt16]>()
    var errorConstructor: String?
    var errorName: String?
    var classNames: [String] = []
    var prototype: MuScalar?
    // Generated class prototype -> constructor links are permanent runtime metadata.
    // Do not mistake paths through that backlink for cyclic user-owned values.
    weak var constructorBacklink: MuStore?
    var getters: [(key: MuScalar, value: MuScalar)] = []
    var setters: [(key: MuScalar, value: MuScalar)] = []
    var privateValues: [String:MuScalar] = [:]
    var privateKinds: [String:String] = [:]
    var privateGetters: [String:MuScalar] = [:]
    var privateSetters: [String:MuScalar] = [:]
    var propertyOrder: [MuScalar] = []
    var methodsAreOwn = false
    var fieldTypes: [String:String] = [:]
    var callback: (([MuScalar], MuScalar, [MuScalar]) -> MuScalar)?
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

// Descriptor flags are separate from values so reading metadata never invokes a getter.
fileprivate struct MuAttributes {
    let key: MuScalar
    var enumerable: Bool
    var configurable: Bool
    var writable: Bool
    var accessor: Bool
}

extension MuStore {
    fileprivate func flags(_ key: MuScalar) -> MuAttributes? {
        attributes.first { $0.key.sameKey(key) }
    }
    fileprivate func canStore(_ value: MuScalar) -> Bool {
        var seen = Set<ObjectIdentifier>()
        return !value.reaches(self,&seen)
    }
}

extension MuScalar {
    private static func invalidProperty(_ reason: String) throws -> Never {
        try throwError("TypeError",keyText(reason))
    }
    private static func sameDescriptorValue(_ a: MuScalar, _ b: MuScalar) -> Bool {
        if case .number(let x) = a, case .number(let y) = b, x == 0 && y == 0 { return x.sign == y.sign }
        return sameValueZero(a,b)
    }
    private func attributesFor(_ key: MuScalar) -> MuAttributes? {
        guard case .reference(let store) = self, var attr = rawAttributes(key) else { return nil }
        if store.sealed { attr.configurable = false }
        if store.frozen && !attr.accessor { attr.writable = false }
        return attr
    }
    private func rawAttributes(_ key: MuScalar) -> MuAttributes? {
        guard case .reference(let store) = self else { return nil }
        if let flags = store.flags(key) { return flags }
        guard hasOwn(key) else { return nil }
        let fixed = (store.errorConstructor != nil || store.kind == "class") && key.sameKey(Self.keyText("prototype"))
        let length = store.kind == "array" && key.sameKey(Self.keyText("length"))
        let writable = !fixed && !(store.kind == "function" && (key.sameKey(Self.keyText("length")) || key.sameKey(Self.keyText("name"))))
        let accessor = store.getters.contains { $0.key.sameKey(key) } || store.setters.contains { $0.key.sameKey(key) }
        let method = store.methods.contains { $0.key.sameKey(key) }
        let enumerable = !length && !accessor && !method && (key.isSymbol || !store.hidden.contains(key.units))
        return MuAttributes(key:key, enumerable:enumerable, configurable:!fixed && !length, writable:writable, accessor:accessor)
    }
    private func inheritedFlags(_ key: MuScalar) -> MuAttributes? {
        guard case .reference(let store) = self else { return nil }
        if let own = attributesFor(key) { return own }
        return store.prototype?.inheritedFlags(key)
    }
    private func fieldsFor(_ key: MuScalar) -> [String:MuScalar]? {
        guard case .reference(let store) = self, let flags = attributesFor(key) else { return nil }
        var result: [String:MuScalar] = ["enumerable":.boolean(flags.enumerable),"configurable":.boolean(flags.configurable)]
        if flags.accessor {
            result["get"] = store.getters.first { $0.key.sameKey(key) }?.value ?? .undefined
            result["set"] = store.setters.first { $0.key.sameKey(key) }?.value ?? .undefined
        } else {
            result["value"] = get(key)
            result["writable"] = .boolean(flags.writable)
        }
        return result
    }
    public func ownDescriptor(_ raw: MuScalar) -> MuScalar {
        guard let fields = fieldsFor(raw.propertyKey()) else { return .undefined }
        return Self.dictionary(["value","writable","get","set","enumerable","configurable"].compactMap { name in
            fields[name].map { (Self.keyText(name),$0) }
        })
    }
    private func readDescriptor() throws -> [String:MuScalar] {
        if isPrimitive { try Self.invalidProperty("Expected property descriptor") }
        var result: [String:MuScalar] = [:]
        for name in ["enumerable","configurable","value","writable","get","set"] {
            let key = Self.keyText(name)
            if !hasProperty(key) { continue }
            let item = try catchProperty(key)
            if name == "get" || name == "set" {
                switch item {
                case .undefined: break
                case .reference(let f) where f.kind == "function": break
                default: try Self.invalidProperty("Accessor must be callable or undefined")
                }
            }
            result[name] = item
        }
        if (result["get"] != nil || result["set"] != nil) && (result["value"] != nil || result["writable"] != nil) {
            try Self.invalidProperty("Mixed data and accessor descriptor")
        }
        return result
    }
    // Validate before mutating. Missing fields preserve an existing descriptor.
    private func installDescriptor(_ key: MuScalar, _ input: [String:MuScalar]) throws -> Bool {
        guard case .reference(let store) = self, store.ordinaryProperties || store.kind == "array" else {
            try Self.invalidProperty("Descriptor target is outside Swift ordinary object support")
        }
        let length = store.kind == "array" && key.sameKey(Self.keyText("length"))
        let index = store.kind == "array" ? Self.index(key) : nil
        var fields = input
        if length, let n = input["value"] { fields["value"] = .number(Double(try Self.arrayLength(n))) }
        if let i = index, i >= store.values.count {
            if attributesFor(Self.keyText("length"))?.writable == false { return false }
            if i >= Self.collectionLimit { try Self.throwError("RangeError",Self.keyText("Swift collection limit")) }
        }
        let previous = attributesFor(key)
        let old = fieldsFor(key) ?? [:]
        if previous == nil && !store.extensible { return false }
        let data = fields["value"] != nil || fields["writable"] != nil
        let accessor = fields["get"] != nil || fields["set"] != nil
        let wasAccessor = previous?.accessor ?? false
        let isAccessor = accessor || (!data && wasAccessor)
        let enumerable = fields["enumerable"]?.truth ?? previous?.enumerable ?? false
        let configurable = fields["configurable"]?.truth ?? previous?.configurable ?? false
        let writable = !isAccessor && (fields["writable"]?.truth ?? old["writable"]?.truth ?? false)
        if let prev = previous, !prev.configurable {
            if configurable || prev.enumerable != enumerable || wasAccessor != isAccessor { return false }
            if wasAccessor || !prev.writable {
                if writable { return false }
                for name in ["value","get","set"] {
                    if let item = fields[name], !Self.sameDescriptorValue(item,old[name] ?? .undefined) { return false }
                }
            }
        }
        let value = isAccessor ? MuScalar.undefined : fields["value"] ?? old["value"] ?? .undefined
        let getter = fields["get"] ?? old["get"] ?? .undefined
        let setter = fields["set"] ?? old["set"] ?? .undefined
        for item in isAccessor ? [getter,setter] : [value] {
            if !store.canStore(item) && !Self.sameDescriptorValue(item,old["value"] ?? .undefined) {
                try Self.invalidProperty("Cyclic Swift collections are not supported")
            }
        }
        if !isAccessor && fields["value"] != nil && !length && (store.kind != "array" || index != nil) {
            let type = key.isSymbol ? store.valueType : store.fieldTypes[String(decoding:key.units,as:UTF16.self)] ?? store.valueType
            _ = value.checked(type)
        }
        store.attributes.removeAll { $0.key.sameKey(key) }
        store.attributes.append(MuAttributes(key:key,enumerable:enumerable,configurable:configurable,writable:writable,accessor:isAccessor))
        store.methods.removeAll { $0.key.sameKey(key) }
        store.getters.removeAll { $0.key.sameKey(key) }
        store.setters.removeAll { $0.key.sameKey(key) }
        if isAccessor {
            if !getter.isNullish { store.getters.append((key,getter)) }
            if !setter.isNullish { store.setters.append((key,setter)) }
        }
        if length { return resizeArray(store,Int(value.number)) }
        if let i = index {
            if i >= store.values.count { store.values.append(contentsOf:Array(repeating:.hole,count:i+1-store.values.count)) }
            store.values[i] = value
            return true
        }
        if !store.propertyOrder.contains(where: { $0.sameKey(key) }) { store.propertyOrder.append(key) }
        // Keep the entry slot across data/accessor transitions for enumeration order.
        if let i = store.entry(key) { store.entries[i].value = value }
        else { Self.bounded(store.entries.count+1); store.entries.append((key,value,true)) }
        return true
    }
    private func propertyKeys() -> [MuScalar] {
        guard case .reference(let store) = self else { return [] }
        var keys = store.entries.filter { $0.active }.map(\.key)
        for key in store.propertyOrder where !keys.contains(where: { $0.sameKey(key) }) && hasOwn(key) { keys.append(key) }
        if store.kind == "array" {
            let indices = store.values.indices.compactMap { i -> MuScalar? in
                if case .hole = store.values[i] { return nil }
                return Self.keyText(String(i))
            }
            return indices + [Self.keyText("length")] + keys.filter { !$0.isSymbol } + keys.filter { $0.isSymbol }
        }
        let strings = keys.filter { !$0.isSymbol }
        let indices = strings.filter { Self.index($0) != nil }.sorted { Self.index($0)! < Self.index($1)! }
        return indices + strings.filter { Self.index($0) == nil } + keys.filter { $0.isSymbol }
    }
    private func defineMany(_ descriptors: MuScalar) throws {
        if descriptors.isNullish { try Self.invalidProperty("Expected descriptor map") }
        var pending: [(MuScalar,[String:MuScalar])] = []
        for key in descriptors.propertyKeys() where descriptors.attributesFor(key)?.enumerable == true {
            pending.append((key,try descriptors.catchProperty(key).readDescriptor()))
        }
        for (key,fields) in pending {
            if try !installDescriptor(key,fields) { try Self.invalidProperty("Cannot redefine property") }
        }
    }
    private func changePrototype(_ parent: MuScalar) throws -> Bool {
        if case .null = parent {} else if parent.isPrimitive { try Self.invalidProperty("Invalid prototype") }
        guard case .reference(let store) = self, store.ordinaryProperties else { try Self.invalidProperty("Expected ordinary object") }
        if prototypeValue().sameKey(parent) { return true }
        if !store.extensible || sameKey(Self.intrinsic("Object.prototype")) || sameKey(parent) || isPrototypeOfValue(parent) || !store.canStore(parent) { return false }
        store.prototype = parent
        return true
    }
    private func assignmentAllowed(_ key: MuScalar, _ receiver: MuScalar) -> Bool {
        guard case .reference(let destination) = receiver else { return false }
        if destination.kind == "array", let i = Self.index(key), i >= destination.values.count,
            receiver.attributesFor(Self.keyText("length"))?.writable == false { return false }
        if let flags = inheritedFlags(key) {
            if flags.accessor { return (accessor(key) ?? nil) != nil }
            if !flags.writable { return false }
        }
        if let current = receiver.attributesFor(key) { return !current.accessor && current.writable }
        return destination.extensible
    }
    // Object.assign uses Set on the target. Literal spread creates fresh own data properties.
    public func literalProperty(_ key: MuScalar, _ kind: String, _ value: MuScalar) throws {
        var fields: [String:MuScalar] = ["enumerable":.boolean(true),"configurable":.boolean(true)]
        if kind == "init" { fields["value"] = value; fields["writable"] = .boolean(true) }
        else { fields[kind] = value }
        if try !installDescriptor(key,fields) { try Self.invalidProperty("Cannot define literal property") }
    }
    public func copyProperties(_ source: MuScalar, assign: Bool) throws {
        if source.isNullish { return }
        let keys: [MuScalar]
        if case .text(let units) = source { keys = units.indices.map { Self.keyText(String($0)) } }
        else { keys = source.propertyKeys() }
        for key in keys {
            if case .reference = source, source.attributesFor(key)?.enumerable != true { continue }
            let item = try source.catchProperty(key)
            if assign && !assignmentAllowed(key,self) { try Self.invalidProperty("Cannot assign property") }
            if assign { try MuJS.evaluate { _ = put(key,item) } }
            else { try literalProperty(key,"init",item) }
        }
    }

    private static func arrayLength(_ value: MuScalar) throws -> Int {
        let n = try MuJS.evaluate { value.number }
        guard n.isFinite && n >= 0 && n <= Double(collectionLimit) && n.rounded(.towardZero) == n else {
            try throwError("RangeError",keyText("Invalid array length"))
        }
        return Int(n)
    }
    // ArraySetLength removes entries from the end. A non-configurable index
    // stops the shrink after all higher configurable properties have gone.
    private func resizeArray(_ store: MuStore, _ count: Int) -> Bool {
        if count >= store.values.count {
            store.values.append(contentsOf:Array(repeating:.hole,count:count-store.values.count))
            return true
        }
        var end = count
        if store.sealed {
            for i in stride(from:store.values.count-1,through:count,by:-1) {
                if case .hole = store.values[i] { continue }
                end = i+1
                break
            }
        } else {
            for attr in store.attributes where !attr.configurable {
                if let i = Self.index(attr.key) { end = max(end,i+1) }
            }
        }
        store.values.removeLast(store.values.count-end)
        func removed(_ key: MuScalar) -> Bool { (Self.index(key) ?? -1) >= end }
        store.attributes.removeAll { removed($0.key) }
        store.getters.removeAll { removed($0.key) }
        store.setters.removeAll { removed($0.key) }
        return end == count
    }
    fileprivate func arrayItem(_ store: MuStore, _ i: Int) -> MuScalar {
        if i >= store.values.count { return .hole }
        if !store.getters.isEmpty {
            let key = Self.keyText(String(i))
            if let g = store.getters.first(where: { $0.key.sameKey(key) }) { return g.value.call(self,[]) }
        }
        return store.values[i]
    }
    public func methodValue(_ name: String) -> MuScalar {
        let key = Self.keyText(name)
        if isNullish || hasNamedProperty(key) { return get(key) }
        let available: Bool
        switch self {
        case .text:
            available = ["charAt","charCodeAt","codePointAt","at","slice","substring","trim","trimStart","trimEnd","concat","repeat","indexOf","lastIndexOf","includes","startsWith","endsWith","match","matchAll","replace","search","split"].contains(name)
        case .reference(let store):
            switch store.kind {
            case "array": available = ["some","every","find","findIndex","map","filter","forEach","push","pop","shift","unshift","splice","join","reverse","fill","keys","values","entries","at","includes","indexOf","lastIndexOf","slice","concat"].contains(name)
            case "map","set": available = ["has","delete","clear","keys","values","entries"].contains(name) || (store.kind == "map" ? ["get","set"].contains(name) : name == "add")
            case "function": available = name == "call" || name == "bind"
            default: available = false
            }
        default: available = false
        }
        if available || ["hasOwnProperty","isPrototypeOf","propertyIsEnumerable"].contains(name) {
            return Self.function([]) { _, receiver, args in receiver.method(name,args) }
        }
        return get(key)
    }
    public static func objectOperation(_ op: String, _ args: [MuScalar], _ reflect: Bool) throws -> MuScalar {
        let target = arg(args,0), raw = arg(args,1), value = arg(args,2)
        func outcome(_ ok: Bool) throws -> MuScalar {
            if reflect { return .boolean(ok) }
            if !ok { try invalidProperty("Cannot perform " + op) }
            return target
        }
        if op == "create" {
            if case .null = target {} else if target.isPrimitive { try invalidProperty("Invalid prototype") }
            let result = objectWithPrototype(target)
            if case .undefined = raw {} else { try result.defineMany(raw) }
            return result
        }
        if !reflect && target.isPrimitive && ["seal","freeze","isFrozen","isSealed"].contains(op) {
            return op.hasPrefix("is") ? .boolean(true) : target
        }
        if target.isPrimitive {
            if !reflect && !target.isNullish {
                if op == "isExtensible" { return .boolean(false) }
                if op == "preventExtensions" { return target }
                if op == "setPrototypeOf" && (!raw.isPrimitive || raw.sameKey(.null)) { return target }
            }
            try invalidProperty("Expected object")
        }
        guard case .reference(let store) = target else { try invalidProperty("Expected object storage") }
        switch op {
        case "assign":
            for source in args.dropFirst() { try target.copyProperties(source,assign:true) }
            return target
        case "seal","freeze":
            guard store.ordinaryProperties || store.kind == "array" else { try invalidProperty("Unsupported integrity target") }
            store.extensible = false
            store.sealed = true
            if op == "freeze" { store.frozen = true }
            return target
        case "isFrozen","isSealed":
            if store.extensible { return .boolean(false) }
            if store.frozen || (store.sealed && op == "isSealed") { return .boolean(true) }
            for key in target.propertyKeys() {
                if let flags = target.attributesFor(key), flags.configurable || (op == "isFrozen" && !flags.accessor && flags.writable) { return .boolean(false) }
            }
            return .boolean(true)
        case "getPrototypeOf": return target.prototypeValue()
        case "setPrototypeOf": return try outcome(target.changePrototype(raw))
        case "isExtensible": return .boolean(store.extensible)
        case "preventExtensions":
            if !store.ordinaryProperties && store.kind != "array" { try invalidProperty("Expected ordinary object") }
            store.extensible = false
            return try outcome(true)
        case "defineProperties": try target.defineMany(raw); return target
        case "getOwnPropertyDescriptors","getOwnPropertyNames","ownKeys":
            guard store.ordinaryProperties || store.kind == "array" else { try invalidProperty("Expected ordinary object") }
            let keys = target.propertyKeys()
            if op == "getOwnPropertyDescriptors" { return dictionary(keys.map { ($0,target.ownDescriptor($0)) }) }
            return array(op == "ownKeys" ? keys : keys.filter { !$0.isSymbol })
        default: break
        }
        let key = try MuJS.evaluate { raw.propertyKey() }
        switch op {
        case "defineProperty": return try outcome(target.installDescriptor(key,value.readDescriptor()))
        case "getOwnPropertyDescriptor": return target.ownDescriptor(key)
        case "has": return .boolean(target.hasProperty(key))
        case "deleteProperty": return target.deleteProperty(key)
        case "get":
            if store.kind == "array" && target.attributesFor(key)?.accessor != true { return target.get(key) }
            return target.getWithReceiver(key,args.count > 2 ? value : target)
        case "set":
            let receiver = args.count > 3 ? args[3] : target
            if !target.assignmentAllowed(key,receiver) { return .boolean(false) }
            if store.kind == "array" && key.sameKey(keyText("length")) && receiver.sameKey(target) {
                return .boolean(try target.installDescriptor(key,["value":value]))
            }
            if let setter = target.accessor(key) ?? nil { _ = setter.call(receiver,[value]) }
            else if receiver.hasOwn(key) { receiver.put(key,value) }
            else { return .boolean(try receiver.installDescriptor(key,["value":value,"writable":.boolean(true),"enumerable":.boolean(true),"configurable":.boolean(true)])) }
            return .boolean(true)
        default: try invalidProperty("Unsupported property operation")
        }
    }
}

// A destructuring failure is a new abrupt completion of the catch clause.
// Close an iterator on early exit, but keep the original binding error.
extension MuScalar {
    public func catchRestObject(_ excluded: [MuScalar]) throws -> MuScalar {
        try requireCatchObject()
        let copy = MuScalar.dictionary([])
        switch self {
        case .text, .reference: break
        default: return copy
        }
        // Snapshot own keys, then recheck presence before each read. A getter
        // may delete a later property. Symbols follow string keys.
        guard case .reference(let strings) = objectKeys() else { return copy }
        var keys = strings.values
        if case .reference(let source) = self {
            keys += source.entries.filter { $0.active && $0.key.isSymbol }.map(\.key)
        }
        for key in keys where !excluded.contains(where: { $0.sameKey(key) }) && hasOwn(key) && attributesFor(key)?.enumerable != false {
            copy.put(key,try catchProperty(key))
        }
        return copy
    }

    public func requireCatchObject() throws {
        if isNullish { try MuScalar.throwError("TypeError", .text(Array("Cannot destructure null or undefined".utf16))) }
    }

    public func catchProperty(_ key: MuScalar) throws -> MuScalar {
        try requireCatchObject()
        switch self {
        case .boolean, .number:
            _ = try MuJS.evaluate { key.propertyKey() }
            return .undefined
        default: return try MuJS.evaluate { get(key) }
        }
    }

    fileprivate func iteratorCall(_ receiver: MuScalar) throws -> MuScalar {
        guard case .reference(let store) = self, store.kind == "function" else {
            try MuScalar.throwError("TypeError", .text(Array("Iterator method is not callable".utf16)))
        }
        let result = try MuJS.evaluate { call(receiver, []) }
        if result.isPrimitive { try MuScalar.throwError("TypeError", .text(Array("Expected iterator object".utf16))) }
        return result
    }

    public func withCatchIterator(_ body: (MuIterator) throws -> Void) throws {
        let iterator: MuIterator
        if case .iterator(let value) = self { iterator = value }
        else {
            let method = try catchProperty(MuScalar.iteratorSymbol)
            let result = try method.iteratorCall(self)
            if case .iterator(let value) = result { iterator = value }
            else { iterator = try MuJS.evaluate { MuIterator(result, "custom") } }
        }
        do { try MuJS.evaluate { try body(iterator) } }
        catch {
            try? iterator.finishBinding()
            throw error
        }
        try iterator.finishBinding()
    }
}

extension MuIterator {
    fileprivate func finishBinding() throws {
        if exhausted || mode != "custom" { return }
        let method = try owner.catchProperty(.text(Array("return".utf16)))
        if !method.isNullish { _ = try method.iteratorCall(owner) }
    }

    private func bindingStep(discard: Bool) throws -> MuScalar? {
        guard !exhausted else { return nil }
        guard let method = nextMethod else { return try MuJS.evaluate { next() } }
        do {
            let item = try method.iteratorCall(owner)
            if try item.catchProperty(.text(Array("done".utf16))).truth { exhausted = true; return nil }
            if discard { return .undefined }
            return try item.catchProperty(.text(Array("value".utf16)))
        } catch {
            exhausted = true
            throw error
        }
    }

    public func catchNext(discard: Bool = false) throws -> MuScalar {
        try bindingStep(discard: discard) ?? .undefined
    }

    public func catchRest() throws -> MuScalar {
        var items: [MuScalar] = []
        while let item = try bindingStep(discard: false) {
            MuScalar.bounded(items.count + 1)
            items.append(item)
        }
        return MuScalar.array(items)
    }
}

public final class MuIterator {
    let owner: MuScalar
    let mode: String
    var index = 0
    var exhausted = false
    private var nextMethod: MuScalar?
    fileprivate init(_ owner: MuScalar, _ mode: String) { self.owner = owner; self.mode = mode; if mode == "custom" { nextMethod = owner.get(.text(Array("next".utf16))) } }
    public func next() -> MuScalar? {
        if MuJS.hasException { return nil }
        if exhausted { return nil }
        if let method = nextMethod {
            let result = method.call(owner,[]); if MuJS.hasException { exhausted = true; return nil }
            precondition(!result.isPrimitive,"Iterator result must be object")
            let done = result.get(.text(Array("done".utf16))); if MuJS.hasException { exhausted = true; return nil }; if done.truth { exhausted = true; return nil }
            let value = result.get(.text(Array("value".utf16)))
            if MuJS.hasException { exhausted = true; return nil }
            return value
        }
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
                let value = owner.arrayItem(store,i).visible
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
    public func close() {
        if exhausted || MuJS.hasException { return }
        if mode == "custom" {
            let method = owner.get(.text(Array("return".utf16))); if MuJS.hasException { return }
            if !method.isNullish { let result = method.call(owner,[]); if MuJS.hasException { return }; precondition(!result.isPrimitive,"Iterator return must be object") }
        }
    }
    func reaches(_ target: MuStore, _ seen: inout Set<ObjectIdentifier>) -> Bool {
        if MuJS.hasException { return false }; return owner.reaches(target,&seen) || (nextMethod?.reaches(target,&seen) ?? false) }
}

extension MuScalar {
    public static func isArray(_ value: MuScalar) -> MuScalar {
        if MuJS.hasException { return .undefined }
        if case .reference(let store) = value { return .boolean(store.kind == "array") }; return .boolean(false)
    }
    public static func fromCharCodes(_ args: [MuScalar], points: Bool = false) -> MuScalar {
        if MuJS.hasException { return .undefined }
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
        if MuJS.hasException { return .undefined }
        guard case .text(let s) = self else { fatalError("Expected string") }
        let a = MuScalar.arg(args,0), b = MuScalar.arg(args,1), length = s.count
        if ["match","matchAll","replace","search"].contains(name) {
            if !a.isNullish {
                // String.matchAll validates IsRegExp/flags before looking up @@matchAll.
                if name == "matchAll", !a.isPrimitive {
                    let marker = a.protocolMethod(MuScalar.matchSymbol)
                    if MuJS.hasException { return .undefined }
                    if marker.truth {
                        let flags = a.get(.text(Array("flags".utf16)))
                        if MuJS.hasException { return .undefined }
                        precondition(!flags.isNullish,"matchAll requires flags")
                        precondition(flags.propertyKey().units.contains(103),"matchAll requires global flag")
                    }
                }
                let key = name == "match" ? MuScalar.matchSymbol : name == "matchAll" ? MuScalar.matchAllSymbol : name == "replace" ? MuScalar.replaceSymbol : MuScalar.searchSymbol
                let hook = a.protocolMethod(key)
                if MuJS.hasException { return .undefined }
                if !hook.isNullish { return hook.call(a,name == "replace" ? [self,b] : [self]) }
            }
            if name == "replace" { return literalReplace(a,b) }
            return MuScalar.regexp(a,name == "matchAll" ? .text(Array("g".utf16)) : .undefined).regexMethod(name,[self])
        }
        if name == "split", !a.isNullish {
            let hook = a.protocolMethod(MuScalar.splitSymbol)
            if MuJS.hasException { return .undefined }
            if !hook.isNullish { return hook.call(a,[self,b]) }
        }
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
            func matches(_ i: Int) -> Bool {
        if MuJS.hasException { return false }; return i >= 0 && i+needle.count <= length && Array(s[i..<i+needle.count]) == needle }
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
            if case .undefined = a { return MuScalar.array(limit == 0 ? [] : [self],"string") }
            let separator = a.propertyKey().units
            if limit == 0 { return MuScalar.array([],"string") }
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
    // Structural operations must use property semantics once an array has
    // descriptors. Keep dense unconstrained arrays on the bulk path.
    private func mutateArray(_ store: MuStore, _ name: String, _ args: [MuScalar]) throws -> MuScalar {
        let n = store.values.count
        func read(_ i: Int) throws -> MuScalar { try MuJS.evaluate { arrayItem(store,i) } }
        func write(_ i: Int, _ item: MuScalar) throws {
            let key = Self.keyText(String(i))
            if case .hole = item {
                if !deleteProperty(key).truth { try Self.invalidProperty("Cannot delete array index") }
            } else { try MuJS.evaluate { _ = put(key,item) } }
        }
        let a = Self.arg(args,0), b = Self.arg(args,1)
        if name == "reverse" {
            for i in 0..<(n/2) {
                let j = n-1-i, left = try read(i), right = try read(j)
                if case .hole = right { try write(j,left); try write(i,right) }
                else { try write(i,right); try write(j,left) }
            }
            return self
        }
        if name == "fill" {
            let start = Self.position(b,n,0,relative:true), end = Self.position(Self.arg(args,2),n,n,relative:true)
            for i in start..<max(start,end) { try write(i,a) }
            return self
        }
        let start: Int, count: Int, items: [MuScalar]
        switch name {
        case "push": (start,count,items) = (n,0,args)
        case "unshift": (start,count,items) = (0,0,args)
        case "pop": (start,count,items) = (max(0,n-1),min(1,n),[])
        case "shift": (start,count,items) = (0,min(1,n),[])
        default:
            start = Self.position(a,n,0,relative:true)
            count = args.isEmpty ? 0 : args.count == 1 ? n-start : Int(max(0,min(Double(n-start),Self.integer(b))))
            items = Array(args.dropFirst(2))
        }
        let delta = items.count-count
        if n+delta > Self.collectionLimit { try Self.throwError("RangeError",Self.keyText("Swift collection limit")) }
        let removed = try (start..<(start+count)).map(read)
        if delta < 0 {
            for i in (start+count)..<n { try write(i+delta,read(i)) }
            for i in stride(from:n-1,through:n+delta,by:-1) { try write(i,.hole) }
        } else if delta > 0 {
            for i in stride(from:n-1,through:start+count,by:-1) { try write(i+delta,read(i)) }
        }
        for (i,item) in items.enumerated() { try write(start+i,item) }
        let length = MuScalar.number(Double(n+delta))
        try MuJS.evaluate { _ = put(Self.keyText("length"),length) }
        if name == "splice" { return Self.array(removed,store.valueType) }
        if name == "shift" || name == "pop" { return removed.first?.visible ?? .undefined }
        return length
    }
    public func method(_ name: String, _ args: [MuScalar]) -> MuScalar {
        if MuJS.hasException { return .undefined }
        if isNullish { return MuJS.bridge { try Self.invalidProperty("Property read on non-object") } }
        if case .reference(let store)=self,store.regex != nil,["exec","test","toString"].contains(name) {return regexMethod(name,args)}
        if case .reference(let store) = self, store.kind == "object" || store.kind == "dictionary" || store.kind == "class", hasNamedProperty(.text(Array(name.utf16))) { return get(.text(Array(name.utf16))).call(self,args) }
        if name == "isPrototypeOf" { return .boolean(isPrototypeOfValue(MuScalar.arg(args,0))) }
        if name == "propertyIsEnumerable" { return .boolean(attributesFor(MuScalar.arg(args,0).propertyKey())?.enumerable == true) }
        if name == "call" { return call(MuScalar.arg(args,0),Array(args.dropFirst())) }
        if name == "bind" {
            guard case .reference(let store) = self, store.kind == "function" else { fatalError("Not callable") }
            return MuScalar.function([self,MuScalar.arg(args,0)] + Array(args.dropFirst())) { env,_,values in env[0].call(env[1],Array(env.dropFirst(2))+values) }
        }
        if ["some","every","find","findIndex","filter","map","forEach"].contains(name) {
            guard case .reference(let store) = self, store.kind == "array" else { return MuJS.bridge { try Self.invalidProperty("Not callable") } }
            let callback = MuScalar.arg(args,0), receiver = MuScalar.arg(args,1)
            guard case .reference(let function) = callback, function.kind == "function" else { return MuJS.bridge { try Self.invalidProperty("Not callable") } }
            let length = store.values.count; var output: [MuScalar] = []
            for i in 0..<length {
                let value = arrayItem(store,i)
                if case .hole = value, name != "find" && name != "findIndex" { if name == "map" { output.append(.hole) }; continue }
                let result = callback.call(receiver,[value.visible,.number(Double(i)),self]); if MuJS.hasException { return .undefined }
                if name == "some" && result.truth { return .boolean(true) }
                if name == "every" && !result.truth { return .boolean(false) }
                if (name == "find" || name == "findIndex") && result.truth { return name == "find" ? value.visible : .number(Double(i)) }
                if name == "filter" && result.truth { output.append(value.visible) }
                if name == "map" { output.append(result) }
            }
            if name == "some" || name == "every" { return .boolean(name == "every") }
            if name == "find" || name == "forEach" { return .undefined }
            if name == "findIndex" { return .number(-1) }
            return MuScalar.array(output)
        }
        if case .text = self { return stringMethod(name,args) }
        guard case .reference(let store) = self else { return MuJS.bridge { try Self.invalidProperty("Not callable") } }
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
        guard store.kind == "array" else { return MuJS.bridge { try Self.invalidProperty("Not callable") } }
        if (!store.extensible || !store.attributes.isEmpty) && ["push","pop","shift","unshift","reverse","fill","splice"].contains(name) {
            return MuJS.bridge { try mutateArray(store,name,args) }
        }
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
            if !i.isFinite || i < 0 || i >= Double(store.values.count) { return .undefined }; return arrayItem(store,Int(i)).visible
        case "slice":
            let start = MuScalar.position(a,store.values.count,0,relative:true), end = MuScalar.position(b,store.values.count,store.values.count,relative:true)
            return MuScalar.array((start..<max(start,end)).map { arrayItem(store,$0) },store.valueType)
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
                if name == "includes" ? MuScalar.sameValueZero(arrayItem(store,i).visible,a) : MuScalar.equal(arrayItem(store,i),a,strict:true) { return name == "includes" ? .boolean(true) : .number(Double(i)) }
            }; return name == "includes" ? .boolean(false) : .number(-1)
        case "lastIndexOf":
            let length = store.values.count
            if length == 0 { return .number(-1) }
            var start = args.count > 1 ? MuScalar.integer(b) : Double(length-1)
            if start < 0 { start += Double(length) }; start = min(start,Double(length-1))
            if start < 0 { return .number(-1) }
            for i in stride(from:Int(start),through:0,by:-1) {
                if case .hole = store.values[i] { continue }
                if MuScalar.equal(arrayItem(store,i),a,strict:true) { return .number(Double(i)) }
            }; return .number(-1)
        case "join":
            let separator: [UInt16]; if case .undefined = a { separator = [44] } else { separator = a.units }
            var units: [UInt16] = []
            for i in store.values.indices {
                let item = arrayItem(store,i)
                if i > 0 { MuScalar.bounded(units.count+separator.count); units += separator }
                switch item { case .undefined,.null,.hole: break; default: let text = item.units; MuScalar.bounded(units.count+text.count); units += text }
            }; return .text(units)
        case "concat":
            var items: [MuScalar] = []
            for item in [self] + args {
                let hook = item.isPrimitive ? MuScalar.undefined : item.protocolMethod(MuScalar.isConcatSpreadableSymbol)
                let spread: Bool; if case .undefined = hook { spread = MuScalar.isArray(item).truth } else { spread = hook.truth }
                if spread {
                    let n = item.get(.text(Array("length".utf16))).number
                    let length = n.isNaN || n <= 0 ? 0 : min(n.rounded(.towardZero),9007199254740991)
                    precondition(length.isFinite && length <= Double(MuScalar.collectionLimit-items.count),"Swift collection limit")
                    for i in 0..<Int(length) { let key = MuScalar.text(Array(String(i).utf16)); items.append(item.hasProperty(key) ? item.get(key) : .hole) }
                } else { MuScalar.bounded(items.count+1); items.append(item) }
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
    static func arg(_ args: [MuScalar], _ i: Int) -> MuScalar {
        if MuJS.hasException { return .undefined }; return i < args.count ? args[i] : .undefined }
    var visible: MuScalar { if case .hole = self { return .undefined }; return self }
    var typeName: String {
        switch self {
        case .number: return "number"
        case .boolean: return "boolean"
        case .text: return "string"
        case .reference(let s) where s.kind == "function" || s.kind == "class": return "function"
        case .reference(let s) where s.kind == "symbol": return "symbol"
        case .undefined,.hole: return "undefined"
        default: return "object"
        }
    }
    var primitive: MuScalar {
        if case .reference(let store)=self,store.regex != nil {return regexMethod("toString",[])}
        switch self {
        case .reference(let store):
            if store.errorName != nil { return propertyKey() }
            if store.kind == "symbol" { return self }
            if store.kind == "array" { return method("join",[]) }
            return objectTag()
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
        default: precondition(!isSymbol,"Cannot convert Symbol to string"); return primitive.units
        }
    }
    static func equalPrimitive(_ a: MuScalar, _ b: MuScalar) -> Bool {
        if MuJS.hasException { return false }
        if case .text(let x) = a, case .text(let y) = b { return x == y }
        return a.number == b.number
    }
    static func sameValueZero(_ a: MuScalar, _ b: MuScalar) -> Bool {
        if MuJS.hasException { return false }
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
        if MuJS.hasException { return false }
        return [9,10,11,12,13,32,160,0x1680,0x2028,0x2029,0x202F,0x205F,0x3000,0xFEFF].contains(Int(c)) || (c >= 0x2000 && c <= 0x200A)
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
        if MuJS.hasException { return .undefined }
        bounded(items.count); let store = MuStore("array","",element)
        store.values = items.map { if case .hole = $0 { return $0 }; return $0.checked(element) }
        return .reference(store)
    }
    public static func dictionary(_ pairs: [(MuScalar,MuScalar)], _ key: String = "string", _ value: String = "value") -> MuScalar {
        if MuJS.hasException { return .undefined }
        let result = MuScalar.reference(MuStore("dictionary",key,value))
        for (k,v) in pairs { _ = result.put(k,v) }; return result
    }
    public static func collection(_ kind: String, _ input: MuScalar = .undefined) -> MuScalar {
        if MuJS.hasException { return .undefined }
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
        if MuJS.hasException { return false }
        if case .iterator(let it) = self { return it.reaches(target,&seen) }
        guard case .reference(let store) = self else { return false }
        if store === target { return true }
        if !seen.insert(ObjectIdentifier(store)).inserted { return false }
        return store.privateValues.values.contains { $0.reaches(target,&seen) } || store.privateGetters.values.contains { $0.reaches(target,&seen) } || store.privateSetters.values.contains { $0.reaches(target,&seen) } || (store.prototype?.reaches(target,&seen) ?? false) || store.setters.contains { $0.value.reaches(target,&seen) } || store.getters.contains { $0.value.reaches(target,&seen) } || store.methods.contains { $0.value.reaches(target,&seen) } || store.values.contains { $0.reaches(target,&seen) } || store.entries.contains {
            guard $0.active else { return false }
            if $0.key.sameKey(Self.keyText("constructor")), case .reference(let owner) = $0.value, owner === store.constructorBacklink { return false }
            return $0.key.reaches(target,&seen) || $0.value.reaches(target,&seen)
        }
    }
    static func index(_ key: MuScalar) -> Int? {
        if key.isSymbol { return nil }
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
        if MuJS.hasException { return .undefined }
        if isNullish { return MuJS.bridge { try Self.invalidProperty("Property read on non-object") } }
        let key = key.propertyKey(); if MuJS.hasException { return .undefined }
        if case .reference(let store)=self,store.regex != nil {return regexGet(key)}
        if case .iterator = self {
            if key.sameKey(MuScalar.toStringTagSymbol) { let text = objectTag().units; return .text(Array(text.dropFirst(8).dropLast())) }
            if key.sameKey(MuScalar.iteratorSymbol) { return MuScalar.iteratorIdentity }
            if key.sameKey(.text(Array("next".utf16))) { return MuScalar.iteratorNext }
            return .undefined
        }
        if key.sameKey(MuScalar.iteratorSymbol) {
            if case .text = self { return MuScalar.builtinIterator }
            if case .reference(let store) = self, ["array","map","set"].contains(store.kind) {
                if store.kind == "array", hasNamedProperty(key) { return getWithReceiver(key,self) }
                return MuScalar.builtinIterator
            }
        }
        if key.sameKey(MuScalar.hasInstanceSymbol), case .reference(let store) = self, store.kind == "class" {
            if hasNamedProperty(key) { return getWithReceiver(key,self) }; return MuScalar.ordinaryHasInstance
        }
        if key.sameKey(MuScalar.toStringTagSymbol), case .reference(let store) = self, ["map","set","symbol"].contains(store.kind) { return .text(Array((store.kind == "map" ? "Map" : store.kind == "set" ? "Set" : "Symbol").utf16)) }
        if isSymbol { if key.isSymbol { return .undefined }; return key.units == Array("description".utf16) ? symbolDescription : .undefined }
        if key.isSymbol { if case .reference(let store) = self, ["object","dictionary","class","array"].contains(store.kind) { return getWithReceiver(key,self) }; return .undefined }
        let name = key.units
        if case .text(let units) = self {
            if name == Array("length".utf16) { return .number(Double(units.count)) }
            if let i = MuScalar.index(key), i < units.count { return .text([units[i]]) }; return .undefined
        }
        guard case .reference(let store) = self else { return MuJS.bridge { try Self.invalidProperty("Property read on non-object") } }
        if store.kind == "array" {
            if name == Array("length".utf16) { return .number(Double(store.values.count)) }
            if let i = MuScalar.index(key) { return arrayItem(store,i).visible }; return getWithReceiver(key,self)
        }
        if store.kind == "map" || store.kind == "set" {
            return name == Array("size".utf16) ? .number(Double(store.entries.filter(\.active).count)) : .undefined
        }
        return getWithReceiver(key,self)
    }
    @discardableResult public func put(_ key: MuScalar, _ value: MuScalar) -> MuScalar {
        if MuJS.hasException { return .undefined }
        let key = key.propertyKey(); if MuJS.hasException { return .undefined }
        guard case .reference(let store) = self else { return MuJS.bridge { try Self.invalidProperty("Property write on non-object") } }
        if (store.ordinaryProperties || store.kind == "array") && (!store.attributes.isEmpty || !store.extensible || store.prototype != nil || store.errorConstructor != nil || store.kind == "class") && !assignmentAllowed(key,self) {
            if inheritedFlags(key)?.accessor == true { return MuJS.bridge { try Self.invalidProperty("Getter has no setter") } }
            return MuJS.bridge { try Self.throwError("TypeError",Self.keyText("Cannot assign to read only property")) }
        }
        if store.regex != nil {
            precondition(!key.isSymbol && key.units == Array("lastIndex".utf16),"Swift RegExp property is read-only or unsupported")
            regexIndex=value;return value
        }
        if key.isSymbol { return putSymbol(key,value) }
        if store.kind == "array" {
            if key.units == Array("length".utf16) {
                return MuJS.bridge {
                    if !resizeArray(store,try Self.arrayLength(value)) { try Self.invalidProperty("Cannot shrink array") }
                    return value
                }
            }
            if let setter = accessor(key) ?? nil { _ = setter.call(self,[value]); return value }
            guard let i = MuScalar.index(key) else {
                store.checkEdge(value)
                if let at=store.entry(key){store.entries[at].value=value}else{MuScalar.bounded(store.entries.count+1);store.entries.append((key,value,true))}
                return value
            }
            if i >= Self.collectionLimit { return MuJS.bridge { try Self.throwError("RangeError",Self.keyText("Swift collection limit")) } }
            MuScalar.bounded(i+1); let checked = value.checked(store.valueType); store.checkEdge(checked)
            if i >= store.values.count { store.values.append(contentsOf:Array(repeating:.hole,count:i+1-store.values.count)) }
            store.values[i] = checked; return value
        }
        precondition(store.kind == "dictionary" || store.kind == "object" || store.kind == "class" || store.kind == "function","Use collection methods")
        if let descriptor = accessor(key) {
            guard let setter = descriptor else { return MuJS.bridge { try Self.invalidProperty("Getter has no setter") } }; _ = setter.call(self,[value]); return value
        }
        let units = key.units
        if store.keyType != "string" && store.keyType != "value" { _ = MuScalar.number(MuScalar.parseNumber(units)).checked(store.keyType) }
        let fieldType = store.fieldTypes[String(decoding:units,as:UTF16.self)] ?? store.valueType
        let checked = value.checked(fieldType); store.checkEdge(checked)
        let property = MuScalar.text(units)
        if store.methodsAreOwn, let i = store.methods.firstIndex(where: { $0.key.sameKey(.text(units)) }) { store.methods[i].value = checked; return value }
        if let i = store.entry(property) { store.entries[i].value = checked }
        else { MuScalar.bounded(store.entries.count+1); store.entries.append((property,checked,true)) }
        return value
    }
    public func hasOwn(_ key: MuScalar) -> Bool {
        if MuJS.hasException { return false }
        if isNullish { _ = MuJS.bridge { try Self.invalidProperty("Expected object") }; return false }
        let key = key.propertyKey(); if MuJS.hasException { return false }
        if case .reference(let store)=self,store.regex != nil {return !key.isSymbol && key.units == Array("lastIndex".utf16)}
        if key.isSymbol { guard case .reference(let store) = self, ["object","dictionary","class","array"].contains(store.kind) else { return false }; return store.entry(key) != nil || store.getters.contains { $0.key.sameKey(key) } || store.setters.contains { $0.key.sameKey(key) } || store.methodsAreOwn && store.methods.contains { $0.key.sameKey(key) } }
        if case .text(let units) = self { return key.units == Array("length".utf16) || (MuScalar.index(key).map { $0 < units.count } ?? false) }
        guard case .reference(let store) = self else { return false }
        if store.kind == "array" {
            if key.units == Array("length".utf16) { return true }
            guard let i = MuScalar.index(key) else {return store.entry(key) != nil}
            guard i < store.values.count else {return false}
            if case .hole = store.values[i] { return false }; return true
        }
        return (store.kind == "dictionary" || store.kind == "object" || store.kind == "class" || store.kind == "function") && (store.entry(.text(key.units)) != nil || store.setters.contains { $0.key.sameKey(key) } || store.getters.contains { $0.key.sameKey(key) } || (store.methodsAreOwn && store.methods.contains { $0.key.sameKey(key) }))
    }
    public func deleteProperty(_ key: MuScalar) -> MuScalar {
        if MuJS.hasException { return .undefined }
        let key = key.propertyKey(); if MuJS.hasException { return .undefined }
        guard case .reference(let store) = self else { return MuJS.bridge { try Self.invalidProperty("Expected object") } }
        if attributesFor(key)?.configurable == false { return .boolean(false) }
        store.attributes.removeAll { $0.key.sameKey(key) }
        if store.regex != nil {precondition(!key.isSymbol && key.units == Array("lastIndex".utf16),"Swift RegExp property deletion unsupported");fatalError("Swift RegExp lastIndex is not configurable")}
        if store.kind == "array" && !key.isSymbol {
            if key.units == Array("length".utf16) { return .boolean(false) }
            if let i = MuScalar.index(key) {if i < store.values.count {store.values[i] = .hole}}
            else if let i=store.entry(key){store.entries[i] = (.undefined,.undefined,false)}
        } else if store.kind == "dictionary" || store.kind == "object" || store.kind == "class" || store.kind == "array" || store.kind == "function", let i = store.entry(key) { store.entries[i] = (.undefined,.undefined,false) }
        if !key.isSymbol { store.hidden.remove(key.units) }
        store.propertyOrder.removeAll { $0.sameKey(key) }
        store.setters.removeAll { $0.key.sameKey(key) }; store.getters.removeAll { $0.key.sameKey(key) }; if store.methodsAreOwn { store.methods.removeAll { $0.key.sameKey(key) } }
        return .boolean(true)
    }
    public func makeIterator(_ mode: String = "default") -> MuIterator {
        if MuJS.hasException { return MuIterator(.text([]),"values") }
        if mode == "default", !isPrimitive {
            let hook = protocolMethod(MuScalar.iteratorSymbol)
            if MuJS.hasException { return MuIterator(.text([]),"values") }
            if !hook.isNullish {
                let result = hook.call(self,[]); if MuJS.hasException { return MuIterator(.text([]),"values") }
                precondition(!result.isPrimitive,"Iterator method must return object")
                if case .iterator(let iterator) = result { return iterator }
                return MuIterator(result,"custom")
            }
            if case .reference(let store) = self, ["object","dictionary","class","array"].contains(store.kind), hasNamedProperty(MuScalar.iteratorSymbol) { fatalError("Not iterable") }
        }
        if case .iterator(let iterator) = self { return iterator }
        if case .text = self { return MuIterator(self,"values") }
        guard case .reference(let store) = self, ["array","map","set"].contains(store.kind) else { fatalError("Not iterable") }
        return MuIterator(self,(mode == "default" || mode == "builtin") ? (store.kind == "map" ? "entries" : "values") : mode)
    }
    public func iterableValues() -> [MuScalar] {
        if MuJS.hasException { return [] }
        var values: [MuScalar] = []; let iterator = makeIterator()
        while let value = iterator.next() { MuScalar.bounded(values.count+1); values.append(value) }; return values
    }
    public func objectKeys(_ mode: String = "keys") -> MuScalar {
        if MuJS.hasException { return .undefined }
        var keys: [MuScalar] = []
        if case .text(let units) = self { keys = units.indices.map { .text(Array(String($0).utf16)) } }
        else if case .reference(let store) = self {
            if store.kind == "array" { keys = store.values.indices.filter { if case .hole = store.values[$0] { return false }; return true }.map { .text(Array(String($0).utf16)) } }
            if store.kind == "array" {
                keys += store.entries.filter{$0.active && !$0.key.isSymbol}.map(\.key)
                if !store.attributes.isEmpty { keys = keys.filter { store.flags($0)?.enumerable != false } }
            }
            if store.kind == "dictionary" || store.kind == "object" || store.kind == "class" || store.kind == "function" {
                let active = store.entries.filter { $0.active && !$0.key.isSymbol && (store.flags($0.key)?.enumerable ?? !store.hidden.contains($0.key.units)) }.map(\.key)
                keys = active.filter { MuScalar.index($0) != nil }.sorted { MuScalar.index($0)! < MuScalar.index($1)! } + active.filter { MuScalar.index($0) == nil }
            }
        } else if isNullish { return MuJS.bridge { try Self.invalidProperty("Expected object") } }
        return MuScalar.array(keys.map { mode == "values" ? get($0) : mode == "entries" ? MuScalar.array([$0,get($0)]) : $0 },mode == "keys" ? "string" : "value")
    }
}

// Function captures and mutable lexical cells use the same checked ownership
// graph as collections. Generated callbacks capture only their explicit env.
extension MuScalar {
    public static func cell(_ value: MuScalar? = nil) -> MuScalar {
        if MuJS.hasException { return .undefined }
        let store = MuStore("cell","","value"); store.values = value.map { [$0] } ?? []; return .reference(store)
    }
    public var cellValue: MuScalar {
        get { guard case .reference(let s) = self, s.kind == "cell" else { fatalError("Expected cell") }; precondition(!s.values.isEmpty,"Uninitialized lexical binding"); return s.values[0] }
        nonmutating set { guard case .reference(let s) = self, s.kind == "cell" else { fatalError("Expected cell") }; s.checkEdge(newValue); if s.values.isEmpty { s.values.append(newValue) } else { s.values[0] = newValue } }
    }
    public static func function(_ captures: [MuScalar], _ callback: @escaping ([MuScalar],MuScalar,[MuScalar])->MuScalar) -> MuScalar {
        if MuJS.hasException { return .undefined }
        let store = MuStore("function","","value"); store.values = captures; store.callback = callback; return .reference(store)
    }
    public func call(_ receiver: MuScalar = .undefined, _ args: [MuScalar] = []) -> MuScalar {
        if MuJS.hasException { return .undefined }
        guard case .reference(let store) = self, store.kind == "function", let callback = store.callback else { return MuJS.bridge { try Self.invalidProperty("Not callable") } }
        return callback(store.values,receiver,args)
    }
    public func isInstance(_ name: String) -> MuScalar {
        if MuJS.hasException { return .undefined }
        if case .reference(let store) = self { return .boolean(store.kind == "object" && store.classNames.contains(name)) }; return .boolean(false)
    }
    public static func instance(_ name: String, _ methods: [(MuScalar,MuScalar)], _ types: [String:String] = [:]) -> MuScalar {
        if MuJS.hasException { return .undefined }
        let store = MuStore("object","string","value"); store.className = name; store.classNames = [name]; store.methods = methods; store.fieldTypes = types; return .reference(store)
    }
}

extension MuScalar {
    public func getWithReceiver(_ key: MuScalar, _ receiver: MuScalar) -> MuScalar {
        if MuJS.hasException { return .undefined }
        let key = key.propertyKey(); if MuJS.hasException { return .undefined }
        guard case .reference(let store) = self else { return MuJS.bridge { try Self.invalidProperty("Property read on non-object") } }
        if let i = store.entry(key) {
            if store.flags(key)?.accessor == true {
                return store.getters.first { $0.key.sameKey(key) }?.value.call(receiver,[]) ?? .undefined
            }
            return store.entries[i].value
        }
        if let method = store.methods.first(where: { $0.key.sameKey(key) }) { return method.value }
        if let getter = store.getters.first(where: { $0.key.sameKey(key) }) { return getter.value.call(receiver,[]) }
        if store.setters.contains(where: { $0.key.sameKey(key) }) { return .undefined }
        if let parent = store.prototype, !parent.isNullish { return parent.getWithReceiver(key,receiver) }
        return .undefined
    }
    func hasNamedProperty(_ key: MuScalar) -> Bool {
        if MuJS.hasException { return false }
        let key = key.propertyKey(); if MuJS.hasException { return false }
        guard case .reference(let store) = self else { return false }
        return store.entry(key) != nil || store.methods.contains { $0.key.sameKey(key) } || store.setters.contains { $0.key.sameKey(key) } || store.getters.contains { $0.key.sameKey(key) } || (store.prototype?.hasNamedProperty(key) ?? false)
    }
    // Outer nil means data/absent; inner nil means a getter-only descriptor.
    func accessor(_ key: MuScalar) -> MuScalar?? {
        if MuJS.hasException { return nil }
        let key = key.propertyKey(); if MuJS.hasException { return nil }
        guard case .reference(let store) = self else { return nil }
        if store.flags(key)?.accessor == true { return .some(store.setters.first { $0.key.sameKey(key) }?.value) }
        if store.entry(key) != nil || store.methods.contains(where: { $0.key.sameKey(key) }) { return nil }
        if let setter = store.setters.first(where: { $0.key.sameKey(key) }) { return .some(setter.value) }
        if store.getters.contains(where: { $0.key.sameKey(key) }) { return .some(nil) }
        return store.prototype?.accessor(key) ?? nil
    }
    @discardableResult public func putWithReceiver(_ key: MuScalar, _ value: MuScalar, _ receiver: MuScalar) -> MuScalar {
        if MuJS.hasException { return .undefined }
        let key = key.propertyKey(); if MuJS.hasException { return .undefined }
        if !assignmentAllowed(key,receiver) { return MuJS.bridge { try Self.invalidProperty("Cannot write super property") } }
        if let descriptor = accessor(key) {
            guard let setter = descriptor else { fatalError("Getter has no setter") }; _ = setter.call(receiver,[value]); return value
        }
        guard case .reference(let store) = receiver else { return MuJS.bridge { try Self.invalidProperty("Property write on non-object") } }
        if store.entry(key) == nil && (store.getters.contains { $0.key.sameKey(key) } || store.setters.contains { $0.key.sameKey(key) }) { fatalError("Receiver accessor blocks super data write") }
        if store.entry(key) != nil || (store.methodsAreOwn && store.methods.contains { $0.key.sameKey(key) }) { return receiver.put(key,value) }
        return receiver.defineField(key,value)
    }
    @discardableResult public func defineField(_ key: MuScalar, _ value: MuScalar) -> MuScalar {
        if MuJS.hasException { return .undefined }
        let key = key.propertyKey(); if MuJS.hasException { return .undefined }
        guard case .reference(let store) = self, store.kind == "object" || store.kind == "class" else { fatalError("Expected class storage") }
        let checked: MuScalar
        if case .undefined = value { checked = value } else { checked = value.checked(key.isSymbol ? "value" : (store.fieldTypes[String(decoding:key.units,as:UTF16.self)] ?? "value")) }; store.checkEdge(checked); if !store.propertyOrder.contains(where: { $0.sameKey(key) }) { store.propertyOrder.append(key) }
        store.methods.removeAll { $0.key.sameKey(key) }; store.getters.removeAll { $0.key.sameKey(key) }; store.setters.removeAll { $0.key.sameKey(key) }
        if let i = store.entry(key) { store.entries[i].value = checked }
        else { MuScalar.bounded(store.entries.count+1); store.entries.append((key,checked,true)) }; return value
    }
    public static func classStorage(_ name: String, _ parent: MuScalar?, _ methods: [(MuScalar,MuScalar)], _ getters: [(MuScalar,MuScalar)], _ types: [String:String], constructor: Bool = false, setters: [(MuScalar,MuScalar)] = []) -> MuScalar {
        if MuJS.hasException { return .undefined }
        let store = MuStore(constructor ? "class" : "object","string","value")
        store.className = name; store.prototype = parent; store.methods = methods; store.getters = getters; store.setters = setters; store.fieldTypes = (parent?.inheritedFieldTypes() ?? [:]).merging(types) { _, value in value }; store.methodsAreOwn = true
        return .reference(store)
    }
    func inheritedFieldTypes() -> [String:String] { if case .reference(let store) = self { return store.fieldTypes }; return [:] }
    public static func derivedInstance(_ names: [String], _ prototype: MuScalar, _ types: [String:String]) -> MuScalar {
        if MuJS.hasException { return .undefined }
        let value = instance(names[0],[],prototype.inheritedFieldTypes().merging(types) { _, value in value })
        if case .reference(let store) = value { store.classNames = names; store.prototype = prototype }; return value
    }
}


extension MuScalar {
    @discardableResult public func defineClassMember(_ key: MuScalar, _ value: MuScalar, _ kind: String) -> MuScalar {
        if MuJS.hasException { return .undefined }
        let key = key.propertyKey(); if MuJS.hasException { return .undefined }
        guard case .reference(let store) = self else { fatalError("Expected class storage") }; store.checkEdge(value); if !store.propertyOrder.contains(where: { $0.sameKey(key) }) { store.propertyOrder.append(key) }
        if let i = store.entry(key) { store.entries[i] = (.undefined,.undefined,false) }
        store.methods.removeAll { $0.key.sameKey(key) }
        if kind == "method" { store.getters.removeAll { $0.key.sameKey(key) }; store.setters.removeAll { $0.key.sameKey(key) }; store.methods.append((key,value)) }
        else if kind == "get" { store.getters.removeAll { $0.key.sameKey(key) }; store.getters.append((key,value)) }
        else { store.setters.removeAll { $0.key.sameKey(key) }; store.setters.append((key,value)) }; return value
    }
    public func privateHas(_ key: MuScalar) -> MuScalar {
        if MuJS.hasException { return .undefined }
        guard case .reference(let store) = self else { fatalError("Private brand test requires object") }
        return .boolean(store.privateKinds[String(decoding:key.units,as:UTF16.self)] != nil)
    }
    public func privateGet(_ key: MuScalar) -> MuScalar {
        if MuJS.hasException { return .undefined }
        guard case .reference(let store) = self else { fatalError("Private brand mismatch") }
        let name = String(decoding:key.units,as:UTF16.self)
        guard let kind = store.privateKinds[name] else { fatalError("Private brand mismatch") }
        if kind == "accessor" { guard let getter = store.privateGetters[name] else { fatalError("Private setter has no getter") }; return getter.call(self,[]) }
        return store.privateValues[name]!
    }
    @discardableResult public func privatePut(_ key: MuScalar, _ value: MuScalar) -> MuScalar {
        if MuJS.hasException { return .undefined }
        guard case .reference(let store) = self else { fatalError("Private brand mismatch") }
        let name = String(decoding:key.units,as:UTF16.self)
        guard let kind = store.privateKinds[name] else { fatalError("Private brand mismatch") }
        if kind == "accessor" { guard let setter = store.privateSetters[name] else { fatalError("Private getter has no setter") }; _ = setter.call(self,[value]); return value }
        precondition(kind == "field","Private method is not writable"); store.checkEdge(value); store.privateValues[name] = value; return value
    }
    @discardableResult public func privateDefine(_ key: MuScalar, _ value: MuScalar) -> MuScalar {
        if MuJS.hasException { return .undefined }
        guard case .reference(let store) = self else { fatalError("Private brand mismatch") }
        let name = String(decoding:key.units,as:UTF16.self); precondition(store.privateKinds[name] == nil,"Private element already initialized")
        store.checkEdge(value); store.privateKinds[name] = "field"; store.privateValues[name] = value; return value
    }
    @discardableResult public func privateMember(_ key: MuScalar, _ value: MuScalar, _ kind: String) -> MuScalar {
        if MuJS.hasException { return .undefined }
        guard case .reference(let store) = self else { fatalError("Private brand mismatch") }
        let name = String(decoding:key.units,as:UTF16.self); store.checkEdge(value)
        if kind == "method" { precondition(store.privateKinds[name] == nil,"Private element already initialized"); store.privateKinds[name] = "method"; store.privateValues[name] = value }
        else { precondition(store.privateKinds[name] == nil || store.privateKinds[name] == "accessor","Private element already initialized"); store.privateKinds[name] = "accessor"; if kind == "get" { store.privateGetters[name] = value } else { store.privateSetters[name] = value } }; return value
    }
}


extension MuScalar {
    var isSymbol: Bool { if case .reference(let store) = self { return store.kind == "symbol" }; return false }
    var isPrimitive: Bool { if isSymbol { return true }; switch self { case .reference, .iterator: return false; default: return true } }
    var symbolDescription: MuScalar { guard case .reference(let store) = self, store.kind == "symbol" else { fatalError("Expected Symbol") }; return store.values.first ?? .undefined }
    func sameKey(_ other: MuScalar) -> Bool {
        if MuJS.hasException { return false }; return MuScalar.equal(self,other,strict:true) }
    nonisolated(unsafe) private static var symbolRegistry: [[UInt16]:MuScalar] = [:]
    nonisolated(unsafe) public static let toPrimitiveSymbol = MuScalar.symbol(.text(Array("Symbol.toPrimitive".utf16)))
    public static func symbol(_ description: MuScalar = .undefined) -> MuScalar {
        if MuJS.hasException { return .undefined }
        let store = MuStore("symbol","","value")
        if case .undefined = description {} else { store.values = [.text(description.propertyKey().units)] }; return .reference(store)
    }
    public static func registeredSymbol(_ value: MuScalar) -> MuScalar {
        if MuJS.hasException { return .undefined }
        let key = value.propertyKey().units
        if let result = symbolRegistry[key] { return result }; let result = symbol(.text(key)); symbolRegistry[key] = result; return result
    }
    public static func symbolKey(_ value: MuScalar) -> MuScalar {
        if MuJS.hasException { return .undefined }
        precondition(value.isSymbol,"Symbol.keyFor requires Symbol")
        for (key,symbol) in symbolRegistry where sameValueZero(value,symbol) { return .text(key) }; return .undefined
    }
    public func propertyKey() -> MuScalar {
        if MuJS.hasException { return .undefined }
        if isSymbol { return self }
        if isPrimitive { return .text(units) }
        if case .reference(let store) = self, store.kind == "map" || store.kind == "set" { return .text(primitive.units) }
        let exotic = getWithReceiver(MuScalar.toPrimitiveSymbol,self); if MuJS.hasException { return .undefined }
        if !exotic.isNullish {
            let result = exotic.call(self,[.text(Array("string".utf16))]); if MuJS.hasException { return .undefined }
            precondition(result.isPrimitive,"Symbol.toPrimitive must return primitive")
            return result.isSymbol ? result : .text(result.units)
        }
        for name in ["toString","valueOf"] {
            let key = MuScalar.text(Array(name.utf16))
            if hasNamedProperty(key) {
                let method = getWithReceiver(key,self); if MuJS.hasException { return .undefined }
                if case .reference(let store) = method, store.kind == "function" { let result = method.call(self,[]); if MuJS.hasException { return .undefined }; if result.isPrimitive { return result.isSymbol ? result : .text(result.units) } }
            } else if name == "toString" { if case .reference(let store) = self { precondition(store.kind != "function" && store.kind != "class","Function source keys unsupported") }; return .text(primitive.units) }
        }
        return MuJS.bridge { try Self.throwError("TypeError",Self.keyText("Cannot convert object to primitive value")) }
    }
    public var isNullish: Bool { switch self { case .null,.undefined: return true; default: return false } }
    @discardableResult func putSymbol(_ key: MuScalar, _ value: MuScalar) -> MuScalar {
        if MuJS.hasException { return .undefined }
        guard case .reference(let store) = self, ["object","dictionary","class","array"].contains(store.kind) else { fatalError("Unsupported Symbol property receiver") }
        if let descriptor = accessor(key) { guard let setter = descriptor else { fatalError("Getter has no setter") }; _ = setter.call(self,[value]); return value }
        let checked = value.checked(store.kind == "dictionary" ? store.valueType : "value"); store.checkEdge(checked); if !store.propertyOrder.contains(where: { $0.sameKey(key) }) { store.propertyOrder.append(key) }
        if store.methodsAreOwn, let i = store.methods.firstIndex(where: { $0.key.sameKey(key) }) { store.methods[i].value = checked }
        else if let i = store.entry(key) { store.entries[i].value = checked }
        else { MuScalar.bounded(store.entries.count+1); store.entries.append((key,checked,true)) }; return value
    }
    public func ownSymbols() -> MuScalar {
        if MuJS.hasException { return .undefined }
        precondition(!isNullish,"Expected object")
        guard case .reference(let store) = self else { return .array([]) }
        let keys = store.propertyOrder.filter { $0.isSymbol }
        return .array(keys)
    }
}


extension MuScalar {
    nonisolated(unsafe) public static let iteratorSymbol = symbol(.text(Array("Symbol.iterator".utf16)))
    nonisolated(unsafe) public static let hasInstanceSymbol = symbol(.text(Array("Symbol.hasInstance".utf16)))
    nonisolated(unsafe) public static let toStringTagSymbol = symbol(.text(Array("Symbol.toStringTag".utf16)))
    nonisolated(unsafe) public static let isConcatSpreadableSymbol = symbol(.text(Array("Symbol.isConcatSpreadable".utf16)))
    nonisolated(unsafe) public static let matchSymbol = symbol(.text(Array("Symbol.match".utf16)))
    nonisolated(unsafe) public static let matchAllSymbol = symbol(.text(Array("Symbol.matchAll".utf16)))
    nonisolated(unsafe) public static let replaceSymbol = symbol(.text(Array("Symbol.replace".utf16)))
    nonisolated(unsafe) public static let searchSymbol = symbol(.text(Array("Symbol.search".utf16)))
    nonisolated(unsafe) public static let splitSymbol = symbol(.text(Array("Symbol.split".utf16)))
    nonisolated(unsafe) static let ordinaryHasInstance = function([]) { _, receiver, args in
        guard case .reference(let store) = receiver, store.kind == "class" else { fatalError("Expected prepared constructor") }
        return .boolean(receiver.get(keyText("prototype")).isPrototypeOfValue(arg(args,0)))
    }
    nonisolated(unsafe) static let builtinIterator = function([]) { _, receiver, _ in .iterator(receiver.makeIterator("builtin")) }
    nonisolated(unsafe) static let iteratorIdentity = function([]) { _, receiver, _ in receiver }
    nonisolated(unsafe) static let iteratorNext = function([]) { _, receiver, _ in
        guard case .iterator(let iterator) = receiver else { fatalError("Expected iterator") }
        let value = iterator.next()
        return .dictionary([(.text(Array("value".utf16)),value ?? .undefined),(.text(Array("done".utf16)),.boolean(value == nil))])
    }
    func protocolMethod(_ key: MuScalar) -> MuScalar {
        if MuJS.hasException { return .undefined }
        if case .reference(let store)=self,store.regex != nil {return regexGet(key)}
        if case .reference(let store) = self, ["object","dictionary","class","array"].contains(store.kind) { return getWithReceiver(key,self) }
        return .undefined
    }
    public func hasProperty(_ key: MuScalar) -> Bool {
        if MuJS.hasException { return false }
        if hasOwn(key) { return true }
        return hasNamedProperty(key)
    }
    public static func instanceOf(_ value: MuScalar, _ constructor: MuScalar) -> MuScalar {
        if MuJS.hasException { return .undefined }
        if constructor.isPrimitive { return MuJS.bridge { try Self.invalidProperty("instanceof requires object") } }
        if case .reference(let store) = constructor, store.errorConstructor != nil {
            return .boolean(constructor.get(keyText("prototype")).isPrototypeOfValue(value))
        }
        let hook = constructor.protocolMethod(hasInstanceSymbol)
        if MuJS.hasException { return .undefined }
        if !hook.isNullish { return .boolean(hook.call(constructor,[value]).truth) }
        guard case .reference(let store) = constructor, store.kind == "class" else { return MuJS.bridge { try Self.invalidProperty("instanceof requires constructor or hook") } }
        return .boolean(constructor.get(keyText("prototype")).isPrototypeOfValue(value))
    }
    public func objectTag() -> MuScalar {
        if MuJS.hasException { return .undefined }
        var name: String
        switch self {
        case .null: name = "Null"
        case .undefined,.hole: name = "Undefined"
        case .number: name = "Number"
        case .boolean: name = "Boolean"
        case .text: name = "String"
        case .iterator(let iterator):
            if case .reference(let store) = iterator.owner { name = store.kind == "array" ? "Array Iterator" : store.kind == "map" ? "Map Iterator" : store.kind == "set" ? "Set Iterator" : "Object" } else { name = "String Iterator" }
        case .reference(let store): name = store.errorName != nil ? "Error" : ["array":"Array","map":"Map","set":"Set","function":"Function","class":"Function","symbol":"Symbol","regexp":"RegExp"][store.kind] ?? "Object"
        }
        if !isPrimitive {
            let tag = protocolMethod(MuScalar.toStringTagSymbol)
            if case .text(let units) = tag { return .text(Array("[object ".utf16)+units+Array("]".utf16)) }
        }
        return .text(Array(("[object "+name+"]").utf16))
    }
}


extension MuScalar {
    public func arrayFromValues() -> [MuScalar] {
        if MuJS.hasException { return [] }
        precondition(!isNullish,"Array.from requires value")
        if case .reference(let store) = self, ["object","dictionary","class","array"].contains(store.kind) {
            let hook = protocolMethod(MuScalar.iteratorSymbol)
            if !hook.isNullish {
                let result = hook.call(self,[]); if MuJS.hasException { return [] }; precondition(!result.isPrimitive,"Iterator method must return object")
                let iterator: MuIterator; if case .iterator(let value) = result { iterator = value } else { iterator = MuIterator(result,"custom") }
                var values: [MuScalar] = []
                while let value = iterator.next() { MuScalar.bounded(values.count+1); values.append(value) }; return values
            }
            let n = get(.text(Array("length".utf16))).number
            let length = n.isNaN || n <= 0 ? 0 : min(n.rounded(.towardZero),9007199254740991)
            precondition(length.isFinite && length <= Double(MuScalar.collectionLimit),"Swift collection limit")
            return (0..<Int(length)).map { get(.text(Array(String($0).utf16))) }
        }
        if isPrimitive { if case .text = self {} else { return [] } }
        return iterableValues()
    }
}

// A bounded UTF16 backtracking engine. No Foundation/ICU pattern translation.
fileprivate indirect enum MuRegexNode {
    case empty, unit(UInt16), any, start, end, boundary(Bool)
    case charset([(UInt16,UInt16)], [UInt16], Bool)
    case sequence([MuRegexNode]), choice([MuRegexNode]), capture(Int,MuRegexNode), repeatNode(MuRegexNode,Int,Int,Bool)
    var captures: [Int] {
        switch self {
        case .capture(let i,let n): return [i]+n.captures
        case .sequence(let ns),.choice(let ns): return ns.flatMap { $0.captures }
        case .repeatNode(let n,_,_,_): return n.captures
        default: return []
        }
    }
}
fileprivate struct MuRegexState { var position: Int; var captures: [Range<Int>?] }
fileprivate final class MuRegexParser {
    let source: [UInt16]; var offset=0; var count=0; var depth=0
    init(_ source:[UInt16]) { precondition(source.count<=256,"Swift RegExp pattern limit"); self.source=source }
    var peek: UInt16? { offset<source.count ? source[offset] : nil }
    func take()->UInt16 { precondition(offset<source.count,"Invalid Swift RegExp pattern"); defer { offset+=1 }; return source[offset] }
    func parse()->MuRegexNode { let n=alternatives(); precondition(offset==source.count,"Invalid Swift RegExp pattern"); return n }
    func alternatives()->MuRegexNode {
        depth+=1; precondition(depth<=32,"Swift RegExp nesting limit"); defer {depth-=1}
        var choices=[sequence()]
        while peek==124 {offset+=1;choices.append(sequence())}
        return .choice(choices)
    }
    func sequence()->MuRegexNode {
        var nodes:[MuRegexNode]=[]
        while let c=peek,c != 41 && c != 124 {
            var node=atom();var min=0;var max=0;var quantified=true
            switch peek {
            case 42: offset+=1;max=Int.max
            case 43: offset+=1;min=1;max=Int.max
            case 63: offset+=1;max=1
            case 123:
                offset+=1;min=decimal();max=min
                if peek==44 {offset+=1;max=peek==125 ? Int.max : decimal()}
                precondition(take()==125 && max>=min,"Invalid Swift RegExp quantifier")
            default: quantified=false
            }
            if quantified {
                switch node {case .start,.end,.boundary: fatalError("Invalid Swift RegExp quantifier");default:break}
                let lazy=peek==63;if lazy {offset+=1};node = .repeatNode(node,min,max,lazy)
            }
            nodes.append(node)
        }
        return .sequence(nodes)
    }
    func decimal()->Int {
        var n=0;let start=offset
        while let c=peek,c>=48 && c<=57 {offset+=1;n=n*10+Int(c-48);precondition(n<=256,"Swift RegExp repetition limit")}
        precondition(offset>start,"Invalid Swift RegExp quantifier");return n
    }
    func atom()->MuRegexNode {
        switch take() {
        case 46:return .any
        case 94:return .start
        case 36:return .end
        case 40:
            var id:Int?=nil
            if peek==63 {offset+=1;precondition(take()==58,"Unsupported Swift RegExp group")}
            else {count+=1;precondition(count<=32,"Swift RegExp capture limit");id=count}
            let n=alternatives();precondition(take()==41,"Invalid Swift RegExp group");return id.map { .capture($0,n) } ?? n
        case 91:
            let inverse=peek==94;if inverse {offset+=1};var ranges:[(UInt16,UInt16)]=[];var kinds:[UInt16]=[]
            while let c=peek,c != 93 {
                let first=classAtom()
                if peek==45 && offset+1<source.count && source[offset+1] != 93 {
                    offset+=1;let last=classAtom()
                    guard case .unit(let a)=first,case .unit(let b)=last,a<=b else {fatalError("Unsupported Swift RegExp class range")};ranges.append((a,b))
                } else {switch first {case .unit(let u):ranges.append((u,u));case .charset(_,let k,_):kinds+=k;default:fatalError("Invalid Swift RegExp class")}}
            }
            precondition(take()==93,"Invalid Swift RegExp class");return .charset(ranges,kinds,inverse)
        case 92:return escape(false)
        case 42,43,63,123,125,93:fatalError("Unsupported Swift RegExp syntax")
        default:return .unit(source[offset-1])
        }
    }
    func classAtom()->MuRegexNode { let c=take();return c==92 ? escape(true) : .unit(c) }
    func escape(_ inClass:Bool)->MuRegexNode {
        let c=take()
        if [100,68,115,83,119,87].contains(c) {return .charset([], [c], false)}
        if c==98 {return inClass ? .unit(8) : .boundary(true)}
        if c==66 && !inClass {return .boundary(false)}
        if let value=([UInt16:UInt16](dictionaryLiteral:(110,10),(114,13),(116,9),(102,12),(118,11)))[c] {return .unit(value)}
        if c==48 {precondition(peek==nil || !(48...57).contains(peek!),"Unsupported Swift RegExp octal escape");return .unit(0)}
        if c==120 || c==117 {
            var n:UInt16=0
            for _ in 0..<(c==120 ? 2:4) {let x=take();let d=x>=48 && x<=57 ? x-48 : x>=65 && x<=70 ? x-55 : x>=97 && x<=102 ? x-87 : 99;precondition(d<16,"Invalid Swift RegExp hex escape");n=n*16+d};return .unit(n)
        }
        precondition(!((48...57).contains(c) || (65...90).contains(c) || (97...122).contains(c)),"Unsupported Swift RegExp escape")
        return .unit(c)
    }
}
fileprivate final class MuRegex {
    let pattern:[UInt16];let flags:[UInt16];let root:MuRegexNode;let captureCount:Int
    var global:Bool {flags.contains(103)};var sticky:Bool {flags.contains(121)}
    init(_ pattern:[UInt16],_ flags:[UInt16]) {
        precondition(Set(flags).count==flags.count && flags.allSatisfy{[103,105,109,115,121].contains($0)},"Unsupported Swift RegExp flags")
        precondition(!flags.contains(105) || pattern.allSatisfy{$0<128},"Swift RegExp ignoreCase requires ASCII")
        self.pattern=pattern;self.flags=[103,105,109,115,121].filter{flags.contains($0)}
        let parser=MuRegexParser(pattern);root=parser.parse();captureCount=parser.count
    }
    func search(_ input:[UInt16],_ start:Int,_ sticky:Bool)->MuRegexState? {
        precondition(!flags.contains(105) || input.allSatisfy{$0<128},"Swift RegExp ignoreCase requires ASCII")
        guard start<=input.count else {return nil};var steps=0
        func tick(_ depth:Int) {steps+=1;precondition(steps<=100000 && depth<=256,"Swift RegExp work limit")}
        func folded(_ c:UInt16)->UInt16 {flags.contains(105) && c>=97 && c<=122 ? c-32:c}
        func line(_ c:UInt16)->Bool {[10,13,0x2028,0x2029].contains(c)}
        func word(_ c:UInt16)->Bool {(c>=65 && c<=90)||(c>=97 && c<=122)||(c>=48 && c<=57)||c==95}
        func kind(_ k:UInt16,_ c:UInt16)->Bool {switch k {case 100:return c>=48 && c<=57;case 68:return !(c>=48 && c<=57);case 115:return MuScalar.whitespace(c);case 83:return !MuScalar.whitespace(c);case 119:return word(c);default:return !word(c)}}
        func run(_ node:MuRegexNode,_ state:MuRegexState,_ depth:Int)->[MuRegexState] {
            tick(depth);let p=state.position
            func consume(_ yes:Bool)->[MuRegexState] {if !yes{return []};var n=state;n.position+=1;return [n]}
            switch node {
            case .empty:return [state]
            case .unit(let c):return consume(p<input.count && folded(input[p])==folded(c))
            case .any:return consume(p<input.count && (flags.contains(115) || !line(input[p])))
            case .start:return p==0 || flags.contains(109) && line(input[p-1]) ? [state]:[]
            case .end:return p==input.count || flags.contains(109) && line(input[p]) ? [state]:[]
            case .boundary(let positive):let boundary=(p>0 && word(input[p-1])) != (p<input.count && word(input[p]));return boundary==positive ? [state]:[]
            case .charset(let ranges,let kinds,let inverse):
                guard p<input.count else{return []};let c=input[p]
                let yes=ranges.contains{a,b in (c>=a && c<=b) || flags.contains(105) && ((folded(c)>=a && folded(c)<=b) || (c>=65 && c<=90 && c+32>=a && c+32<=b))} || kinds.contains{kind($0,c)}
                return consume(yes != inverse)
            case .sequence(let ns):
                var states=[state]
                for n in ns {var next:[MuRegexState]=[];for s in states {next+=run(n,s,depth+1);precondition(next.count<=100000,"Swift RegExp work limit")};states=next;if states.isEmpty {break}}
                return states
            case .choice(let ns):var states:[MuRegexState]=[];for n in ns {states+=run(n,state,depth+1);precondition(states.count<=100000,"Swift RegExp work limit")};return states
            case .capture(let id,let n):return run(n,state,depth+1).map{var s=$0;s.captures[id]=p..<s.position;return s}
            case .repeatNode(let n,let min,let max,let lazy):
                let ids=n.captures
                func repeatAt(_ s:MuRegexState,_ count:Int,_ d:Int)->[MuRegexState] {
                    tick(d);var output:[MuRegexState]=[]
                    if lazy && count>=min {output.append(s)}
                    if count<max {
                        var fresh=s;for i in ids {fresh.captures[i]=nil}
                        for next in run(n,fresh,d+1) {
                            if next.position==s.position && count>=min {continue}
                            output+=repeatAt(next,count+1,d+1);precondition(output.count<=100000,"Swift RegExp work limit")
                        }
                    }
                    if !lazy && count>=min {output.append(s)};return output
                }
                return repeatAt(state,0,depth+1)
            }
        }
        for p in start...input.count {
            tick(0);let state=MuRegexState(position:p,captures:Array(repeating:nil,count:captureCount+1))
            if var result=run(root,state,0).first {result.captures[0]=p..<result.position;return result}
            if sticky {break}
        };return nil
    }
}

extension MuScalar {
    fileprivate static func regexText(_ value:MuScalar)->[UInt16] { value.propertyKey().units }
    public static func regexp(_ pattern:MuScalar = .undefined,_ flags:MuScalar = .undefined,_ construct:Bool = true)->MuScalar {
        var source:[UInt16];var options:[UInt16]
        if case .reference(let store)=pattern,let regex=store.regex {
            if !construct,case .undefined=flags {return pattern}
            source=regex.pattern; if case .undefined=flags {options=regex.flags}else{options=regexText(flags)}
        } else if !pattern.isPrimitive && pattern.protocolMethod(MuScalar.matchSymbol).truth {
            let value=pattern.get(.text(Array("source".utf16)))
            if case .undefined=value {source=[]}else{source=regexText(value)}
            let selected:MuScalar;if case .undefined=flags {selected=pattern.get(.text(Array("flags".utf16)))}else{selected=flags}
            if case .undefined=selected {options=[]}else{options=regexText(selected)}
        } else {
            if case .undefined=pattern {source=[]}else{source=regexText(pattern)}
            if case .undefined=flags {options=[]}else{options=regexText(flags)}
        }
        let store=MuStore("regexp","string","value");store.regex=MuRegex(source,options);store.values=[.number(0)];return .reference(store)
    }
    fileprivate var regex:MuRegex {guard case .reference(let store)=self,let regex=store.regex else{fatalError("Expected Swift RegExp")};return regex}
    fileprivate var regexIndex:MuScalar {
        get {guard case .reference(let store)=self,store.regex != nil else{fatalError("Expected Swift RegExp")};return store.values[0]}
        nonmutating set {guard case .reference(let store)=self,store.regex != nil else{fatalError("Expected Swift RegExp")};store.checkEdge(newValue);store.values[0]=newValue}
    }
    fileprivate func regexSource()->[UInt16] {
        if regex.pattern.isEmpty{return Array("(?:)".utf16)}
        var out:[UInt16]=[];var escaped=false
        for c in regex.pattern {
            if escaped && [10,13,0x2028,0x2029].contains(c) {out.removeLast()}
            if c==47 && !escaped {out.append(92)}
            if c==10 {out+=Array("\\n".utf16)}else if c==13 {out+=Array("\\r".utf16)}else if c==0x2028 {out+=Array("\\u2028".utf16)}else if c==0x2029 {out+=Array("\\u2029".utf16)}else{out.append(c)}
            escaped=c==92 && !escaped
        };return out
    }
    fileprivate func regexGet(_ key:MuScalar)->MuScalar {
        for (symbol,method) in [(MuScalar.matchSymbol,"match"),(MuScalar.matchAllSymbol,"matchAll"),(MuScalar.searchSymbol,"search"),(MuScalar.replaceSymbol,"replace"),(MuScalar.splitSymbol,"split")] {
            if key.sameKey(symbol){return MuScalar.regexHooks[method]!}
        }
        if key.isSymbol{return .undefined}
        switch String(decoding:key.units,as:UTF16.self) {
        case "lastIndex":return regexIndex
        case "source":return .text(regexSource())
        case "flags":return .text(regex.flags)
        case "global":return .boolean(regex.global)
        case "sticky":return .boolean(regex.sticky)
        case "ignoreCase":return .boolean(regex.flags.contains(105))
        case "multiline":return .boolean(regex.flags.contains(109))
        case "dotAll":return .boolean(regex.flags.contains(115))
        case "unicode","unicodeSets","hasIndices":return .boolean(false)
        case "exec","test","toString":return MuScalar.regexHooks[String(decoding:key.units,as:UTF16.self)]!
        default:return .undefined
        }
    }
    nonisolated(unsafe) fileprivate static let regexHooks:[String:MuScalar]=Dictionary(uniqueKeysWithValues:["match","matchAll","search","replace","split","exec","test","toString"].map { name in
        (name,MuScalar.function([]){_,receiver,args in receiver.regexMethod(name,args)})
    })
    fileprivate func regexExec(_ input:[UInt16])->MuScalar {
        let r=regex;let stateful=r.global || r.sticky
        precondition(regexIndex.isPrimitive,"Swift RegExp lastIndex requires a primitive");let numeric=regexIndex.number
        let index=numeric.isNaN || numeric<=0 ? 0 : min(numeric.rounded(.towardZero),9007199254740991)
        if stateful && index>Double(input.count) {regexIndex = .number(0);return .null}
        guard let match=r.search(input,stateful ? Int(index):0,r.sticky) else {if stateful{regexIndex = .number(0)};return .null}
        if stateful {regexIndex = .number(Double(match.position))}
        let values=match.captures.map { range -> MuScalar in range.map{.text(Array(input[$0]))} ?? .undefined }
        let result=MuScalar.array(values)
        if case .reference(let store)=result {store.entries=[(.text(Array("index".utf16)),.number(Double(match.captures[0]!.lowerBound)),true),(.text(Array("input".utf16)),.text(input),true),(.text(Array("groups".utf16)),.undefined,true)]}
        return result
    }
    fileprivate func regexMethod(_ name:String,_ args:[MuScalar])->MuScalar {
        if name=="toString" {return .text([47]+regexSource()+[47]+regex.flags)}
        let input=MuScalar.regexText(MuScalar.arg(args,0));let r=regex
        if name=="exec" {return regexExec(input)}
        if name=="test" {return .boolean(!regexExec(input).isNullish)}
        if name=="search" {let saved=regexIndex;regexIndex = .number(0);let found=regexExec(input);regexIndex=saved;return found.isNullish ? .number(-1):found.get(.text(Array("index".utf16)))}
        if name=="matchAll" {
            precondition(regexIndex.isPrimitive,"Swift RegExp lastIndex requires a primitive");let copy=MuScalar.regexp(self);let n=regexIndex.number;copy.regexIndex = .number(n.isNaN || n<=0 ? 0 : min(n.rounded(.towardZero),9007199254740991))
            let done=MuScalar.cell(.boolean(false))
            let next=MuScalar.function([copy,.text(input),done]){env,_,_ in
                var value:MuScalar = .undefined
                if !env[2].cellValue.truth {
                    value=env[0].regexExec(env[1].units)
                    if value.isNullish {env[2].cellValue = .boolean(true);value = .undefined}
                    else if !env[0].regex.global {env[2].cellValue = .boolean(true)}
                    else if value.get(.number(0)).units.isEmpty {env[0].regexIndex = .number(env[0].regexIndex.number+1)}
                    if !value.isNullish {return .dictionary([(.text(Array("value".utf16)),value),(.text(Array("done".utf16)),.boolean(false))])}
                }
                return .dictionary([(.text(Array("value".utf16)),.undefined),(.text(Array("done".utf16)),.boolean(true))])
            }
            return .dictionary([(.text(Array("next".utf16)),next),(MuScalar.iteratorSymbol,MuScalar.function([]){_,receiver,_ in receiver}),(MuScalar.toStringTagSymbol,.text(Array("RegExp String Iterator".utf16)))])
        }
        if name=="split" {
            let limit=MuScalar.arg(args,1);let maxCount:Int
            if case .undefined=limit {maxCount=MuScalar.collectionLimit}else{maxCount=min(Int(MuScalar.uint32(limit.number)),MuScalar.collectionLimit)}
            if maxCount==0{return .array([])}
            let splitter=MuScalar.regexp(self,.text(r.flags.contains(121) ? r.flags:r.flags+[121]))
            if input.isEmpty{return .array(splitter.regexExec(input).isNullish ? [.text([])]:[])}
            var p=0;var q=0;var output:[MuScalar]=[]
            while q<input.count {
                splitter.regexIndex = .number(Double(q));let result=splitter.regexExec(input)
                if result.isNullish {q+=1;continue}
                let end=Int(splitter.regexIndex.number)
                if end==p {q+=1;continue}
                output.append(.text(Array(input[p..<q])));if output.count==maxCount{return .array(output)}
                if case .reference(let store)=result {for capture in store.values.dropFirst(){output.append(capture);if output.count==maxCount{return .array(output)}}}
                p=end;q=p
            }
            output.append(.text(Array(input[p...])));return .array(output)
        }
        if name=="match" && !r.global {return regexExec(input)}
        let replacement=MuScalar.arg(args,1)
        let callable:Bool;if case .reference(let store)=replacement,store.kind=="function" {callable=true}else{callable=false}
        // Coerce a non-callable replacement before executing any match.
        let template=name=="replace" && !callable ? MuScalar.regexText(replacement):[]
        if r.global {regexIndex = .number(0)}
        var matches:[MuScalar]=[]
        repeat {
            let match=regexExec(input);if match.isNullish{break};matches.append(match);MuScalar.bounded(matches.count)
            if !r.global{break}
            if match.get(.number(0)).units.isEmpty {regexIndex = .number(regexIndex.number+1)}
        }while true
        if name=="match" {return matches.isEmpty ? .null : .array(matches.map{$0.get(.number(0))})}
        precondition(name=="replace","Unsupported Swift RegExp method")
        var output:[UInt16]=[];var end=0
        for match in matches {
            guard case .reference(let store)=match else{fatalError()}
            let position=Int(match.get(.text(Array("index".utf16))).number);let matched=store.values[0].units
            let captures=Array(store.values.dropFirst())
            output+=input[end..<position]
            output+=callable ? MuScalar.regexText(replacement.call(.undefined,store.values+[.number(Double(position)),.text(input)])) : MuScalar.regexSubstitution(template,input,position,matched.count,captures)
            if MuJS.hasException { return .undefined }
            MuScalar.bounded(output.count);end=position+matched.count
        }
        output+=input[end...];MuScalar.bounded(output.count);return .text(output)
    }
    fileprivate static func regexSubstitution(_ template:[UInt16],_ input:[UInt16],_ position:Int,_ length:Int,_ captures:[MuScalar])->[UInt16] {
        var output:[UInt16]=[];var i=0
        while i<template.count {
            let c=template[i];i+=1
            if c != 36 || i==template.count {output.append(c);continue}
            let next=template[i]
            switch next {
            case 36:output.append(36);i+=1
            case 38:output+=input[position..<(position+length)];i+=1
            case 96:output+=input[..<position];i+=1
            case 39:output+=input[(position+length)...];i+=1
            case 48...57:
                var n=Int(next-48);var count=1
                if i+1<template.count && (48...57).contains(template[i+1]) {let two=n*10+Int(template[i+1]-48);if two>0 && two<=captures.count {n=two;count=2}}
                if n>0 && n<=captures.count {if !captures[n-1].isNullish {output+=captures[n-1].units};i+=count}else{output.append(36)}
            default:output.append(36)
            };bounded(output.count)
        };return output
    }
    fileprivate func literalReplace(_ search:MuScalar,_ replacement:MuScalar)->MuScalar {
        let input=units;let needle=MuScalar.regexText(search)
        let callable:Bool;if case .reference(let store)=replacement,store.kind=="function" {callable=true}else{callable=false}
        let template=callable ? []:MuScalar.regexText(replacement)
        guard needle.count<=input.count else{return self}
        guard let position=(0...(input.count-needle.count)).first(where:{Array(input[$0..<($0+needle.count)])==needle}) else{return self}
        let sub=callable ? MuScalar.regexText(replacement.call(.undefined,[.text(needle),.number(Double(position)),self])):MuScalar.regexSubstitution(template,input,position,needle.count,[])
        let output=Array(input[..<position])+sub+Array(input[(position+needle.count)...]);MuScalar.bounded(output.count);return .text(output)
    }
}
