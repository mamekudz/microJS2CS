import Foundation
import MuNativeABI

public struct MuNativeError: Error, CustomStringConvertible {
    public let description: String
    init(_ message: String) { description = message }
}

/// JSON is a copy with JavaScript number semantics. UTF16 preserves lone surrogates.
public enum MuArgument {
    case number(Double), json(String), utf16([UInt16]), reference(MuValue), undefined
    public static func text(_ value: String) -> MuArgument { .utf16(Array(value.utf16)) }
}

/// Synchronous and thread-affine. Do not send across actors, tasks or dispatch queues.
/// Close explicitly on the creating thread; no destructor calls the native runtime.
public final class MuCore {
    private let thread = Thread.current
    private var closed = false
    fileprivate var handles = Set<UInt32>()
    public init() throws {
        guard mu_native_abi() == 1 else { throw MuNativeError("Unsupported native ABI") }
    }
    fileprivate func check() throws {
        guard Thread.current === thread else { throw MuNativeError("MuCore is thread-affine") }
        guard !closed else { throw MuNativeError("MuCore is closed") }
    }
    fileprivate func encode(_ argument: MuArgument) throws -> [String: Any] {
        switch argument {
        case .number(let value): return ["kind": "number", "bits": String(value.bitPattern)]
        case .json(let value): return ["kind": "jsonText", "value": value]
        case .utf16(let value): return ["kind": "utf16", "value": value.map(Int.init)]
        case .undefined: return ["kind": "undefined"]
        case .reference(let value):
            guard value.core === self else { throw MuNativeError("Reference belongs to another core") }
            try value.check()
            return ["kind": "ref", "id": value.id]
        }
    }
    fileprivate func request(_ op: String, _ fields: [String: Any] = [:]) throws -> Any {
        try check()
        var object = fields; object["op"] = op
        let data = try JSONSerialization.data(withJSONObject: object, options: [.sortedKeys])
        let units = Array(String(decoding: data, as: UTF8.self).utf16)
        guard units.count <= 1_048_576 else { throw MuNativeError("Request size limit") }
        mu_native_begin()
        let accepted = units.withUnsafeBufferPointer { mu_native_append_units($0.baseAddress, UInt32($0.count)) }
        guard accepted == 1 else { throw MuNativeError("Native request rejected") }
        let count = mu_native_run()
        guard count <= 1_048_576 else { throw MuNativeError("Invalid native response size") }
        var resultUnits = [UInt16](repeating: 0, count: Int(count))
        let copied = resultUnits.withUnsafeMutableBufferPointer { mu_native_copy_output($0.baseAddress, UInt32($0.count)) }
        guard copied == count else { throw MuNativeError("Native response copy failed") }
        let resultData = Data(String(decoding: resultUnits, as: UTF16.self).utf8)
        guard let result = try JSONSerialization.jsonObject(with: resultData) as? [String: Any],
              let ok = result["ok"] as? Bool, let value = result["value"] else {
            throw MuNativeError("Invalid native response")
        }
        guard ok else { throw MuNativeError(value as? String ?? "Native operation failed") }
        return value
    }
    fileprivate func hold(_ result: Any) throws -> MuValue {
        guard let number = result as? NSNumber, number.doubleValue >= 1,
              number.doubleValue <= Double(UInt32.max), number.doubleValue.rounded() == number.doubleValue else {
            throw MuNativeError("Invalid native handle")
        }
        let id = number.uint32Value; handles.insert(id)
        return MuValue(self, id)
    }
    public func value(_ argument: MuArgument) throws -> MuValue {
        try check()
        return try hold(request("value", ["value": encode(argument)]))
    }
    public func call(_ name: String, _ args: [MuArgument] = []) throws -> MuValue {
        try check()
        return try hold(request("call", ["name": name, "args": args.map(encode)]))
    }
    public func create(_ name: String, _ args: [MuArgument] = []) throws -> MuValue {
        try check()
        return try hold(request("create", ["name": name, "args": args.map(encode)]))
    }
    @discardableResult public func collect() throws -> Int { try request("collect") as! Int }
    public func stats() throws -> [Int] { try request("stats") as! [Int] }
    public func close() throws {
        guard Thread.current === thread else { throw MuNativeError("MuCore is thread-affine") }
        if closed { return }
        for id in Array(handles) { _ = try request("release", ["id": id]); handles.remove(id) }
        try collect(); closed = true
    }
}

public final class MuValue {
    fileprivate let core: MuCore
    fileprivate let id: UInt32
    fileprivate init(_ core: MuCore, _ id: UInt32) { self.core = core; self.id = id }
    public var argument: MuArgument { .reference(self) }
    fileprivate func check() throws {
        try core.check()
        guard core.handles.contains(id) else { throw MuNativeError("MuValue is closed") }
    }
    public func method(_ name: String, _ args: [MuArgument] = []) throws -> MuValue {
        try check()
        return try core.hold(core.request("method", ["id": id, "name": name, "args": args.map(core.encode)]))
    }
    public func get(_ key: MuArgument) throws -> MuValue {
        try check(); return try core.hold(core.request("get", ["id": id, "key": core.encode(key)]))
    }
    public func set(_ key: MuArgument, _ value: MuArgument) throws {
        try check(); _ = try core.request("set", ["id": id, "key": core.encode(key), "value": core.encode(value)])
    }
    public func same(_ value: MuArgument) throws -> Bool {
        try check(); return try core.request("same", ["id": id, "value": core.encode(value)]) as! Bool
    }
    public func json() throws -> String {
        try check(); return try core.request("json", ["id": id]) as! String
    }
    public func number() throws -> Double {
        try check()
        guard let bits = UInt64(try core.request("number", ["id": id]) as! String) else { throw MuNativeError("Invalid number bits") }
        return Double(bitPattern: bits)
    }
    public func utf16() throws -> [UInt16] {
        try check(); return (try core.request("units", ["id": id]) as! [NSNumber]).map { $0.uint16Value }
    }
    public func close() throws {
        try core.check()
        if core.handles.contains(id) { _ = try core.request("release", ["id": id]); core.handles.remove(id) }
    }
}
