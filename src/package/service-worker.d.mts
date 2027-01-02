import type { PackageKey } from './index.mjs';
export interface SiteConfig {
    project: string; release: string; manifestSha256: string;
    access: 'public-anonymous' | 'external'; maxBytes?: number; cacheBytes?: number;
}
export interface WorkerOptions extends SiteConfig {
    resolveKey?: (keyId: string, context: {project:string; release:string; packageId:string}) =>
        PackageKey | undefined | Promise<PackageKey | undefined>;
    fetch?: (url:URL, init:RequestInit) => Promise<Response>;
}
export function CreateSiteHandler(options: WorkerOptions & {baseURL:string|URL}):
    (request:Request) => Promise<Response> | undefined;
export function InstallSiteWorker(options: WorkerOptions): void;
export function RegisterSite(baseURL:string|URL,release:string): Promise<URL>;
