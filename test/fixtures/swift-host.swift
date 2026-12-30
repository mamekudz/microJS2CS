import Foundation

func check(_ value: Bool) { precondition(value) }
func fails(_ action: () throws -> Void) {
    var failed = false
    do { try action() } catch { failed = true }
    precondition(failed)
}
struct UnsafeTestTransfer: @unchecked Sendable { let core: MuCore }

let core = try MuCore()
let data = try Data(contentsOf: URL(fileURLWithPath: "oracle.json"))
let oracle = try JSONSerialization.jsonObject(with: data) as! [String: Any]
for row in oracle["core"] as! [[Any]] {
    let value = try core.call(row[0] as! String)
    check(try value.number() == (row[1] as! NSNumber).doubleValue)
    try value.close()
}
let rng = try core.call("Rng", [.number(12345)])
for (i, n) in (oracle["rng"] as! [NSNumber]).enumerated() {
    let value = try rng.get(.number(Double(i)))
    check(try value.number() == n.doubleValue); try value.close()
}
try rng.close()
let counter = try core.create("Counter", [.number(3)])
let added = try counter.method("Add", [.number(4)])
check(try added.number() == 7); try added.close()
let alias = try counter.method("Self")
check(try alias.same(counter.argument)); try counter.close()
let retained = try alias.get(.text("value"))
check(try retained.number() == 7); try retained.close(); try alias.close()
fails { _ = try counter.number() }
let units: [UInt16] = [97, 0xD800, 0, 0xD83D, 0xDE00]
let text = try core.call("Echo", [.utf16(units)])
check(try text.utf16() == units)
let snapshot = try text.json()
let restored = try core.value(.json(snapshot))
check(try restored.utf16() == units); try text.close(); try restored.close()
for n in [-0.0, Double.nan, Double.infinity, -Double.infinity, Double.leastNonzeroMagnitude, Double.greatestFiniteMagnitude] {
    let v = try core.call("Echo", [.number(n)])
    check(try v.number().bitPattern == n.bitPattern); try v.close()
}
let undefined = try core.value(.undefined)
check(try undefined.same(.undefined)); fails { _ = try undefined.json() }; try undefined.close()
let array = try core.value(.json("[1]"))
let same = try core.call("Append", [array.argument, .number(2)])
check(try same.same(array.argument)); check(try array.json() == "[1,2]")
try same.close(); try array.close()
for _ in 0..<1000 {
    let cycle = try core.value(.json("{}"))
    try cycle.set(.text("self"), cycle.argument)
    try cycle.close()
}
let other = try MuCore()
let foreign = try other.value(.number(1))
fails { _ = try core.value(foreign.argument) }
try other.close()
fails { _ = try core.call("missing") }
fails { _ = try core.call("Fail") }
fails { _ = try core.call("Add", [.text("bad"), .number(1)]) }
fails { _ = try core.value(.json("{")) }
fails { _ = try core.value(.json(String(repeating: " ", count: 1_048_577))) }
let transfer = UnsafeTestTransfer(core: core)
let finished = DispatchSemaphore(value: 0)
Thread.detachNewThread {
    fails { _ = try transfer.core.stats() }
    finished.signal()
}
finished.wait()
let valid = try core.call("Add", [.number(2), .number(3)])
check(try valid.number() == 5); try valid.close()
try core.collect()
check(try core.stats() == [0, 0])
try core.close(); try core.close()
fails { _ = try core.stats() }
print("Swift: shared core, RNG, references, UTF16, errors, thread affinity and 1000 cycles passed")
