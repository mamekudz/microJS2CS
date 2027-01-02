import {ConvertProject} from 'gulp-mu-js2xxl';
import {PortableRuntimeSources} from 'gulp-mu-js2xxl/compiler';
import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync,mkdirSync,mkdtempSync,copyFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import assert from 'node:assert/strict';
import {SwiftRuntimeSource,ConvertMethodSource} from 'gulp-mu-js2xxl';

const root=resolve('build/compiler190');
mkdirSync(root,{recursive:true});
const cwd=mkdtempSync(join(root,'links-'));
const write=(name,body)=>writeFileSync(join(cwd,name),body);
const run=(exe,args)=>execFileSync(exe,args,{cwd,windowsHide:true,encoding:'utf8',timeout:150000}).trim();
const targets=['php','swift'];
const files={
    'use.ts':'import { Reader } from "./reader.js";\nexport class User { Echo(x:number):number { return new Reader().Read(x); }}',
    'reader.ts':'export class Reader { Read(x:number):number {return x*2;} }'
};
const methods={
    'use.js':'import { Twice } from "./math.js"; export function AddOne(/*#double*/x)/*#double*/ {return Twice(x)+1;}',
    'math.js':'export function Twice(/*#double*/x)/*#double*/ {return x*2;}'
};
const classes=await ConvertProject({files,language:'ts',via:'ts',targets});
const funcs=await ConvertProject({files:methods,language:'js',targets});
const program=i=>[...classes.outputs[i].classes,...funcs.outputs[i].methods].map(m=>m.source).join('\n');
write('main.php',readFileSync(PortableRuntimeSources.php,'utf8')+'\n'+program(0)+'\necho json_encode([(new MuClass_User())->mu_Echo(3.5),mu_AddOne(3.5)]);');
assert.deepEqual(JSON.parse(run(process.env.MU_PHP??'php',['-n','main.php'])),[7,8]);
console.log('PHP linked class and function passed');
copyFileSync(SwiftRuntimeSource,join(cwd,'MuScalar.swift'));
const probe=ConvertMethodSource('Probe','function()/*#double*/{return new User().Echo(3.5);}',{
    target:'swift',swiftInstanceTypes:['User','Reader']
});
write('main.swift',program(1)+'\n'+probe+'\nprint(try mu_ProbeThrowing(),try mu_AddOneThrowing(3.5))');
const wsl=process.env.MU_NATIVE_WSL;
const swift=(exe,args)=>wsl?run('wsl',['-d',wsl,'--cd','/mnt/'+cwd[0].toLowerCase()+cwd.slice(2).replaceAll('\\','/'),'--',exe,...args]):run(exe,args);
swift(process.env.MU_SWIFTC??'swiftc',['MuScalar.swift','main.swift','-o','links']);
assert.equal(swift('./links',[]),'7.0 8.0');
console.log('Swift linked class and function passed');
