import {regexpReasons} from '../test/fixtures/swift-regexp-cases.mjs';
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync, copyFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { resolve, join } from 'node:path';
import { ConvertMethodSource, ConvertClass, SwiftRuntimeSource } from 'gulp-mu-js2xxl';
import { PrepareClassArtifact } from 'gulp-mu-js2xxl/class';
import { classes, methods, calls, rejected, runtimeRejected, Encode } from '../test/fixtures/swift-inheritance-cases.mjs';

const root=resolve('build/swift-inheritance');mkdirSync(root,{recursive:true});
writeFileSync(join(root,'acceptance.json'),JSON.stringify({status:'running'}));
const wsl=process.env.MU_NATIVE_WSL,swiftc=process.env.MU_SWIFTC??'swiftc';
const path=p=>wsl?'/mnt/'+p[0].toLowerCase()+p.slice(2).replaceAll('\\','/'):p;
const run=(exe,args)=>{
    const r=spawnSync(wsl?'wsl':exe,wsl?['-d',wsl,'--cd',path(root),'--',exe,...args]:args,{cwd:root,windowsHide:true,encoding:'utf8',maxBuffer:32*1024*1024});
    if(r.error)throw r.error;if(r.status!==0)throw Object.assign(new Error('Swift tool failed: '+exe),r);
    if(args.includes('Generated.swift'))writeFileSync(join(root,'compiler-diagnostics.log'),r.stderr);return r.stdout;
};
const fixtures=Object.fromEntries(Object.entries(methods).map(([name,s])=>[name,Function(Object.values(classes).join('\n')+';return ('+s+')')()]));
const rows=calls.map(([name,args])=>({name,args:args.map(a=>Encode(a)),expected:Encode(fixtures[name](...args))}));
writeFileSync(join(root,'oracle.json'),JSON.stringify(rows));copyFileSync(SwiftRuntimeSource,join(root,'MuScalar.swift'));
const host={CreateRegexIterator:'function()/*#value*/{return "aba".matchAll(/a/g);}',CreateProtocolOwner:'function()/*#value*/{return new CustomIterable();}',CreatePrivateLifetime:'function()/*#value*/{const /*#value*/a=new FieldsChild();return a.Reader();}',Mutate:'function(/*#value[]*/a)/*#value[]*/{a.push("x");return a;}',Echo:'function(/*#string*/s)/*#string*/{return s;}',CreateLifetime:'function()/*#value*/{const /*#value*/a=new Grand(2);return a.Keep();}'};
const classSource=Object.values(classes).map(source=>ConvertClass(PrepareClassArtifact(source,{types:/^class (Base|Counter|TypedFields) /.test(source)?{n:"double"}:{},bases:classes,target:"swift"}),{target:'swift',swiftInstanceTypes:Object.keys(classes)})).join('\n');
writeFileSync(join(root,'Generated.swift'),classSource+Object.entries({...methods,...runtimeRejected,...host}).map(([name,source])=>ConvertMethodSource(name,source,{target:'swift',swiftInstanceTypes:Object.keys(classes)})).join('\n'));
for(const source of rejected)assert.throws(()=>ConvertMethodSource('Probe',source,{target:'swift',swiftInstanceTypes:Object.keys(classes)}));
const dispatch=Object.entries(methods).map(([name,source])=>{
    const params=[...source.slice(0,source.indexOf(')')).matchAll(/\/\*#(\w+)\*\//g)].map(m=>m[1]);
    return 'case "'+name+'": result = mu_'+name+'('+params.map((t,i)=>'decode(inputs['+i+'])'+(t==='double'?'.number':'')).join(', ')+')';
}).join('\n');
writeFileSync(join(root,'main.swift'),`import Foundation
func encode(_ v: MuScalar, _ seen: inout [ObjectIdentifier:Int]) -> Any {
    switch v {
    case .number(let n): return ["number",n.isNaN ? "NaN" : String(n.bitPattern)] as [Any]
    case .boolean(let b): return ["boolean",b] as [Any]
    case .text(let s): return ["string",s.map(Int.init)] as [Any]
    case .null: return ["null"]
    case .undefined: return ["undefined"]
    case .hole: return ["hole"]
    case .iterator: fatalError("Return an explicit Array.from result")
    case .reference(let s):
        let key = ObjectIdentifier(s)
        if let id = seen[key] { return ["ref",id] as [Any] }
        let id = seen.count; seen[key] = id
        if s.kind == "array" { return ["array",id,s.values.map { encode($0,&seen) }] as [Any] }
        if s.kind == "map" { return ["map",id,s.entries.filter(\\.active).map { [encode($0.key,&seen),encode($0.value,&seen)] }] as [Any] }
        if s.kind == "set" { return ["set",id,s.entries.filter(\\.active).map { encode($0.key,&seen) }] as [Any] }
        return ["dictionary",id,v.objectKeys().iterableValues().map { [encode($0,&seen),encode(v.get($0),&seen)] }] as [Any]
    }
}
func decode(_ input: Any) -> MuScalar {
    let a = input as! [Any], tag = a[0] as! String
    if tag == "string" { return .text((a[1] as! [Int]).map(UInt16.init)) }
    if tag == "number" { let b = a[1] as! String; return .number(b == "NaN" ? .nan : Double(bitPattern:UInt64(b)!)) }
    if tag == "boolean" { return .boolean(a[1] as! Bool) }
    return tag == "null" ? .null : .undefined
}
if CommandLine.arguments.count > 1 {
    switch CommandLine.arguments[1] {
${Object.keys(runtimeRejected).map(name=>'case "'+name+'": _ = mu_'+name+'()').join('\n')}
    default: fatalError("Unknown negative fixture")
    }; exit(0)
}
${Object.keys(classes).map(name=>'_ = Mu_'+name+'.Statics').join('\n')}
let rows = try JSONSerialization.jsonObject(with: Data(contentsOf:URL(fileURLWithPath:"oracle.json"))) as! [[String:Any]]
for (i,row) in rows.enumerated() {
    try Data((row["name"] as! String).utf8).write(to:URL(fileURLWithPath:"current-case.txt"))
    let inputs = row["args"] as! [Any], result: MuScalar
    switch row["name"] as! String {
${dispatch}
    default: fatalError("Unknown fixture")
    }
    var seen: [ObjectIdentifier:Int] = [:]
    let actual = try JSONSerialization.data(withJSONObject:encode(result,&seen),options:[.sortedKeys])
    let expected = try JSONSerialization.data(withJSONObject:row["expected"]!,options:[.sortedKeys])
    if actual != expected {
        try actual.write(to:URL(fileURLWithPath:"mismatch-actual.json")); try expected.write(to:URL(fileURLWithPath:"mismatch-expected.json"))
        FileHandle.standardError.write(Data("Mismatch \\(i): \\(row["name"]!)\\n".utf8));exit(1)
    }
}
func lifetimeProbe() -> [() -> Bool] {
    let a = MuScalar.array([.number(1)])
    guard case .reference(let store) = a else { fatalError() }
    weak var weakStore = store
    let result = mu_Mutate(a)
    precondition(MuScalar.equal(result,a,strict:true) && a.get(.number(1)).units == [120])
    let m = mu_CreateLifetime()
    guard case .reference(let mapStore) = m, case .reference(let key) = mapStore.values.last! else { fatalError() }; precondition(m.call().number == 4 && m.call().number == 5)
    weak var weakMap = mapStore; weak var weakKey = key
    let p = mu_CreatePrivateLifetime()
    guard case .reference(let privateClosure) = p, case .reference(let privateOwner) = privateClosure.values.last! else { fatalError() }
    precondition(p.call().number == 4 && p.call().number == 5)
    weak var weakPrivateClosure = privateClosure; weak var weakPrivateOwner = privateOwner
    let regexIterator = mu_CreateRegexIterator()
    guard case .reference(let iteratorStore) = regexIterator,
          case .reference(let nextStore) = regexIterator.get(.text(Array("next".utf16))),
          case .reference(let matcherStore) = nextStore.values[0] else { fatalError() }
    weak var weakRegexIterator = iteratorStore; weak var weakRegexMatcher = matcherStore
    _ = regexIterator.get(.text(Array("next".utf16))).call(regexIterator,[])
    let protocolIterator = mu_CreateProtocolOwner().makeIterator()
    guard case .reference(let cursorStore) = protocolIterator.owner else { fatalError() }
    weak var weakCursor = cursorStore
    precondition(protocolIterator.next()!.number == 2); protocolIterator.close()
    return [{weakRegexIterator == nil},{weakRegexMatcher == nil},{weakCursor == nil},{weakStore == nil},{weakMap == nil},{weakKey == nil},{weakPrivateClosure == nil},{weakPrivateOwner == nil}]
}
for _ in 0..<1000 { let checks = lifetimeProbe(); for check in checks { precondition(check()) } }
let raw: [UInt16] = [0,0xD800,65,0xDC00,0xD83D,0xDE00]
precondition(mu_Echo(.text(raw)).units == raw)
print("Swift inheritance and statics: \\(rows.count) cases, raw UTF16 host roundtrip and 1000 lifetime cycles passed")
`);
try {
    const compiler=run(swiftc,['--version']).trim();run(swiftc,['-swift-version','6','-O','MuScalar.swift','Generated.swift','main.swift','-o','swift-check']);
    const output=run(path(join(root,'swift-check')),[]);
    run(swiftc,['-swift-version','6','-Onone','-g','MuScalar.swift','Generated.swift','main.swift','-o','swift-negative']);
    const reasons={...regexpReasons,RegExpBadMatch:/Not callable/,RegExpBadMatchAll:/Not callable/,RegExpBadReplace:/Not callable/,RegExpBadSearch:/Not callable/,RegExpMissingGlobal:/matchAll requires global flag/,RegExpMissingFlags:/matchAll requires flags/,RegExpNoEngine:/Unsupported Swift RegExp group/,IteratorBadNext:/Not callable/,DisabledIteratorSpread:/Not iterable/,IteratorBadHook:/Not callable/,IteratorBadObject:/Iterator method must return object/,IteratorBadResult:/Iterator result must be object/,IteratorBadClose:/Iterator return must be object/,InstanceBadHook:/Not callable/,SplitBadHook:/Not callable/,SymbolTypedValue:/Expected number/,SymbolNumber:/Cannot convert Symbol to number/,SymbolString:/Cannot convert Symbol to string/,ObjectKeyNonPrimitive:/Symbol.toPrimitive must return primitive/,ObjectKeyNonCallable:/Not callable/,ObjectKeyFailedFallback:/TypeError: Cannot convert object to primitive value/,PrivateWrongBrand:/Private brand mismatch/,PrivateStaticBrand:/Private brand mismatch/,PrivateReadEarly:/Private brand mismatch/,PrivateWriteMethod:/Private method is not writable/,PrivateSetterOnly:/Private setter has no getter/,PrivateCycle:/Cyclic Swift/,SetterMasked:/Getter has no setter/,GetterWrite:/Getter has no setter/,StaticGetterWrite:/Getter has no setter/,InheritedFieldType:/Expected number/,StaticCycle:/Cyclic Swift/};
    for(const name of Object.keys(runtimeRejected))assert.throws(()=>run(path(join(root,'swift-negative')),[name]),error=>{assert.ok(error.status!==0||error.signal);writeFileSync(join(root,name+'.log'),String(error.stderr));assert.match(String(error.stderr),reasons[name]);return true;});
    const report={status:'passed',compiler,cases:rows.length,methods:Object.keys(methods).length,rejected:rejected.length,runtimeRejected:Object.keys(runtimeRejected).length,lifetimeCycles:1000,comparison:'raw UTF16, binary64 except NaN payload, holes, insertion order and reference identity',output,appleDeviceAcceptance:false};
    writeFileSync(join(root,'acceptance.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report));
} catch(error){writeFileSync(join(root,'acceptance.json'),JSON.stringify({status:'failed',error:String(error)}));writeFileSync(join(root,'failure.log'),String(error.stdout??'')+String(error.stderr??'')+String(error));throw error;}
