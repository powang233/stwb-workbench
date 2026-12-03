export interface TranslationMemoryKey {
  sourceLanguage?: string;
  targetLanguage: string;
  source: string;
}

export interface TranslationMemory {
  get(key: TranslationMemoryKey): string | undefined | Promise<string | undefined>;
  set(key: TranslationMemoryKey, target: string): void | Promise<void>;
}

function memoryKey(key: TranslationMemoryKey): string {
  return JSON.stringify([key.sourceLanguage ?? "auto", key.targetLanguage, key.source]);
}

export class InMemoryTranslationMemory implements TranslationMemory {
  private readonly entries = new Map<string, string>();

  get(key: TranslationMemoryKey): string | undefined {
    return this.entries.get(memoryKey(key));
  }

  set(key: TranslationMemoryKey, target: string): void {
    this.entries.set(memoryKey(key), target);
  }

  get size(): number {
    return this.entries.size;
  }
}
