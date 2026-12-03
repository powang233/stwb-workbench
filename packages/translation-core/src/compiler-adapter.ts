import {
  applyTranslations,
  getModelPayload,
  type FragmentTranslation,
  type TranslationFragment,
  type TranslationIr,
} from "@stwb/compiler-core";
import { translateBatched } from "./batching.js";
import type { TranslationMemory } from "./translation-memory.js";
import type {
  TranslationProvider,
  TranslationRequest,
  TranslationResult,
} from "./types.js";

export interface CompilerTranslationOptions {
  requestId: string;
  targetLanguage: string;
  sourceLanguage?: string;
  glossary?: Record<string, string>;
  signal?: AbortSignal;
  memory?: TranslationMemory;
}

export interface CompilerTranslationStats {
  fragments: number;
  uniqueTexts: number;
  memoryHits: number;
  providerTexts: number;
}

export interface CompilerTranslationResult {
  requestId: string;
  providerResult: TranslationResult;
  fragments: FragmentTranslation[];
  output: string;
  stats: CompilerTranslationStats;
}

function requestForTexts(texts: string[], options: CompilerTranslationOptions): TranslationRequest {
  const request: TranslationRequest = {
    requestId: options.requestId,
    targetLanguage: options.targetLanguage,
    texts,
  };
  if (options.sourceLanguage !== undefined) request.sourceLanguage = options.sourceLanguage;
  if (options.glossary !== undefined) request.glossary = options.glossary;
  if (options.signal !== undefined) request.signal = options.signal;
  return request;
}

export function createTranslationRequest(
  ir: TranslationIr,
  options: CompilerTranslationOptions,
): TranslationRequest {
  return requestForTexts(getModelPayload(ir).map((item) => item.source), options);
}

function uniqueSources(payload: TranslationFragment[]): string[] {
  return [...new Set(payload.map((item) => item.source))];
}

export async function translateCompilerIr(
  ir: TranslationIr,
  provider: TranslationProvider,
  options: CompilerTranslationOptions,
): Promise<CompilerTranslationResult> {
  const payload = getModelPayload(ir);
  const unique = uniqueSources(payload);
  const targets = new Map<string, string>();
  let memoryHits = 0;

  if (options.memory) {
    for (const source of unique) {
      const cached = await options.memory.get({
        ...(options.sourceLanguage !== undefined ? { sourceLanguage: options.sourceLanguage } : {}),
        targetLanguage: options.targetLanguage,
        source,
      });
      if (cached !== undefined) {
        targets.set(source, cached);
        memoryHits += 1;
      }
    }
  }

  const misses = unique.filter((source) => !targets.has(source));
  let providerResult: TranslationResult = {
    requestId: options.requestId,
    providerId: provider.id,
    translations: [],
    warnings: [],
  };

  if (misses.length > 0) {
    providerResult = await translateBatched(provider, requestForTexts(misses, options));
    if (providerResult.translations.length !== misses.length) {
      throw new Error(
        `Provider returned ${providerResult.translations.length} translations for ${misses.length} unique compiler texts`,
      );
    }
    for (let i = 0; i < misses.length; i += 1) {
      const source = misses[i]!;
      const target = providerResult.translations[i] ?? source;
      targets.set(source, target);
      if (options.memory) {
        await options.memory.set({
          ...(options.sourceLanguage !== undefined ? { sourceLanguage: options.sourceLanguage } : {}),
          targetLanguage: options.targetLanguage,
          source,
        }, target);
      }
    }
  }

  const fragments = payload.map((item): FragmentTranslation => ({
    fragmentId: item.id,
    target: targets.get(item.source) ?? item.source,
  }));

  return {
    requestId: options.requestId,
    providerResult,
    fragments,
    output: applyTranslations(ir, fragments),
    stats: {
      fragments: payload.length,
      uniqueTexts: unique.length,
      memoryHits,
      providerTexts: misses.length,
    },
  };
}
