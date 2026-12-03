import type { ScreeningOptions } from "./types.js";
export const DEFAULT_OPTIONS: ScreeningOptions = {
  minAutoConfidence: 0.68,
  protectUnknown: true,
  contextChars: 80,
  verifyInvariants: false,
  maxFileChars: 50_000_000,
  maxSegments: 2_000_000,
  maxHardSpans: 1_000_000,
  outputMode: "translation",
  retainProjectPackages: false
};
export const OPEN_TO_CLOSE: Readonly<Record<string, string>> = {
  "(": ")", "[": "]", "{": "}", "<": ">", "「": "」", "『": "』",
  "【": "】", "（": "）", "［": "］", "｛": "｝", "“": "”", "‘": "’"
};
export const DIALOGUE_PAIRS = new Set(["「」", "『』", "“”"]);
