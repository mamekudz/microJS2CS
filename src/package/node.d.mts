import type { EncryptOptions, DecryptOptions, PackageMetadata } from './index.mjs';
export {GenerateKey, ImportKey, EncryptBytes, DecryptBytes, InspectPackage, IsEncryptedPackage, PACKAGE_MIME_TYPE} from './index.mjs';
export function EncryptFile(input: string | URL | Uint8Array, output: string | URL | Uint8Array, options: EncryptOptions): Promise<{byteLength: number}>;
export function DecryptFile(input: string | URL | Uint8Array, output: string | URL | Uint8Array, options: DecryptOptions): Promise<{metadata: PackageMetadata; byteLength: number}>;
