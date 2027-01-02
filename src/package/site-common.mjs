import { PackageError } from './index.mjs';

export const digestPattern = /^[a-f0-9]{64}$/;
export function requireSite(condition, code = 'INVALID_SITE') {
    if (!condition) throw new PackageError(code);
}
export function checkName(name) {
    requireSite(typeof name === 'string' && name.length <= 256 &&
        !/[\x00-\x1f\x7f\\%?#:]/.test(name) &&
        name.split('/').every(part => part && !part.startsWith('.') && part !== '__proto__') &&
        !/\.(?:map|rs|docx|env|pem|key|pfx|p12|tgz|zip)$/i.test(name), 'INVALID_SITE_PATH');
}
export function checkConfig(config) {
    requireSite(typeof config.release === 'string' && /^[a-zA-Z0-9_-][a-zA-Z0-9._-]{0,199}$/.test(config.release));
    requireSite(typeof config.project === 'string' && config.project.trim() && config.project.length <= 128);
    requireSite(['public-anonymous','external'].includes(config.access));
    requireSite(digestPattern.test(config.manifestSha256));
}

export function checkChunkBytes(size) {
    requireSite(Number.isSafeInteger(size) && size >= 65536 && size <= 16*1024*1024, 'INVALID_CHUNK_SIZE');
}

// Bind the logical position and encoding to the existing authenticated envelope.
export function chunkMetadata(entry, index, part) {
    const {release} = entry.metadata;
    return {...entry.metadata, release:[release,index,entry.bytes,part.bytes,part.encoding].join(':')};
}

export function sourceMetadata(entry,index,part,flat,sourceRelease,access) {
    if (!sourceRelease) return flat ? entry.metadata : chunkMetadata(entry,index,part);
    const metadata={...entry.metadata,release:sourceRelease};
    if (access==='public-anonymous') metadata.keyId='public-'+sourceRelease;
    return flat ? metadata : chunkMetadata({...entry,metadata},index,part);
}
