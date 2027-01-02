import type {Target} from './index.mjs';
type CaseVariants<S extends string> = S extends `${infer C}${infer Rest}`
    ? `${Lowercase<C> | Uppercase<C>}${CaseVariants<Rest>}` : '';
export type ScriptInput = CaseVariants<'javascript'|'js'|'mjs'|'cjs'|'ecmascript'|'.js'|'.mjs'|'.cjs'|
    'typescript'|'ts'|'mts'|'cts'|'.ts'|'.mts'|'.cts'>;
export type CSharpInput = CaseVariants<'csharp'|'cs'|'c#'|'c-sharp'|'.cs'>;
export type WasmInput = CaseVariants<'webassembly'|'wasm'|'.wasm'>;
export type ExtendedClassInput = CaseVariants<'swift'|'swiftlang'|'.swift'|'php'|'php8'|'.php'>;
export type TargetInput = CSharpInput | WasmInput | ExtendedClassInput | CaseVariants<Target |
    'c++'|'cc'|'cxx'|'cplusplus'|'.cpp'|'.cc'|'.cxx'|'.hpp'|'rs'|'rustlang'|'.rs'|'.java'|
    'kt'|'kts'|'.kt'|'.kts'|'py'|'py3'|'python3'|'.py'|'golang'|'.go'>;
export function ResolveTarget(value: string): Target;
export function ResolveTargets(values: readonly string[]): Target[];
export interface LanguageDefinition {readonly id:string; readonly name:string; readonly aliases:readonly string[]; readonly extensions:readonly string[]; readonly tag:string;}
export const LanguageRegistry: readonly LanguageDefinition[];
export function ResolveLanguage(value:string):LanguageDefinition;
export function LanguageVariants(options:{language:string;profile?:'browser'|'unity';artifact?:WasmInput;tags?:string[]}):string[];

export const FrontendLanguages: Readonly<{ schemaVersion: 1; languages: readonly LanguageDefinition[] }>;
export function ResolveFrontendLanguage(value: string): 'csharp'|'javascript'|'typescript';
