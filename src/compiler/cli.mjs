#!/usr/bin/env node
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {CompileSource} from './index.mjs';

try {
    const args=process.argv.slice(2);
    if(args.length!==6 || args[0]!=='--input' || args[2]!=='--targets' || args[4]!=='--output')throw new Error('Usage: mu-js2xxl --input file.ts --targets python,kotlin,go,php --output result.json (new output file only)');
    const input=resolve(args[1]),output=resolve(args[5]);
    if(existsSync(output))throw new Error('Output already exists: '+output);
    const language=/\.(?:ts|mts|cts)$/i.test(input)?'typescript':'javascript';
    const result=CompileSource(readFileSync(input,'utf8'),{language,sourceId:args[1],targets:args[3].split(',')});
    mkdirSync(dirname(output),{recursive:true});
    writeFileSync(output,JSON.stringify(result,null,2)+'\n',{flag:'wx'});
}catch(error){console.error((error.code?error.code+': ':'')+error.message);process.exitCode=1;}
