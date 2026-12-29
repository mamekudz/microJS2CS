import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {pathToFileURL,fileURLToPath} from 'node:url';
import {resolve,join} from 'node:path';
import {mkdir,writeFile,copyFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {ConvertClass,ConvertMethodSource,CppRuntimeHeader,CsRuntimeSource} from 'gulp-mu-js2xxl';

// Explicit native acceptance: missing toolchains fail, never silently skip.
const project=fileURLToPath(new URL('../',import.meta.url));
const root=resolve(process.argv[2]??resolve(project,'..'));
const output=resolve(project,'build/filter-handoff-native');
await mkdir(output,{recursive:true});
await writeFile(join(output,'acceptance.json'),JSON.stringify({status:'running'}));
const Filter=createRequire(import.meta.url)(join(root,'gulp-mu-build-filter/index.js'));
const {GenerateClass}=await import(pathToFileURL(join(root,'microVary/implementations/javascript/src/class-generator.mjs')));
const sources={
 Measure:'function(/*#int*/_value)/*#double*/{\n/*-- @<BUILD_ONLY_AT_RELEASES:Development --*/\nUnresolvedDebugOnly();\n/*-- @>BUILD_ONLY_AT_RELEASES --*/\nvar /*#double*/scale=0.5;\nreturn _value+scale;\n}',
 Step:'function(/*#double*/_delta)/*#double*/{this.value=this.value+_delta;return this.value;}',
 Native:'function(/*#int*/_value)/*#double*/{\n/*@ONLY_ALL_OF:UCS,3D\nreturn (double)_value + 0.5;\n//@END*/\n/*@ONLY_ALL_OF:CPP,3D\nreturn static_cast<double>(_value) + 0.5;\n//@END*/\nreturn _value+0.5;\n}'
};
sources.Conditional=sources.Native.replaceAll('return (double)_value + 0.5;', 'if (_value > 0) return (double)_value + 0.5;').replaceAll('return static_cast<double>(_value) + 0.5;', 'if (_value > 0) return static_cast<double>(_value) + 0.5;').replace('return _value+0.5;', 'return _value > 0 ? _value+0.5 : _value-0.5;');
sources.Defaults='function(/*#int*/unused=7,/*#int*/used=2)/*#int*/{return used;}';
sources.Pure='function(/*#double*/unused,/*#double*/used)/*#double*/{return used;}';
const filtered={}, structured={};
for(const [name,source] of Object.entries(sources)){
 const stream=Filter({outputProfile:'structured-v1',sourceId:'fixtures/'+name+'.js',release:'Production'});
 stream.end({path:name+'.js',isNull:()=>false,isBuffer:()=>true,isStream:()=>false,contents:Buffer.from(source)});
 for await(const file of stream){filtered[name]=file.contents.toString();structured[name]=file.muSourceArtifact;}
 assert.equal(filtered[name],Filter({text:source,outputProfile:'annotated-v1',release:'Production'}));
}
assert.doesNotMatch(filtered.Measure,/UnresolvedDebugOnly/);
const models={Sample:{modelInfo:{id:1,properties:{value:{type:'double',default:0.25}},methodes:Object.fromEntries(['Measure','Step'].map(name=>[name,{kind:'function',source:filtered[name],sourceArtifact:structured[name]}]))}}};
const artifact=GenerateClass(models);
assert.equal(artifact.metadata.signatures.Sample_Measure.parameters[0].type,'int');
assert.equal(artifact.metadata.signatures.Sample_Measure.returnType,'double');
const {default:Create}=await import('data:text/javascript;base64,'+Buffer.from(artifact.source).toString('base64'));
const Model=Create();const x=new Model(0),y=new Model(0);
const inputs=[0,1,-3,2147483647],deltas=[0.5,-1.25,2.5,0.125];
const nativeJS=Function('return ('+filtered.Native+')')();
const values=[...inputs.map(v=>x.Sample_Measure(v)),...deltas.map(v=>x.Sample_Step(v)),x.value,y.value,...inputs.map(nativeJS),...inputs.map(Function('return ('+filtered.Conditional+')')())];
const bits=value=>{const b=Buffer.alloc(8);b.writeDoubleBE(value);return b.toString('hex');};
const defaultsJS=Function('return ('+filtered.Defaults+')')();
const pureJS=Function('return ('+filtered.Pure+')')();
values.push(defaultsJS(),defaultsJS(9,4),pureJS(8.5,3.25));
const expected=values.map(bits);
assert.equal(new Set(expected).size>1,true);
await writeFile(join(output,'reference.json'),JSON.stringify({inputs,deltas,values,bits:expected},null,2));
await writeFile(join(output,'annotated.json'),JSON.stringify(filtered,null,2));
await copyFile(CppRuntimeHeader,join(output,'mu_js_runtime.hpp'));
await copyFile(CsRuntimeSource,join(output,'MuJsRuntime.cs'));
const options={types:{_landscape:'int',_conf:'int'}};
await writeFile(join(output,'Model.cs'),ConvertClass(artifact,options));
await writeFile(join(output,'Model.hpp'),ConvertClass(artifact,{...options,target:'cpp'}));
let csNative=ConvertMethodSource('Native',structured.Native,{variants:['UCS','3D']})+'\n'+ConvertMethodSource('Conditional',structured.Conditional,{variants:['UCS','3D']});
let cppNative=ConvertMethodSource('Native',structured.Native,{target:'cpp',variants:['CPP','3D']})+'\n'+ConvertMethodSource('Conditional',structured.Conditional,{target:'cpp',variants:['CPP','3D']});
for(const name of ['Defaults','Pure']){
 csNative+='\n'+ConvertMethodSource(name,structured[name]);
 cppNative+='\n'+ConvertMethodSource(name,structured[name],{target:'cpp'});
}
assert.match(csNative,/return \(double\)_value/);
assert.match(cppNative,/static_cast<double>/);
assert.doesNotMatch(csNative,/static_cast/);
assert.doesNotMatch(cppNative,/return \(double\)_value/);
const className=artifact.metadata.className;
const calls=[...inputs.map(v=>`x.Sample_Measure(${v})`),...deltas.map(v=>`x.Sample_Step(${v})`),'x.value','y.value',...inputs.map(v=>`direct.Native(${v})`),...inputs.map(v=>`direct.Conditional(${v})`)];
calls.push('static_cast<double>(direct.Defaults())','static_cast<double>(direct.Defaults(9,4))','direct.Pure(8.5,3.25)');
await writeFile(join(output,'Runner.csproj'),'<Project Sdk="Microsoft.NET.Sdk"><PropertyGroup><OutputType>Exe</OutputType><TargetFramework>net10.0</TargetFramework></PropertyGroup></Project>');
await writeFile(join(output,'Program.cs'),`using System;\nclass Direct {${csNative}}\nclass Program {static void Main(){var x=new ${className}(0);var y=new ${className}(0);var direct=new Direct();\n${calls.map(c=>`Console.WriteLine(BitConverter.DoubleToUInt64Bits(${c.replace(/static_cast<double>\((.*)\)/, '$1')}).ToString("x16"));`).join('\n')}\n}}`);
await writeFile(join(output,'main.cpp'),`#include "Model.hpp"\n#include <iostream>\n#include <iomanip>\n#include <bit>\n#include <cstdint>\nstruct Direct {${cppNative}};\nint main(){${className} x(0),y(0);Direct direct;\n${calls.map(c=>`std::cout << std::hex << std::setw(16) << std::setfill('0') << std::bit_cast<std::uint64_t>(${c}) << "\\n";`).join('\n')}\n}`);
const run=(exe,args)=>execFileSync(exe,args,{cwd:output,encoding:'utf8',timeout:120000,windowsHide:true});
const sdk=run('dotnet',['--version']).trim();
await writeFile(join(output,'dotnet-build.log'),run('dotnet',['build','Runner.csproj','-c','Release','--nologo','-warnaserror:CS0162']));
const cs=run('dotnet',[join(output,'bin/Release/net10.0/Runner.dll')]);
if(process.platform!=='win32')throw Error('This runner currently requires Windows MSVC; other compiler adapters are not implemented.');
const vswhere=join(process.env['ProgramFiles(x86)'],'Microsoft Visual Studio/Installer/vswhere.exe');
const vs=run(vswhere,['-latest','-products','*','-requires','Microsoft.VisualStudio.Component.VC.Tools.x86.x64','-property','installationPath']).trim();
assert.ok(vs,'MSVC installation required');
const setup=join(vs,'VC/Auxiliary/Build/vcvars64.bat');
// Installer-derived path only; compile fixed filenames in the isolated build directory.
assert.doesNotMatch(setup,/["\r\n%]/);
await writeFile(join(output,'compile.cmd'),`@echo off\r\ncall "${setup}" >nul\r\nif errorlevel 1 exit /b 1\r\ncl /std:c++20 /EHsc /fp:strict /W4 /WX /we4702 /Fe:runner.exe main.cpp 2>&1\r\nexit /b %errorlevel%\r\n`);
const msvcLog=run(process.env.ComSpec??'cmd.exe',['/d','/c','compile.cmd']);
await writeFile(join(output,'msvc-build.log'),msvcLog);
const cpp=run(join(output,'runner.exe'),[]);
for(const [target,stdout] of [['cs',cs],['cpp',cpp]]){
 await writeFile(join(output,target+'-results.txt'),stdout);
 assert.deepEqual(stdout.trim().split(/\r?\n/),expected,target+' binary64 output must equal JavaScript');
}
await writeFile(join(output,'acceptance.json'),JSON.stringify({status:'passed',node:process.version,dotnet:sdk,msvc:msvcLog.match(/19\.\d+\.\d+/)?.[0]??'see msvc-build.log',platform:process.platform,architecture:process.arch,cppFlags:'/std:c++20 /EHsc /fp:strict /W4 /WX /we4702',observationsPerTarget:expected.length,targets:['JavaScript','C#','C++20']},null,2));
console.log(`annotated-v1 native acceptance passed: ${expected.length} binary64 observations per target; artifacts in ${output}`);
