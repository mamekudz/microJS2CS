import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { delimiter, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { API, ScriptTarget, ModuleKind } from 'typescript/sync';
import { createFileSystemWithLib } from 'typescript/fs';
import { CompileSource, CompileTypeScriptProject, PortableRuntimeSources } from 'gulp-mu-js2xxl/compiler';
import { modules, early, annotated } from '../test/fixtures/portable-state.mjs';

const base = resolve('build/compiler110');
mkdirSync(base, {recursive:true});
const root = mkdtempSync(join(base,'state-'));
const targets = ['python','go','kotlin'];
const names = ['Run','Run','Callbacks','Values','Fallback','Identity','Annotated'];

// Run the fixed fixtures as real ECMAScript modules, independently of our linker.
async function Reference(files) {
    const dir = mkdtempSync(join(root,'reference-'));
    const api = new API({runExternalCode:false});
    const snapshot = api.createSnapshot({
        fileSystem:createFileSystemWithLib(Object.entries(files).map(([name,text])=>['/input/'+name,text])),
        createPrograms:[{rootFiles:['/input/source.ts'],compilerOptions:{strict:true,target:ScriptTarget.ES2022,module:ModuleKind.ESNext,types:[]}}]
    });
    try {
        const program = snapshot.operation.createdPrograms[0];
        for (const file of Object.keys(files)) {
            const path = '/input/'+file;
            const source = program.getJavaScriptEmit([path]).outputFiles.get(path.replace('.ts','.js')).text;
            writeFileSync(join(dir,file.replace('.ts','.mjs')),source.replace(/(from|import) (['"])(\.\/\w+)\2/g,'$1 "$3.mjs"'));
        }
    } finally { snapshot.dispose(); api.close(); }
    return import(pathToFileURL(join(dir,'source.mjs')));
}

const reference = await Reference(modules);
await assert.rejects(Reference(early), ReferenceError);
const js = Function(annotated+';return Annotated;')();
const expected = names.map(name=>name==='Annotated'?js():reference[name]());
assert.deepEqual(expected,[1346,1357,4,8,2,7,8]);
const plain = CompileSource(annotated,{targets});
const env = process.env;
const java = join(env.MU_JAVA_HOME??env.JAVA_HOME,'bin',process.platform==='win32'?'java.exe':'java');
const kotlin = env.MU_KOTLIN_HOME;
for (const files of [modules,early]) {
    const failed = files===early;
    const project = CompileTypeScriptProject('source.ts',files,{targets});
    for (const [index,{target,methods}] of project.outputs.entries()) {
        const cwd = join(root,target+(failed?'-early':''));
        mkdirSync(cwd);
        const run = (exe,args) => execFileSync(exe,args,{cwd,encoding:'utf8',windowsHide:true,stdio:'pipe'}).trim();
        const code = [readFileSync(PortableRuntimeSources[target],'utf8'), ...[...plain.outputs[index].methods,...methods].map(m=>m.source)].join('\n\n');
        const calls = (failed?['Early']:names).map(name=>(target==='go'?'Mu_':'mu_')+name+'()');
        let execute;
        if(target==='python'){
            writeFileSync(join(cwd,'main.py'),code+'\n'+calls.map(c=>'print('+c+')').join('\n'));
            execute=()=>run(env.MU_PYTHON??'python',['main.py']);
        } else if(target==='go'){
            const native = args => env.MU_NATIVE_WSL ? run('wsl',['-d',env.MU_NATIVE_WSL,'--cd',cwd.replace(/^([A-Za-z]):/,(_,d)=>'/mnt/'+d.toLowerCase()).replaceAll('\\','/'),'--',...args]) : run(args[0],args.slice(1));
            writeFileSync(join(cwd,'main.go'),code.replace('package generated','package main\nimport "fmt"')+'\nfunc main(){\n'+calls.map(c=>'fmt.Println('+c+')').join('\n')+'\n}');
            native([env.MU_GO??'go','build','-o','probe','main.go']);
            execute=()=>native(['./probe']);
        } else {
            writeFileSync(join(cwd,'Main.kt'),code+'\nfun main(){\n'+calls.map(c=>'println('+c+')').join('\n')+'\n}');
            try {
                run(java,['-cp',join(kotlin,'lib','*'),'org.jetbrains.kotlin.cli.jvm.K2JVMCompiler','-kotlin-home',kotlin,'-jvm-target','17','-d','classes','Main.kt']);
            } catch(error) { console.error(error.stderr);throw error; }
            execute=()=>run(java,['-cp',['classes',join(kotlin,'lib','kotlin-stdlib.jar')].join(delimiter),'MainKt']);
        }
        if(failed) assert.throws(execute,error=>/uninitialized module binding/i.test(error.stderr));
        else assert.deepEqual(execute().split(/\r?\n/).map(Number),expected);
        console.log(target,failed?'cyclic early read rejected':'matched JS '+expected.join(','));
    }
}
