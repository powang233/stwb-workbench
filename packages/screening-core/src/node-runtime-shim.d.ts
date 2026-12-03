declare module "node:fs/promises" {
  export function readFile(path: string, encoding?: string): Promise<any>;
  export function writeFile(path: string, data: string | Uint8Array, encoding?: string): Promise<void>;
}
declare module "node:path" {
  export function basename(path: string): string;
}
declare const process: {
  argv: string[];
  env: Record<string,string|undefined>;
  exit(code?: number): never;
  memoryUsage(): { heapUsed: number; heapTotal: number; rss: number; external: number; arrayBuffers: number };
};
