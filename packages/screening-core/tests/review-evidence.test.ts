import {describe,expect,it} from "vitest";
import {reviewEvidenceWeight,smoothedHistoryStrength} from "../src/index.js";
describe("review evidence weights and smoothing",()=>{
 it("does not count batch confirmation as independent manual evidence",()=>{expect(reviewEvidenceWeight("MANUAL_SINGLE")).toBe(1);expect(reviewEvidenceWeight("MANUAL_BATCH_CONFIRMED")).toBe(.2);expect(reviewEvidenceWeight("AUTO_SUGGESTED")).toBe(0);});
 it("makes 20/20 stronger than 1/1",()=>{expect(smoothedHistoryStrength(20,0).strength).toBeGreaterThan(smoothedHistoryStrength(1,0).strength);});
});

it("rejects unknown evidence sources instead of producing NaN",()=>{
  expect(()=>reviewEvidenceWeight("MANUAL_BATCH" as never)).toThrow(/Unsupported review evidence source/);
});
