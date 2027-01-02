import type { PackageKey } from './index.mjs';
export interface DeliveryOptions {
    retries?: number; retryDelayMs?: number; concurrency?: number; persistentBytes?: number;
}
export interface DeliveryProgress {
    release: string; name: string; source: 'network' | 'persistent';
    bytes: number; storedBytes: number; transferred: number; retries: number; elapsedMs: number;
}
export interface SiteConfig extends DeliveryOptions {
    project: string; release: string; manifestSha256: string;
    access: 'public-anonymous' | 'external'; maxBytes?: number; cacheBytes?: number;
}
export interface WorkerOptions extends SiteConfig {
    resolveKey?: (keyId: string, context: {project:string; release:string; packageId:string}) =>
        PackageKey | undefined | Promise<PackageKey | undefined>;
    onProgress?: (event: DeliveryProgress) => void;
    fetch?: (url:URL, init:RequestInit) => Promise<Response>;
}
export function CreateSiteHandler(options: WorkerOptions & {baseURL:string|URL}):
    (request:Request) => Promise<Response> | undefined;
export function InstallSiteWorker(options: WorkerOptions): void;
export function RegisterSite(baseURL:string|URL,release:string): Promise<URL>;
export function WatchSiteUpdates(current:string|URL, notify:(event:{release:string;restart:URL})=>void):()=>void;
export interface PreloadProgress {
    name:string; loaded:number; total:number; completed:number; files:number; bytes:number;
}
export function PreloadSite(indexURL:string|URL,names:readonly string[],options?:{
    signal?:AbortSignal; concurrency?:number; respectSaveData?:boolean; onProgress?:(event:PreloadProgress)=>void;
}):Promise<{completed:number;bytes:number;skipped:boolean;elapsedMs:number}>;
