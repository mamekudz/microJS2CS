import {createRequire} from 'node:module';
import {readFileSync,writeFileSync,mkdirSync,copyFileSync} from 'node:fs';
import {dirname,join,resolve} from 'node:path';
import {execFileSync} from 'node:child_process';
const require=createRequire(import.meta.url),tsRoot=dirname(require.resolve('typescript/package.json'));
const metadata=JSON.parse(readFileSync(join(tsRoot,'package.json'),'utf8'));
const root=resolve('build/types-consumer');mkdirSync(root,{recursive:true});
copyFileSync(new URL('../test/fixtures/types-consumer.mts',import.meta.url),join(root,'consumer.mts'));
for(const [module,moduleResolution] of [['NodeNext','NodeNext'],['ESNext','Bundler']]){
    writeFileSync(join(root,'tsconfig.json'),JSON.stringify({compilerOptions:{strict:true,noEmit:true,target:'ES2022',module,moduleResolution,lib:['ES2022','DOM'],skipLibCheck:false},files:['consumer.mts']},null,2));
    execFileSync(process.execPath,[join(tsRoot,metadata.bin.tsc),'-p',join(root,'tsconfig.json')],{stdio:'inherit',windowsHide:true});
}
console.log(JSON.stringify({status:'passed',typescript:metadata.version,resolutions:['NodeNext','Bundler'],entryPoints:12,negativeChecks:(readFileSync(join(root,'consumer.mts'),'utf8').match(/@ts-expect-error/g)??[]).length}));
