import type { CSharpInput, ScriptInput, TargetInput } from './languages.mjs';
import type { Target } from './index.mjs';

export type BridgeLanguage = 'javascript' | 'typescript';
export type ProjectLanguage = 'csharp' | BridgeLanguage;
export type ProjectLanguageInput = ScriptInput | CSharpInput;
export interface NativeDeclaration { name: string; type: string }
export interface XXL2JSResult {
    project?: ProjectMetadata;
    inputLanguage: ProjectLanguage;
    declarations: readonly (NativeDeclaration & {native?:string})[];
    outputs: readonly {target: BridgeLanguage; code: string; extension?: string}[];
}
export type ProjectFrontend = (source: string, options: {
    language: ProjectLanguage; fileName: string; targets: BridgeLanguage[];
}) => XXL2JSResult;
export interface ProjectOptions {
    sourceId?: string;
    via?: ScriptInput;
    targets?: readonly TargetInput[];
    frontend?: ProjectFrontend;
    projectFrontend?: (request:ProjectFrontendRequest)=>XXL2JSResult | Promise<XXL2JSResult>;
}
export interface SourcePosition { line: number; column: number }
export interface ProjectSignature {
    parameters: NativeDeclaration[];
    result?: string;
}
export type ProjectMember = {name: string; kind: 'field'; type: string} |
    ({name: string; kind: 'constructor' | 'method' | 'get' | 'set'} & ProjectSignature);
export type ProjectSymbol = {
    sourceId:string; id:string; references:string[]; dependencies:string[];
    mappings:(SourcePosition & OriginalSpan & {offset:number})[];
    name: string; start: number; end: number; original?: SourcePosition;
} & (({kind: 'function'} & ProjectSignature) | {kind: 'class'; members: ProjectMember[]});
export interface ProjectContract {
    kind: 'mu.xxl2js'; schemaVersion: 1;
    sourceId: string; language: ProjectLanguage; via: BridgeLanguage;
    javascript: string; declarations: (NativeDeclaration & {native:string; descriptor:NativeType})[]; symbols: ProjectSymbol[];
}
export interface ProjectFragment {name: string; source: string}
export interface ProjectResult {
    contract: ProjectContract;
    outputs: {target: Target; methods: ProjectFragment[]; classes: ProjectFragment[]}[];
}
export class ProjectDiagnostic extends SyntaxError {
    readonly code: string; readonly sourceId: string; readonly via: BridgeLanguage;
    readonly stage: 'input' | 'link' | 'frontend' | 'handoff' | 'backend';
    readonly target?: Target; readonly symbol?: string;
    readonly line?: number; readonly column?: number;
    readonly locationBasis?: 'frontend' | 'declaration' | 'expression';
    readonly start?:number; readonly end?:number;
}
export interface NativeEnum { underlying: 'int'|'uint'; values: Record<string,number> }
export type NativeType =
    | {kind:'named'; name:string}
    | ({kind:'enum'; name:string} & NativeEnum)
    | {kind:'array'|'nullable'; element:NativeType}
    | {kind:'collection'|'generic'; name:string; arguments:NativeType[]};
export function DescribeNativeType(text:string, enums?:Record<string,NativeEnum>):NativeType;
export interface OriginalSpan {sourceId:string; start:number; end:number}
export interface ProjectMetadata {
    schemaVersion:1;
    enums?:Record<string,NativeEnum>;
    symbols:readonly {
        id:string; name:string; location:OriginalSpan;
        mappings?:readonly (OriginalSpan & {offset:number})[];
    }[];
}
export type ProjectSource = {source:string; files?:never} | {files:Record<string,string>; source?:never};
export interface ProjectFrontendRequest {
    files:Record<string,string>; language:ProjectLanguage; targets:BridgeLanguage[];
    registry:typeof import('./languages.mjs').FrontendLanguages;
}
export interface ProjectAnalysis {
    compatible:boolean; contract?:ProjectContract;
    targets:{target:Target; compatible:boolean; diagnostics:ProjectDiagnostic[]}[];
}
export type ConvertProjectOptions = ProjectOptions & ProjectSource & {language?: ProjectLanguageInput};
/** Compatibility with the generators, without running target toolchains. */
export function AnalyzeProject(options:ConvertProjectOptions):Promise<ProjectAnalysis>;
export function ConvertProject(options:ConvertProjectOptions):Promise<ProjectResult>;
export function CompileXXL2JS(input: XXL2JSResult, options?: ProjectOptions & {
    source?:string; files?:Record<string,string>;
}): Promise<ProjectResult>;
