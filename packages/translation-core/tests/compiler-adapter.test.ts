import { describe, expect, it } from "vitest";
import {
  buildTranslationIr,
  parseRenpy,
  validateCompiledOutput,
} from "@stwb/compiler-core";
import {
  createTranslationRequest,
  translateCompilerIr,
  type TranslationProvider,
} from "../src/index.js";

const provider: TranslationProvider = {
  id: "deepseek-harness-test",
  displayName: "DeepSeek Harness Test",
  kind: "MODEL",
  stability: "OFFICIAL",
  capabilities: {
    batching: true,
    streaming: false,
    languageDetection: false,
    glossary: false,
    structuredOutput: true,
    maxBatchItems: 100,
    maxCharactersPerRequest: 10000,
    maxConcurrency: 1,
    supportsCancellation: true,
  },
  probe: async () => ({ health: "READY", latencyMs: 1, message: "ok" }),
  translate: async (request) => ({
    requestId: request.requestId,
    providerId: "deepseek-harness-test",
    translations: request.texts.map((text) => ({
      "Hello, ": "你好，",
      "!": "！",
      "Go outside": "去外面",
    })[text] ?? text),
    warnings: [],
  }),
};

describe("compiler to provider adapter", () => {
  it("creates a provider request containing only natural language", () => {
    const source = 'show eileen at center\ne "Hello, [player_name]!"\njump route_a\n';
    const ir = buildTranslationIr(parseRenpy(source));
    const request = createTranslationRequest(ir, { requestId: "R1", targetLanguage: "zh-CN" });
    expect(request.texts).toEqual(["Hello, ", "!"]);
    expect(JSON.stringify(request)).not.toContain("player_name");
    expect(JSON.stringify(request)).not.toContain("route_a");
  });

  it("runs provider translation, backfill, and structural validation", async () => {
    const source = 'label start:\nshow eileen at center\ne "Hello, [player_name]!"\n    "Go outside":\n        jump outside\n';
    const ir = buildTranslationIr(parseRenpy(source));
    const result = await translateCompilerIr(ir, provider, { requestId: "R2", targetLanguage: "zh-CN" });
    expect(result.output).toContain('e "你好，[player_name]！"');
    expect(result.output).toContain('"去外面":');
    expect(result.output).toContain("show eileen at center");
    expect(result.output).toContain("jump outside");
    expect(result.stats).toEqual({ fragments: 3, uniqueTexts: 3, memoryHits: 0, providerTexts: 3 });
    expect(validateCompiledOutput(ir, result.output)).toEqual({ ok: true, issues: [] });
  });

  it("rejects provider result count mismatches", async () => {
    const broken = { ...provider, translate: async () => ({ requestId: "R3", providerId: "broken", translations: [], warnings: [] }) };
    const ir = buildTranslationIr(parseRenpy('e "Hello"\n'));
    await expect(translateCompilerIr(ir, broken, { requestId: "R3", targetLanguage: "zh-CN" }))
      .rejects.toThrow(/returned 0 translations for 1 unique compiler texts/);
  });
});
