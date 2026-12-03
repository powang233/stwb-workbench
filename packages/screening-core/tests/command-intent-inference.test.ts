import { describe, expect, it } from "vitest";
import { inferCommandIntent, inferParsedCommandIntent, parseCommandLine, tokenizeCommandName } from "../src/index.js";

describe("command intent fuzzy inference", () => {
  it("tokenizes prefixes, snake, kebab and camel case", () => {
    expect(tokenizeCommandName("@cmd_showMessage-text")).toEqual(["show", "message", "text"]);
  });

  it("uses compound words to distinguish text from resources", () => {
    const text = inferCommandIntent({ commandName: "show_message" });
    const resource = inferCommandIntent({ commandName: "show_background" });
    expect(text.primary).toBe("TEXT_OUTPUT");
    expect(resource.primary).toBe("RESOURCE_REFERENCE");
    expect(text.ambiguous).toBe(false);
  });

  it("expands common command abbreviations", () => {
    const result = inferCommandIntent({ commandName: "disp_msg" });
    expect(result.hypotheses.find(x => x.intent === "TEXT_OUTPUT")?.evidence.some(x => x.source === "alias")).toBe(true);
  });

  it("cross-checks named parameters and value shapes", () => {
    const parsed = parseCommandLine('custom icon="button.png" caption="开始游戏"')!;
    const result = inferParsedCommandIntent(parsed);
    expect(result.hypotheses.find(x => x.intent === "RESOURCE_REFERENCE")!.score).toBeGreaterThan(0);
    expect(result.hypotheses.find(x => x.intent === "TEXT_OUTPUT")!.score).toBeGreaterThan(0);
  });

  it("keeps weak evidence ambiguous", () => {
    const result = inferCommandIntent({ commandName: "adv" });
    expect(result.primary).toBe("UNKNOWN");
    expect(result.ambiguous).toBe(true);
  });

  it("lets reviewed project history calibrate unknown commands", () => {
    const result = inferCommandIntent({ commandName: "adv", projectHistory: [{ intent: "TEXT_OUTPUT", positive: 12, negative: 0, reviewed: true }] });
    expect(result.primary).toBe("TEXT_OUTPUT");
    expect(result.confidence).toBeGreaterThan(0.6);
    expect(result.ambiguous).toBe(false);
  });
});

it("attaches command intent evidence to UNKNOWN review items", async () => {
  const { buildUnknownReviewReport } = await import("../src/index.js");
  const text = 'show_message "欢迎回来"';
  const segment = { id: "s1", start: 13, end: 19, raw: "欢迎回来", kind: "TEXT", classification: { label: "UNKNOWN", scores: { PROTECTED: 0, ENTITY: 0, TEXT: 40, UNKNOWN: 50 }, confidence: .5, margin: .1, ambiguity: .9, reviewRecommended: true, reasons: [], policy: "REVIEW" } } as any;
  const report = buildUnknownReviewReport(text, [segment], 20);
  expect(report.items[0]?.commandIntent?.primary).toBe("TEXT_OUTPUT");
  expect(report.items[0]?.commandIntent?.hypotheses.length).toBeGreaterThan(1);
});
