import type { CSharpInput, ScriptInput, TargetInput } from './languages.mjs';
import type { Target } from './index.mjs';

export type BridgeLanguage = 'javascript' | 'typescript';
export type ProjectLanguage = 'csharp' | BridgeLanguage;
export type ProjectLanguageInput = ScriptInput | CSharpInput;
export interface NativeDeclaration { name: string; type: string }
export interface XXL2JSResult {
    inputLanguage: ProjectLanguage;
    declarations: readonly NativeDeclaration[];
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
}
export interface SourcePosition { line: number; column: number }
export interface ProjectSignature {
    parameters: NativeDeclaration[];
    result?: string;
}
export type ProjectMember = {name: string; kind: 'field'; type: string} |
    ({name: string; kind: 'constructor' | 'method' | 'get' | 'set'} & ProjectSignature);
export type ProjectSymbol = {
    name: string; start: number; end: number; original?: SourcePosition;
} & (({kind: 'function'} & ProjectSignature) | {kind: 'class'; members: ProjectMember[]});
export interface ProjectContract {
    kind: 'mu.xxl2js'; schemaVersion: 1;
    sourceId: string; language: ProjectLanguage; via: BridgeLanguage;
    javascript: string; declarations: NativeDeclaration[]; symbols: ProjectSymbol[];
}
export interface ProjectFragment {name: string; source: string}
export interface ProjectResult {
    contract: ProjectContract;
    outputs: {target: Target; methods: ProjectFragment[]; classes: ProjectFragment[]}[];
}
export class ProjectDiagnostic extends SyntaxError {
    readonly code: string; readonly sourceId: string; readonly via: BridgeLanguage;
    readonly stage: 'input' | 'frontend' | 'handoff' | 'backend';
    readonly target?: Target; readonly symbol?: string;
    readonly line?: number; readonly column?: number;
    readonly locationBasis?: 'frontend' | 'declaration';
}
export function ConvertProject(options: ProjectOptions & {
    source: string; language?: ProjectLanguageInput;
}): Promise<ProjectResult>;
export function CompileXXL2JS(input: XXL2JSResult, options?: ProjectOptions & {
    /** Supply the original source for declaration diagnostics. */
    source?: string;
}): Promise<ProjectResult>;
