import type {ScriptInput, TargetInput} from '../languages.mjs';
import type {Target} from '../index.mjs';
export type SourceLanguage = 'javascript' | 'typescript';
export interface CompilerOptions {language?: ScriptInput; targets?: readonly TargetInput[]; sourceId?: string;}
export interface Compilation {
    schemaVersion: 1; sourceId: string; language: SourceLanguage;
    analysis: {locationBasis?: 'linked-source'; methods: {name: string; result: {text: string; lowered: string}; parameters: string[]; optionalParameters?: number[]; start: number; end: number}[]; declarations: {name: string; text: string; lowered?: string; kind?: string; start: number; end: number}[]};
    outputs: {target: Target; kind: 'method-fragments'; methods: {name: string; source: string}[]}[];
}
export const PortableRuntimeSources: Readonly<Record<'php' | 'python' | 'kotlin' | 'go', URL>>;
export function CompileSource(source: string, options?: CompilerOptions): Compilation;
/** In-memory TypeScript entry; named scalar function imports support a bounded, declaration-only module profile. */
export function CompileTypeScriptProject(entry: 'source.ts', files: Record<string,string>, options?: Omit<CompilerOptions,'sourceId' | 'language'>): Compilation;
export function CompileBatch(inputs: {sourceId: string; source: string; language?: ScriptInput}[], options?: CompilerOptions): Compilation[];

export * from "../xxl2js.mjs";
