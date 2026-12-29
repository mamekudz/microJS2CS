import { open, writeFile } from "node:fs/promises";
import { ByteLimit, EncryptBytes, DecryptBytes, PackageError } from "./index.mjs";
export { GenerateKey, ImportKey, EncryptBytes, DecryptBytes, InspectPackage, IsEncryptedPackage, PACKAGE_MIME_TYPE } from "./index.mjs";

async function ReadLimited(_path, _limit) {
    const handle = await open(_path, "r");
    try {
        const stat = await handle.stat();
        if (!stat.isFile() || stat.size > _limit) throw new PackageError("SIZE_LIMIT");
        const bytes = new Uint8Array(stat.size);
        let offset = 0;
        while (offset < bytes.length) {
            const { bytesRead } = await handle.read(bytes, offset, bytes.length - offset, offset);
            if (!bytesRead) throw new PackageError("FILE_CHANGED");
            offset += bytesRead;
        }
        const extra = await handle.read(new Uint8Array(1), 0, 1, offset);
        if (extra.bytesRead) throw new PackageError("FILE_CHANGED");
        return bytes;
    } finally { await handle.close(); }
}

/** Exclusive creation: never overwrite the input or an existing output. */
export async function EncryptFile(_input, _output, _options = {}) {
    const bytes = await ReadLimited(_input, ByteLimit(_options.maxBytes));
    try {
        const result = await EncryptBytes(bytes, _options);
        await writeFile(_output, result, { flag: "wx", mode: 0o600 });
        return { byteLength: result.length };
    } finally { bytes.fill(0); }
}

/** Explicitly requested plaintext output, unlike the in-memory browser loader. */
export async function DecryptFile(_input, _output, _options = {}) {
    const bytes = await ReadLimited(_input, ByteLimit(_options.maxBytes) + 60 + 4096 + 16);
    const result = await DecryptBytes(bytes, _options);
    try {
        await writeFile(_output, result.bytes, { flag: "wx", mode: 0o600 });
        return { metadata: result.metadata, byteLength: result.bytes.length };
    } finally { result.bytes.fill(0); }
}
