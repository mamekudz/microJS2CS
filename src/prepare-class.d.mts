import type { ClassArtifact } from './index.mjs';
export interface PrepareClassOptions {
    /** Preserve native class members for direct Swift or PHP lowering. */
    target?: import('./languages.mjs').ExtendedClassInput;
    types?: Record<string, string>; fields?: string[]; bases?: Record<string, string>;
}
export function PrepareClassArtifact(source: string, options?: PrepareClassOptions): ClassArtifact;
