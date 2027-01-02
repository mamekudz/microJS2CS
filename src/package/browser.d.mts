import type { Bytes, PackageKey, PackageMetadata, PackageInfo, DecryptedPackage } from './index.mjs';
export {PACKAGE_MIME_TYPE, IsEncryptedPackage, InspectPackage, DecryptBytes, ImportKey} from './index.mjs';
export interface LoadOptions {
    policy?: 'encrypted' | 'allow-plaintext'; key?: PackageKey;
    resolveKey?: (keyId: string, info: PackageInfo, context: {signal?: AbortSignal}) => PackageKey | undefined | Promise<PackageKey | undefined>;
    expectedSha256?: string; expected?: Partial<PackageMetadata>; maxBytes?: number; signal?: AbortSignal; fetchOptions?: RequestInit;
}
export interface PlaintextPackage {bytes: Uint8Array; encrypted: false; authenticated: false; metadata: null}
export function LoadBytes(source: string | URL | Response | Blob | Bytes, options?: LoadOptions): Promise<DecryptedPackage | PlaintextPackage>;
export function ReadResponseBytes(source: Response, maxBytes: number, signal?: AbortSignal): Promise<Uint8Array>;
