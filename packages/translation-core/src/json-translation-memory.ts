import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import type { TranslationMemory, TranslationMemoryKey } from "./translation-memory.js";

interface MemoryFile {
  version: 1;
  entries: Record<string, string>;
}

function keyOf(key: TranslationMemoryKey): string {
  return JSON.stringify([key.sourceLanguage ?? "auto", key.targetLanguage, key.source]);
}

export class JsonTranslationMemory implements TranslationMemory {
  private loaded = false;
  private readonly entries = new Map<string, string>();

  constructor(private readonly filePath: string) {}

  private async load(): Promise<void> {
    if (this.loaded) return;
    this.loaded = true;
    try {
      const parsed = JSON.parse(await readFile(this.filePath, "utf8")) as MemoryFile;
      if (parsed.version !== 1 || typeof parsed.entries !== "object") throw new Error("Unsupported translation memory format");
      for (const [key, value] of Object.entries(parsed.entries)) {
        if (typeof value === "string") this.entries.set(key, value);
      }
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if (code !== "ENOENT") throw error;
    }
  }

  async get(key: TranslationMemoryKey): Promise<string | undefined> {
    await this.load();
    return this.entries.get(keyOf(key));
  }

  async set(key: TranslationMemoryKey, target: string): Promise<void> {
    await this.load();
    this.entries.set(keyOf(key), target);
    await this.flush();
  }

  async flush(): Promise<void> {
    await mkdir(dirname(this.filePath), { recursive: true });
    const temporary = `${this.filePath}.tmp`;
    const data: MemoryFile = { version: 1, entries: Object.fromEntries(this.entries) };
    await writeFile(temporary, `${JSON.stringify(data, null, 2)}\n`, "utf8");
    await rename(temporary, this.filePath);
  }

  async size(): Promise<number> {
    await this.load();
    return this.entries.size;
  }
}
