import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync,copyFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {resolve,join} from 'node:path';
import {GenerateJvmBindings,GeneratePythonBindings} from 'gulp-mu-js2xxl/bindings';
import {PrepareClassArtifact} from 'gulp-mu-js2xxl/class';
import {methods,coreExpectations,counter} from '../test/fixtures/bindings-cases.mjs';
const root=resolve('build/host-bindings');mkdirSync(root,{recursive:true});
const manifest={methods,classes:[PrepareClassArtifact(counter,{types:{value:'double'}})]};
const jvm=GenerateJvmBindings({...manifest,packageName:'example.generated'}),native=GeneratePythonBindings(manifest);
writeFileSync(join(root,'GeneratedCore.java'),jvm.javaSource);writeFileSync(join(root,'GeneratedCoreKotlin.kt'),jvm.kotlinSource);writeFileSync(join(root,'MuJs.java'),jvm.runtimeJavaSource);
writeFileSync(join(root,'core.rs'),native.rustSource);writeFileSync(join(root,'mu_native.py'),native.pythonSource);
const run=(exe,args,extra={})=>{try{return execFileSync(exe,args,{cwd:root,windowsHide:true,encoding:'utf8',...extra});}catch(e){writeFileSync(join(root,'failure.log'),String(e.stdout??'')+String(e.stderr??''));throw e;}};
const javaHome=process.env.MU_JAVA_HOME??process.env.JAVA_HOME;
assert.ok(javaHome,'Set MU_JAVA_HOME or JAVA_HOME to a Java 17+ JDK');
const java=join(javaHome,'bin',process.platform==='win32'?'java.exe':'java'),javac=join(javaHome,'bin',process.platform==='win32'?'javac.exe':'javac');
const kotlinHome=process.env.MU_KOTLIN_HOME;assert.ok(kotlinHome,'Set MU_KOTLIN_HOME to a Kotlin compiler distribution');
const kotlinLib=join(kotlinHome,'lib');
const expectedRng=Function('return ('+methods.Rng+')')()(12345);
writeFileSync(join(root,'Main.kt'),`import example.generated.GeneratedCoreKotlin
import example.generated.MuJs
fun main() {
${coreExpectations.map(([name,value])=>`check(GeneratedCoreKotlin.call("${name}").number() == ${value}.toDouble())`).join('\n')}
val c = GeneratedCoreKotlin.create("Counter", MuJs.number(3.0))
check(GeneratedCoreKotlin.method(c,"Add",MuJs.number(4.0)).number()==7.0)
check(GeneratedCoreKotlin.method(c,"Self").same(c))
val items=MuJs.sequence("value[]",MuJs.number(1.0))
check(GeneratedCoreKotlin.call("Append",items,MuJs.number(2.0)).same(items))
check(items.length().number()==2.0)
val callback=MuJs.function { args -> MuJs.number(args[0].number()*3) }
check(GeneratedCoreKotlin.call("Callback",callback,MuJs.number(4.0)).number()==12.0)
check(GeneratedCoreKotlin.call("Echo",MuJs.text("a\\uD800\\u0000😀")).string()=="a\\uD800\\u0000😀")
check(GeneratedCoreKotlin.call("Echo",MuJs.UNDEFINED).same(MuJs.UNDEFINED))
for (n in doubleArrayOf(-0.0,Double.NaN,Double.POSITIVE_INFINITY,Double.NEGATIVE_INFINITY,Double.MIN_VALUE,Double.MAX_VALUE)) {
 check(GeneratedCoreKotlin.call("Echo",MuJs.number(n)).number().toBits()==n.toBits())
}
val rng=GeneratedCoreKotlin.call("Rng",MuJs.number(12345.0))
val expected=doubleArrayOf(${expectedRng.map(n=>n+'.0').join(',')})
for(i in expected.indices) check(rng.get(MuJs.number(i.toDouble())).number()==expected[i])
var failures=0
try { GeneratedCoreKotlin.call("missing") } catch(e: IllegalArgumentException) {failures++}
try { GeneratedCoreKotlin.call("Fail") } catch(e: RuntimeException) {failures++}
try { GeneratedCoreKotlin.call("Add",MuJs.text("bad"),MuJs.number(1.0)) } catch(e: RuntimeException) {failures++}
check(failures==3)
check(GeneratedCoreKotlin.call("Add",MuJs.number(2.0),MuJs.number(3.0)).number()==5.0)
println("Kotlin/JVM host acceptance passed")
}`);
run(javac,['--release','17','-d','.','MuJs.java','GeneratedCore.java']);
run(java,['-cp',join(kotlinLib,'*'),'org.jetbrains.kotlin.cli.jvm.K2JVMCompiler','-kotlin-home',kotlinHome,'-jvm-target','17','-classpath','.','-d','kotlin-classes','GeneratedCoreKotlin.kt','Main.kt']);
const jvmOutput=run(java,['-cp',['.','kotlin-classes',join(kotlinLib,'kotlin-stdlib.jar')].join(process.platform==='win32'?';':':'),'MainKt']);
const library=process.platform==='win32'?'core.dll':process.platform==='darwin'?'libcore.dylib':'libcore.so';
run('rustc',['--edition=2024','-Dwarnings','--crate-type','cdylib','-C','panic=unwind','-C','opt-level=2','core.rs','-o',library]);
writeFileSync(join(root,'oracle.json'),JSON.stringify({core:coreExpectations,rng:expectedRng}));
writeFileSync(join(root,'check.py'),`import json, math, threading, ctypes, time
from mu_native import NativeCore, NativeError, UNDEFINED
oracle=json.load(open("oracle.json",encoding="utf-8"))
def rejects(action, kind=NativeError):
    try: action()
    except kind: return
    raise AssertionError("Expected failure")
with NativeCore(${JSON.stringify('./'+library)}) as core:
    assert core._bulk
    # Both transports share ABI 1; bulk rejects invalid bounds without dereferencing.
    lib=core._lib
    lib.mu_py_begin();assert lib.mu_py_append_units(None,0)==1
    assert lib.mu_py_append_units(None,1)==0;lib.mu_py_run()
    assert lib.mu_py_copy_output(None,1048576)==0
    sentinel=(ctypes.c_uint16*1)(1234)
    assert lib.mu_py_copy_output(sentinel,1)==0 and sentinel[0]==1234
    lib.mu_py_begin();assert lib.mu_py_append_units(sentinel,1048577)==0;lib.mu_py_run()
    timings={}
    for mode in [False,True]:
        core._bulk=mode
        start=time.perf_counter()
        for i in range(10):
            with core.call('Echo','a'*32768) as value: assert value.to_python()=='a'*32768
        timings['bulk' if mode else 'scalar']=time.perf_counter()-start
    core._bulk=True
    json.dump({'payloadCharacters':32768,'roundTrips':10,'seconds':timings},open('transport-benchmark.json','w'),indent=2)
    for name,expected in oracle["core"]:
        with core.call(name) as value: assert value.number()==expected,(name,expected)
    with core.create("Counter",3) as c:
        with c.method("Add",4) as result: assert result.number()==7
        with c.method("Self") as alias: assert alias.same(c)
    with core.create("Counter",9) as c, core.create("Counter",2) as other:
        assert not c.same(other)
        alias=c.method("Self");c.close()
        with alias.method("Add",1) as value: assert value.number()==10
        alias.close()
    with core.value([1]) as array:
        with core.call("Append",array,2) as alias: assert alias.same(array)
        assert array.to_python()==[1,2]
    with core.value({"text":"a\\ud800\\x00😀","items":[None,True,2.5]}) as obj:
        assert obj.to_python()=={"text":"a\\ud800\\x00😀","items":[None,True,2.5]}
        obj.set("self",obj)
        rejects(obj.to_json)
        with obj.get("self") as alias: assert alias.same(obj)
    for n in [-0.0,float('nan'),float('inf'),float('-inf'),5e-324,1.7976931348623157e308]:
        with core.call("Echo",n) as result:
            value=result.number()
            assert (math.isnan(value) if math.isnan(n) else value==n and math.copysign(1,value)==math.copysign(1,n))
    with core.value(UNDEFINED) as value: rejects(value.to_json)
    with core.call("Rng",12345) as value: assert value.to_python()==oracle['rng']
    rejects(lambda:core.call("missing"))
    rejects(lambda:core.call("Fail"))
    rejects(lambda:core.call("Add","bad",1))
    rejects(lambda:core.value(2**60),TypeError)
    rejects(lambda:core._request('call',name='Echo',args=[{'kind':'ref','id':4294967295}]))
    rejects(lambda:core.value('x'*1048576),ValueError)
    cyclic=[];cyclic.append(cyclic)
    rejects(lambda:core.value(cyclic),ValueError)
    stale=core.value(1);identifier=stale._id;stale.close()
    rejects(stale.number)
    rejects(lambda:core._request('json',id=identifier))
    with NativeCore(${JSON.stringify('./'+library)}) as other:
        with other.value(1) as value: rejects(lambda:core.call("Echo",value))
    errors=[]
    def wrong_thread():
        try: core.call("Echo",1)
        except NativeError: errors.append(True)
    thread=threading.Thread(target=wrong_thread);thread.start();thread.join();assert errors==[True]
    # Malformed transport does not abort Python or disable later calls.
    core._lib.mu_py_begin();core._lib.mu_py_append(123);core._lib.mu_py_run()
    core._lib.mu_py_begin();assert core._lib.mu_py_append(65536)==0;core._lib.mu_py_run()
    with core.call("Add",2,3) as value: assert value.number()==5
    for i in range(1000):
        with core.value({}) as state: state.set("self",state)
    core.collect();assert core.stats()==[0,0],core.stats()
rejects(lambda:core.call("Echo",1))
print("Python/native host acceptance passed")
`);
const pythonOutput=run(process.env.MU_PYTHON??'python',['check.py']);
const report={status:'passed',coreCasesPerHost:coreExpectations.length,rngOutputsPerHost:expectedRng.length,pythonCycleRepetitions:1000,hosts:['Kotlin/JVM','Python/native Rust'],jvmOutput:jvmOutput.trim(),pythonOutput:pythonOutput.trim(),javac:run(javac,['-version']).trim(),python:run(process.env.MU_PYTHON??'python',['--version']).trim()};
writeFileSync(join(root,'acceptance.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report));
