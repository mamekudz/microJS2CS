/** Supported output targets. Direct Kotlin/Python/Go currently implement the pure scalar profile. */
export type Target = 'cs' | 'cpp' | 'rust' | 'wasm' | 'java' | 'swift' | 'kotlin' | 'php' | 'python' | 'go';
export interface SourceMapping {
    generatedStart: number; generatedEnd: number; originalStart: number; originalEnd: number;
    line: number; column: number;
}
export interface AnnotatedSource {
    kind: 'mu.annotated-source'; schemaVersion: 1; sourceId: string;
    original: string; text: string; mappings: SourceMapping[];
}
export interface GeneratedSourceMapping {
    method: string; sourceId: string; precision: 'method';
    generatedStart: number; generatedEnd: number; generatedText: string; inputMappings: SourceMapping[];
}
export interface MethodSignature {
    returnType: string; parameters: {name: string; type: string; default?: string}[];
}
export interface ClassArtifact {
    preparedTarget?: "swift" | "php";
    swiftClass?: { source: string; bases: Record<string,string> };
    annotatedSource: string;
    metadata: {
        className: string; types?: Record<string, string>; fields?: string[];
        signatures?: Record<string, MethodSignature>; delegates?: Record<string, MethodSignature>;
        getters?: Record<string, string>; baseClasses?: string[]; usings?: string[];
    };
    sourceOrigins?: Record<string, AnnotatedSource>;
    staticBindings?: string[];
    plan?: {
        libraries?: string[];
        models?: Record<string, {modelInfo: {
            properties?: Record<string, {variants?: string[]}>;
            staticProperties?: Record<string, {variants?: string[]}>;
        }}>;
        dispatch?: Record<string, Record<string, {method: string}>>;
    };
}
/** Host expressions are trusted target-language source, not sandboxed input. */
export interface ConvertOptions {
    target?: import('./languages.mjs').TargetInput; types?: Record<string, string>; variants?: string[];
    static?: boolean; className?: string; usings?: string[];
    sourceMap?: GeneratedSourceMapping[]; legacyTypeComments?: string[];
    libraries?: Record<string, {methods?: Record<string, {body: {source: string}}>}>; targetMethods?: Record<string, string>;
    /** Bare names describe own methods. Use an exact dotted callee path for foreign calls. */
    methodSignatures?: Record<string, MethodSignature>;
    staticMembers?: string[]; instanceMethods?: string[]; staticTypes?: string[];
    referenceCompatibility?: boolean; referenceTypes?: string[] | Record<string, string>;
    referenceGlobals?: Record<string, string>; referenceFunctions?: Record<string, string>;
    referenceConstructors?: Record<string, string>; referenceClassFields?: Record<string, Record<string, string>>;
    rustCompatibility?: boolean; rustClosures?: boolean; rustDynamicValues?: boolean;
    rustTypes?: Record<string, string>; rustGlobals?: Record<string, string>;
    rustFunctions?: Record<string, string>; rustConstructors?: Record<string, string>;
    /** Known direct-Swift instance class factories emitted by ConvertClass. */
    swiftInstanceTypes?: string[];
    rustInstanceTypes?: string[]; rustRandom?: string;
    rustClassFields?: Record<string, Record<string, string>>;
    javaTypes?: Record<string, string>; javaGlobals?: Record<string, string>;
    javaFunctions?: Record<string, string>; javaConstructors?: Record<string, string>;
    javaClassFields?: Record<string, Record<string, string>>;
    rustInternal?: boolean; rustValueName?: string; rustExportName?: string; rustReceiver?: boolean;
    javaInternal?: boolean; javaValueName?: string; javaExportName?: string; javaReceiver?: boolean;
    referenceInternal?: boolean; referenceValueName?: string; referenceExportName?: string; referenceReceiver?: boolean;
}
export function ConvertMethod(name: string, method: Function): string;
export function ConvertMethodSource(name: string, source: string | AnnotatedSource, options?: ConvertOptions): string;
export function ConvertClass(artifact: ClassArtifact, options?: ConvertOptions): string;
export function SelectSource(source: string, variants?: string[]): {source: string; raw: Map<string, string>};
export const CppRuntimeHeader: URL;
export const CsRuntimeSource: URL;
export const RustRuntimeSource: URL;
export const JavaRuntimeSource: URL;

/** Companion runtime for direct Swift values, raw UTF16, acyclic collections, classes and closures. */
export const SwiftRuntimeSource: URL;

export * from "./xxl2js.mjs";
