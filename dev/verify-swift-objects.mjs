import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync, copyFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { resolve, join } from 'node:path';
import { ConvertMethodSource, ConvertClass, SwiftRuntimeSource } from 'gulp-mu-js2xxl';
import { PrepareClassArtifact } from 'gulp-mu-js2xxl/class';
import { classes, methods, calls, rejected, runtimeRejected, Encode } from '../test/fixtures/swift-object-cases.mjs';

const root=resolve('build/swift-objects');mkdirSync(root,{recursive:true});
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
const host={Mutate:'function(/*#value[]*/a)/*#value[]*/{a.push("x");return a;}',Echo:'function(/*#string*/s)/*#string*/{return s;}',CreateLifetime:'function()/*#value*/{const /*#value*/a=new Counter(2,false);return a.Factory();}'};
const classSource=Object.values(classes).map(source=>ConvertClass(PrepareClassArtifact(source,{types:{n:"double"}}),{target:'swift',swiftInstanceTypes:Object.keys(classes)})).join('\n');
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
let rows = try JSONSerialization.jsonObject(with: Data(contentsOf:URL(fileURLWithPath:"oracle.json"))) as! [[String:Any]]
for (i,row) in rows.enumerated() {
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
    guard case .reference(let mapStore) = m, case .reference(let key) = mapStore.values.last! else { fatalError() }; precondition(m.call().number == 3 && m.call().number == 4)
    weak var weakMap = mapStore; weak var weakKey = key
    return [{weakStore == nil},{weakMap == nil},{weakKey == nil}]
}
for _ in 0..<1000 { let checks = lifetimeProbe(); for check in checks { precondition(check()) } }
let raw: [UInt16] = [0,0xD800,65,0xDC00,0xD83D,0xDE00]
precondition(mu_Echo(.text(raw)).units == raw)
print("Swift objects and closures: \\(rows.count) cases, raw UTF16 host roundtrip and 1000 lifetime cycles passed")
`);
try {
    const compiler=run(swiftc,['--version']).trim();run(swiftc,['-swift-version','6','-O','MuScalar.swift','Generated.swift','main.swift','-o','swift-check']);
    const output=run(path(join(root,'swift-check')),[]);
    run(swiftc,['-swift-version','6','-Onone','-g','MuScalar.swift','Generated.swift','main.swift','-o','swift-negative']);
    const reasons={ClosureCycle:/Cyclic Swift/,MutualCycle:/Cyclic Swift/,ObjectClosureCycle:/Cyclic Swift/,CellCycle:/Cyclic Swift/,TemporalDeadZone:/Uninitialized lexical binding/,UnboundMethod:/Property read on non-object/,WrongFieldType:/Expected number/,InvalidCallback:/Not callable/};
    for(const name of Object.keys(runtimeRejected))assert.throws(()=>run(path(join(root,'swift-negative')),[name]),error=>{assert.ok(error.status!==0||error.signal);writeFileSync(join(root,name+'.log'),String(error.stderr));assert.match(String(error.stderr),reasons[name]);return true;});
    const report={status:'passed',compiler,cases:rows.length,methods:Object.keys(methods).length,rejected:rejected.length,runtimeRejected:Object.keys(runtimeRejected).length,lifetimeCycles:1000,comparison:'raw UTF16, binary64 except NaN payload, holes, insertion order and reference identity',output,appleDeviceAcceptance:false};
    writeFileSync(join(root,'acceptance.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report));
} catch(error){writeFileSync(join(root,'acceptance.json'),JSON.stringify({status:'failed',error:String(error)}));writeFileSync(join(root,'failure.log'),String(error.stdout??'')+String(error.stderr??'')+String(error));throw error;}
