import type { Bytes, PackageKey } from './index.mjs';
import type { SiteConfig } from './service-worker.mjs';

export type SiteCompression = 'auto' | 'none';
export type SiteFile = { compression?: SiteCompression; name: string; contentType?: string } &
    ({ bytes: Bytes; path?: never } | { path: string | URL; bytes?: never });
export type SiteOptions = {
    project: string; version: string; outputDir: string; files: readonly SiteFile[]; maxBytes?: number; chunkBytes?: number; compression?: SiteCompression;
} & (
    { access: 'public-anonymous'; cacheBytes?: number; key?: never; keyId?: never } |
    { access: 'external'; key: PackageKey; keyId: string; cacheBytes?: 0 }
);
export interface SiteReport extends SiteConfig {
    plainBytes: number; storedBytes: number; chunks: number; compressedChunks: number; chunkBytes: number;
    version: string; files: number; cipherBytes: number; maxBytes: number; cacheBytes: number;
}
export function PackageSite(options: SiteOptions): Promise<SiteReport>;
