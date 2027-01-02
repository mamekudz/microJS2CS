import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdirSync, mkdtempSync, writeFileSync} from 'node:fs';
import {join, resolve, delimiter} from 'node:path';
import {ConvertProject} from 'gulp-mu-js2xxl';

const source = `public static class Numbers {
public static int Add(int x,int y)=>x+y;
public static uint Mul(uint x,uint y)=>x*y;
public static int Sub(int x,int y)=>x-y;
public static uint Shift(uint x,int n)=>x>>n;
public static bool Less(uint x,uint y)=>x<y;

public static int SignedShift(int x,int n)=>x>>n;
public static uint Flip(uint x)=>~x;
public static uint Left(uint x,int n)=>x<<n;
public static uint Echo(uint x)=>x;
}`;
const calls = ['Add(2147483647,1)','Sub(-2147483648,1)','Mul(4294967295u,4294967295u)',
    'Mul(2147483649u,4294967295u)','Shift(4294967295u,33)','Less(4294967295u,0u)',
    'SignedShift(-2147483648,31)','Flip(0u)','Left(1u,-1)','Echo(4294967295u)'];
const root = resolve('build/compiler190');
mkdirSync(root,{recursive:true});
const cwd=mkdtempSync(join(root,'int-'));
const write=(file,s)=>writeFileSync(join(cwd,file),s);
const run=(exe,args)=>execFileSync(exe,args,{cwd,encoding:'utf8',windowsHide:true,timeout:150000});
const lines=s=>s.trim().toLowerCase().split(/\r?\n/);
write('Check.csproj','<Project Sdk="Microsoft.NET.Sdk"><PropertyGroup><OutputType>Exe</OutputType><TargetFramework>net8.0</TargetFramework></PropertyGroup></Project>');
write('Program.cs',calls.map(c=>'System.Console.WriteLine(Numbers.'+c+');').join('\n')+'\n'+source);
run('dotnet',['build','Check.csproj','--nologo']);
const expected=lines(run('dotnet',['bin/Debug/net8.0/Check.dll']));
const targets=['php','python','go','kotlin'];
const {outputs}=await ConvertProject({source,targets});
assert.deepEqual((await ConvertProject({source,targets,via:'ts'})).outputs,outputs);
for(const {target,methods} of outputs) {
    const code=methods.map(m=>m.source).join('\n\n');
    const invoke=calls.map(c=>(target==='go'?'Mu_':'mu_')+(target==='kotlin'?c.replaceAll('-2147483648','Int.MIN_VALUE'):c.replace(/(\d)u/g,'$1')));
    let actual;
    if(target==='php'){
        write('main.php','<?php\n'+code+'\n'+invoke.map(c=>'echo json_encode('+c+'), PHP_EOL;').join('\n'));
        actual=run(process.env.MU_PHP??'php',['-n','main.php']);
    }else if(target==='python'){
        write('main.py',code+'\n'+invoke.map(c=>'print('+c+')').join('\n'));
        actual=run(process.env.MU_PYTHON??'python',['main.py']);
    }else if(target==='go'){
        write('main.go','package main\nimport "fmt"\n'+code+'\nfunc main(){\n'+invoke.map(c=>'fmt.Println('+c+')').join('\n')+'\n}');
        const wsl=process.env.MU_NATIVE_WSL,go=process.env.MU_GO??'go';
        actual=wsl?run('wsl',['-d',wsl,'--cd','/mnt/'+cwd[0].toLowerCase()+cwd.slice(2).replaceAll('\\','/'),'--',go,'run','main.go']):run(go,['run','main.go']);
    }else{
        write('Main.kt',code+'\nfun main(){\n'+invoke.map(c=>'println('+c+')').join('\n')+'\n}');
        const home=process.env.MU_KOTLIN_HOME,java=join(process.env.MU_JAVA_HOME,'bin','java');
        run(java,['-cp',join(home,'lib','*'),'org.jetbrains.kotlin.cli.jvm.K2JVMCompiler','-kotlin-home',home,'-jvm-target','17','-d','classes','Main.kt']);
        actual=run(java,['-cp',['classes',join(home,'lib','kotlin-stdlib.jar')].join(delimiter),'MainKt']);
    }
    assert.deepEqual(lines(actual),expected);
    console.log(target,expected.length,'integer results match .NET');
}
