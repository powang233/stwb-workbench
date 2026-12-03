import { describe, expect, it } from "vitest";
import { buildTranslationIr, getModelPayload, parseRenpy } from "@stwb/compiler-core";
import {
  InMemoryTranslationMemory,
  translateCompilerIr,
  type TranslationProvider,
} from "../src/index.js";

function testProvider(calls: string[][]): TranslationProvider {
  return {
    id: "batch-test",
    displayName: "Batch Test",
    kind: "MODEL",
    stability: "OFFICIAL",
    capabilities: {
      batching: true,
      streaming: false,
      languageDetection: false,
      glossary: false,
      structuredOutput: true,
      maxBatchItems: 2,
      maxCharactersPerRequest: 12,
      maxConcurrency: 1,
      supportsCancellation: true,
    },
    probe: async () => ({ health: "READY", latencyMs: 1, message: "ok" }),
    translate: async (request) => {
      calls.push([...request.texts]);
      return {
        requestId: request.requestId,
        providerId: "batch-test",
        translations: request.texts.map((text) => `中:${text}`),
        warnings: [],
      };
    },
  };
}

describe("compiler optimization", () => {
  it("uses stable fragment IDs across recompilation", () => {
    const source = 'e "Hello"\ne "World"\n';
    const first = getModelPayload(buildTranslationIr(parseRenpy(source))).map((item) => item.id);
    const second = getModelPayload(buildTranslationIr(parseRenpy(source))).map((item) => item.id);
    expect(second).toEqual(first);
  });

  it("deduplicates equal text and respects provider batch limits", async () => {
    const calls: string[][] = [];
    const source = 'e "Hello"\nr "Hello"\ne "World"\ne "Again"\n';
    const result = await translateCompilerIr(
      buildTranslationIr(parseRenpy(source)),
      testProvider(calls),
      { requestId: "B1", targetLanguage: "zh-CN" },
    );
    expect(calls).toEqual([["Hello", "World"], ["Again"]]);
    expect(result.stats).toEqual({ fragments: 4, uniqueTexts: 3, memoryHits: 0, providerTexts: 3 });
    expect(result.output.match(/中:Hello/g)).toHaveLength(2);
  });

  it("reuses translation memory without calling the provider again", async () => {
    const calls: string[][] = [];
    const memory = new InMemoryTranslationMemory();
    const ir = buildTranslationIr(parseRenpy('e "Hello"\nr "Hello"\n'));
    await translateCompilerIr(ir, testProvider(calls), { requestId: "M1", targetLanguage: "zh-CN", memory });
    const second = await translateCompilerIr(ir, testProvider(calls), { requestId: "M2", targetLanguage: "zh-CN", memory });
    expect(calls).toEqual([["Hello"]]);
    expect(second.stats).toEqual({ fragments: 2, uniqueTexts: 1, memoryHits: 1, providerTexts: 0 });
    expect(memory.size).toBe(1);
  });
});
