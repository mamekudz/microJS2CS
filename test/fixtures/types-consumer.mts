import {ConvertMethod, ConvertMethodSource, ConvertClass, SelectSource, RustRuntimeSource, JavaRuntimeSource, CppRuntimeHeader, CsRuntimeSource, type AnnotatedSource, type ConvertOptions} from 'gulp-mu-js2xxl';
import {PrepareClassArtifact} from 'gulp-mu-js2xxl/class';
import {CsReferenceRuntimeSource, CppReferenceRuntimeHeader} from 'gulp-mu-js2xxl/reference';
import {GenerateJvmBindings, GeneratePythonBindings, GenerateSwiftBindings, GenerateGoBindings} from 'gulp-mu-js2xxl/bindings';
import {GenerateKey, ImportKey, EncryptBytes, DecryptBytes, InspectPackage, IsEncryptedPackage, ByteLimit, ByteView, PackageError, PACKAGE_VERSION, DEFAULT_MAX_BYTES} from 'gulp-mu-js2xxl/package';
import {EncryptFile, DecryptFile} from 'gulp-mu-js2xxl/node';
import {LoadBytes, PACKAGE_MIME_TYPE} from 'gulp-mu-js2xxl/browser';
const options: ConvertOptions={target:'wasm',rustCompatibility:true,rustDynamicValues:true,rustClosures:true,rustRandom:'random',sourceMap:[]};
const source: AnnotatedSource={kind:'mu.annotated-source',schemaVersion:1,sourceId:'unit',original:'function(){}',text:'function(){}',mappings:[{generatedStart:0,generatedEnd:12,originalStart:0,originalEnd:12,line:1,column:1}]};
const code: string=ConvertMethodSource('Test',source,options);
ConvertMethod('Method',function(){}); SelectSource('function(){}',['JS']).raw.get('key');
const artifact=PrepareClassArtifact('class Item {}',{types:{x:'double'},fields:['x']});
ConvertClass(artifact,{target:'java',javaGlobals:{X:'globalX'}});
ConvertClass({...artifact,staticBindings:['shared'],plan:{libraries:['geometry'],dispatch:{},models:{}}},{libraries:{geometry:{methods:{Read:{body:{source:'function(){}'}}}}}});
const urls: URL[]=[RustRuntimeSource,JavaRuntimeSource,CppRuntimeHeader,CsRuntimeSource,CsReferenceRuntimeSource,CppReferenceRuntimeHeader];
GenerateJvmBindings({className:'ExampleCore',methods:{Read:'function(){}'},classes:[artifact]}).kotlinSource.toUpperCase();
GeneratePythonBindings({methods:{Read:'function(){}'},options:{rustClosures:true}}).rustSource.toUpperCase();
const key=GenerateKey();const imported=await ImportKey(key);
const metadata={keyId:'k',packageId:'p',release:'1',contentType:'x'};
const bytes=await EncryptBytes(key,{key:imported,metadata});
const plain=await DecryptBytes(bytes,{key,expected:{packageId:'p'}});
const authenticated: true=plain.authenticated;
const info=InspectPackage(bytes);const untrusted: false=info.authenticated;
IsEncryptedPackage(bytes);ByteLimit();ByteView(new DataView(new ArrayBuffer(4)));
const errorCode: string=new PackageError('CODE').code;
await EncryptFile(new URL('file:///input'), 'output', {key,metadata});
await DecryptFile('input','output',{key});
const loaded=await LoadBytes(new Blob([new Uint8Array([1])]),{policy:'allow-plaintext',resolveKey:async(id,info,{signal})=>{signal?.throwIfAborted();return key;},fetchOptions:{credentials:'include'}});
if(loaded.encrypted){const id: string=loaded.metadata.packageId;}else{const missing: null=loaded.metadata;}
// @ts-expect-error Unknown conversion target.
ConvertMethodSource('No','function(){}',{target:'unknown'});
// @ts-expect-error No numeric input source.
ConvertMethodSource('No',42);
// @ts-expect-error Encryption metadata is mandatory.
EncryptBytes(bytes,{key});
// @ts-expect-error Header inspection cannot assert authenticity.
const trusted: true=info.authenticated;
// @ts-expect-error No implicit plaintext fallback policy.
LoadBytes(bytes,{policy:'auto'});
// @ts-expect-error Key resolver must return bytes or a CryptoKey.
LoadBytes(bytes,{resolveKey:async()=>123});
// @ts-expect-error Binding generators own the output target.
GeneratePythonBindings({options:{target:'wasm'}});
// @ts-expect-error Class preparation needs JavaScript source.
PrepareClassArtifact(123);
void [code,urls,authenticated,untrusted,errorCode,PACKAGE_VERSION,DEFAULT_MAX_BYTES,PACKAGE_MIME_TYPE];

const swiftArtifact = GenerateSwiftBindings({methods:{Echo:'function(/*#value*/x)/*#value*/{return x;}'}});
const swiftHeader: string = swiftArtifact.headerSource;
const goArtifact = GenerateGoBindings({packageName:'core'});
const goAbi: 1 = goArtifact.abiVersion;
// @ts-expect-error native generators own the conversion target
GenerateSwiftBindings({options:{target:'swift'}});
// @ts-expect-error package names are strings
GenerateGoBindings({packageName:42});

import { SwiftRuntimeSource } from "gulp-mu-js2xxl";
const swiftRuntime: URL = SwiftRuntimeSource;
const directSwift: string = ConvertMethodSource("Scale", "function(/*#double*/x)/*#double*/{return x*2;}", {target:"swift"});

ConvertMethodSource("Create", "function()/*#value*/{return new Counter();}", {target:"swift",swiftInstanceTypes:["Counter"]});

PrepareClassArtifact("class PhpStatics { static n=1; }", {target:"php"});
PrepareClassArtifact("class SwiftStatics { static n=1; }", {target:"swift"});

import {CompileSource,CompileBatch,CompileTypeScriptProject,PortableRuntimeSources} from 'gulp-mu-js2xxl/compiler';
import {LanguageVariants,ResolveLanguage} from 'gulp-mu-js2xxl/languages';
const phpRuntime: URL = PortableRuntimeSources.php;
CompileSource('function Add(a:number,b:number){return a+b;}',{language:'typescript',targets:['python','go','kotlin','php']}).outputs[0].methods[0].source.toUpperCase();
CompileBatch([{sourceId:'x',source:'function X(){}'}]);
CompileTypeScriptProject('source.ts', {'source.ts':'export function X(): number { return 1; }'}, {targets:['python']});
LanguageVariants({language:ResolveLanguage('cs').id,profile:'unity'}).join(',');
// @ts-expect-error Unknown input language.
CompileSource('',{language:'python'});

import { BuildWasm, CompileWasm, InspectWasm, type WasmBuildResult } from 'gulp-mu-js2xxl/wasm';
const build: Promise<WasmBuildResult> = BuildWasm({ methods:[{ name:'Run',source:'function(){return 1;}' }], options, requiredExports:['mu_Run'] });
CompileWasm('pub fn test(){}',{ optimization:'z', allowedImports:[{module:'env',name:'random',kind:'function'}] });
InspectWasm(new Uint8Array(), {maxBytes:4096}).exports.map(e => e.name);
// @ts-expect-error Only Rust optimization levels are supported.
CompileWasm('', {optimization:'fast'});
// @ts-expect-error Import descriptors require a kind.
InspectWasm(new Uint8Array(), {allowedImports:[{module:'env',name:'random'}]});

import { PackageSite, type SiteOptions } from 'gulp-mu-js2xxl/site';
import { CreateSiteHandler, InstallSiteWorker, RegisterSite, PreloadSite, WatchSiteUpdates } from 'gulp-mu-js2xxl/service-worker';
const site: SiteOptions = {outputDir:'dist', project:'demo', version:'1', access:'public-anonymous',
    files:[{name:'core.wasm',bytes:new Uint8Array()}]};
PackageSite(site).then(report=>{
    CreateSiteHandler({...report,baseURL:'https://example.org/'});
    InstallSiteWorker(report);
    RegisterSite('./',report.release);
});
// @ts-expect-error Never supply a private key to a public build.
PackageSite({...site,key:new Uint8Array(32)});
// @ts-expect-error External builds cannot retain plaintext in the shared cache.
PackageSite({...site,access:'external',keyId:'fixture',key:new Uint8Array(32),cacheBytes:1});

PackageSite({...site,chunkBytes:65536,compression:'auto'}).then(r=>r.plainBytes-r.storedBytes);
// @ts-expect-error Lossy encoding is not a site compression option.
PackageSite({...site,compression:'lossy'});

PackageSite({...site,retries:1,concurrency:2,persistentBytes:65536,preload:['index.html']})
    .then(r=>r.reusedBytes+r.elapsedMs);
PreloadSite(new URL('https://example.org/'),['core.wasm'],{onProgress:p=>p.loaded+p.total});
WatchSiteUpdates('https://example.org/game/r/index.html',e=>e.restart.href)();
// @ts-expect-error Persistent storage budgets use byte counts.
PackageSite({...site,persistentBytes:'yes'});

import { ConvertProject, type ProjectContract } from 'gulp-mu-js2xxl';
import { CompileXXL2JS, type XXL2JSResult } from 'gulp-mu-js2xxl/compiler';
declare const intermediate: XXL2JSResult;
await ConvertProject({source:'',language:'C#'});
await ConvertProject({source:'',language:'CSharp', via:'TS', targets:['C++','WebAssembly','Py','golang','KT','Swift','PHP','Java','C#','rs']});
// @ts-expect-error Output-only target
await ConvertProject({source:'',language:'php'});
const bridge: ProjectContract = (await ConvertProject({source:'',language:'cs',via:'typescript',targets:['swift']})).contract;
await CompileXXL2JS(intermediate, {targets:['php']});
// @ts-expect-error PHP is a backend, not an intermediate language.
await ConvertProject({source:'', via:'php'});

import { AnalyzeProject, DescribeNativeType } from 'gulp-mu-js2xxl/compiler';
import { ResolveFrontendLanguage, FrontendLanguages } from 'gulp-mu-js2xxl/languages';
const preflight = await AnalyzeProject({files:{'Example.cs':''},language:ResolveFrontendLanguage('C#'),targets:['php']});
DescribeNativeType('List<int?>');
FrontendLanguages.languages.map(l => l.aliases);
