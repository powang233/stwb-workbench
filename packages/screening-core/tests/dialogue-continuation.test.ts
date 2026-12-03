import {describe,expect,it} from "vitest";
import {segmentDocument} from "../src/segmenter.js";
import {extractFeatures} from "../src/features.js";
import {buildGlobalStats} from "../src/stats.js";

describe("Japanese dialogue continuation",()=>{
 it("keeps a wrapped Japanese quote as one segment",()=>{const text="「ええとですねー。お部屋で寝込まれているにしては、\n　気配が近いと申しますかー」\n@next";const segments=segmentDocument(text,[],true);expect(segments[0]?.raw).toBe("「ええとですねー。お部屋で寝込まれているにしては、\n　気配が近いと申しますかー」");});
 it("excludes dialogue wrappers and physical newline from semantic punctuation",()=>{const text="「ええとですねー。\n　気配が近いと申しますかー」";const segment=segmentDocument(text,[],true)[0]!;const f=extractFeatures(segment,buildGlobalStats(text));expect(f.hasDialogueWrapper).toBe(true);expect(f.hasSentenceEnd).toBe(false);expect(f.punctuationRatio).toBeLessThan(.2);});
 it("does not merge an unclosed quote indefinitely",()=>{const text="「未閉合\nline2\nline3\nline4\nline5\nline6\nline7\nline8\nline9\n@next";expect(segmentDocument(text,[],true).length).toBeGreaterThan(2);});
});
