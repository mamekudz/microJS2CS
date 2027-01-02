import type { AnnotatedSource, ClassArtifact, ConvertOptions } from './index.mjs';

export type WasmKind = 'function' | 'table' | 'memory' | 'global' | 'tag';
export interface WasmExport { name: string; kind: WasmKind }
export interface WasmImport extends WasmExport { module: string }
export interface WasmPolicy {
    /** Default 64 MiB. */
    maxBytes?: number;
    requiredExports?: readonly string[];
    /** Omit to report all exports without restricting their names. */
    allowedExports?: readonly string[];
    /** Default empty. Every import must be explicitly permitted. */
    allowedImports?: readonly WasmImport[];
}
export interface WasmInspection {
    bytes: number; sha256: string; imports: WasmImport[]; exports: WasmExport[];
}
export interface WasmCompileOptions extends WasmPolicy {
    rustc?: string;
    optimization?: 0 | 1 | 2 | 3 | 's' | 'z';
    timeoutMs?: number;
}
export interface WasmBuildOptions extends WasmCompileOptions {
    options?: ConvertOptions;
    methods?: readonly { name: string; source: string | AnnotatedSource; options?: ConvertOptions }[];
    classes?: readonly ClassArtifact[];
    /** Trusted Rust items inserted before the generated definitions. */
    hostSource?: string;
    /** Include the bundled runtime by default. */
    runtime?: boolean;
}
export interface WasmBuildReport extends WasmInspection {
    schema: 1; converter: string; compiler: string; target: 'wasm32-unknown-unknown';
    optimization: NonNullable<WasmCompileOptions['optimization']>;
    sourceSha256: string; runtimeSha256: string;
}
export interface WasmBuildResult { bytes: Uint8Array; report: WasmBuildReport }
export function InspectWasm(bytes: Uint8Array, policy?: WasmPolicy): WasmInspection;
export function CompileWasm(source: string, options?: WasmCompileOptions): Promise<WasmBuildResult>;
export function BuildWasm(options: WasmBuildOptions): Promise<WasmBuildResult>;
