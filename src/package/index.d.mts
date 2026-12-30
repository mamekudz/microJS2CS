export type Bytes = ArrayBuffer | ArrayBufferView;
export type PackageKey = Bytes | CryptoKey;
export interface PackageMetadata {keyId: string; packageId: string; release: string; contentType: string}
export interface ByteOptions {maxBytes?: number}
export interface EncryptOptions extends ByteOptions {key: PackageKey; metadata: PackageMetadata}
export interface DecryptOptions extends ByteOptions {key: PackageKey; expected?: Partial<PackageMetadata>}
export interface PackageInfo {
    readonly authenticated: false; readonly version: 1; readonly algorithm: 'HKDF-SHA256+A256GCM';
    readonly metadata: Readonly<PackageMetadata>; readonly byteLength: number;
}
export interface DecryptedPackage {bytes: Uint8Array; encrypted: true; authenticated: true; metadata: PackageMetadata}
export class PackageError extends Error {constructor(code: string); code: string}
export const PACKAGE_MIME_TYPE: 'application/vnd.mu-js2xxl.encrypted';
export const PACKAGE_VERSION: 1;
export const DEFAULT_MAX_BYTES: number;
export function ByteView(value: Bytes): Uint8Array;
export function ByteLimit(value?: number): number;
export function GenerateKey(): Uint8Array;
export function ImportKey(bytes: Bytes): Promise<CryptoKey>;
export function IsEncryptedPackage(bytes: Bytes): boolean;
export function InspectPackage(bytes: Bytes, options?: ByteOptions): PackageInfo;
export function EncryptBytes(bytes: Bytes, options: EncryptOptions): Promise<Uint8Array>;
export function DecryptBytes(bytes: Bytes, options: DecryptOptions): Promise<DecryptedPackage>;
