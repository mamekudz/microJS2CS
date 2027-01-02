import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
for(const name of ['wasm','collections','classes','compat','numeric','interop','language','core','extended','cycles','data','corrections']){
    execFileSync(process.execPath,[fileURLToPath(new URL('verify-rust-'+name+'.mjs',import.meta.url))],{stdio:'inherit',windowsHide:true});
}

execFileSync(process.execPath,[fileURLToPath(new URL("./verify-wasm-build.mjs",import.meta.url))],{stdio:"inherit",windowsHide:true});
