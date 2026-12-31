import type {Target} from '../index.mjs';
export type SourceLanguage = 'javascript' | 'typescript';
export interface CompilerOptions {language?: SourceLanguage; targets?: Target[]; sourceId?: string;}
export interface Compilation {
    schemaVersion: 1; sourceId: string; language: SourceLanguage;
    analysis: {methods: {name: string; result: {text: string; lowered: string}; start: number; end: number}[]; declarations: {name: string; text: string; lowered?: string; kind?: string; start: number; end: number}[]};
    outputs: {target: Target; kind: 'method-fragments'; methods: {name: string; source: string}[]}[];
}
export const PortableRuntimeSources: Readonly<Record<'python' | 'kotlin' | 'go', URL>>;
export function CompileSource(source: string, options?: CompilerOptions): Compilation;
export function CompileBatch(inputs: {sourceId: string; source: string; language?: SourceLanguage}[], options?: CompilerOptions): Compilation[];
