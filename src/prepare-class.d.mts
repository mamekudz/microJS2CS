import type { ClassArtifact } from './index.mjs';
export interface PrepareClassOptions {
    types?: Record<string, string>; fields?: string[]; bases?: Record<string, string>;
}
export function PrepareClassArtifact(source: string, options?: PrepareClassOptions): ClassArtifact;
