export interface LanguageDefinition {readonly id:string; readonly name:string; readonly aliases:readonly string[]; readonly extensions:readonly string[]; readonly tag:string;}
export const LanguageRegistry: readonly LanguageDefinition[];
export function ResolveLanguage(value:string):LanguageDefinition;
export function LanguageVariants(options:{language:string;profile?:'browser'|'unity';artifact?:'webassembly'|'wasm';tags?:string[]}):string[];
