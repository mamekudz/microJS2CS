import type { AnnotatedSource, ClassArtifact, ConvertOptions } from './index.mjs';
export interface BindingManifest {
    methods?: Record<string, string | AnnotatedSource>;
    classes?: ClassArtifact[];
    options?: Omit<ConvertOptions, 'target' | 'referenceCompatibility' | 'rustCompatibility' | 'rustInternal' | 'rustValueName' | 'rustExportName' | 'rustReceiver' | 'javaInternal' | 'javaValueName' | 'javaExportName' | 'javaReceiver'>;
}
export function GenerateJvmBindings(manifest?: BindingManifest & {className?: string; packageName?: string}): {
    className: string; javaSource: string; kotlinSource: string; runtimeSource: URL; runtimeJavaSource: string;
};
export function GeneratePythonBindings(manifest?: BindingManifest): {
    rustSource: string; pythonSource: string; abiVersion: 1;
};
