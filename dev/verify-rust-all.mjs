import {execFileSync} from 'node:child_process';
for(const name of ['wasm','collections','classes','compat','numeric','interop','language','core','extended','cycles','data']){
    execFileSync(process.execPath,['dev/verify-rust-'+name+'.mjs'],{stdio:'inherit',windowsHide:true});
}
