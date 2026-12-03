import {describe,expect,it} from "vitest";
import {buildUnknownStructureFingerprint,normalizeUnknownShape} from "../src/unknown-review.js";

describe("unknown shape semantic isolation",()=>{it("separates awact and Japanese particle",()=>{expect(normalizeUnknownShape("awact")).toBe("{BARE_LATIN}:awact");expect(normalizeUnknownShape("と")).toBe("{BARE_KANA}:と");expect(normalizeUnknownShape("awact")).not.toBe(normalizeUnknownShape("と"));});it("normalizes commands",()=>expect(buildUnknownStructureFingerprint("@chan pos=308,20").shape).toContain("{PREFIX}"));});

import {buildUnknownReviewReport} from "../src/unknown-review.js";
import {classifySegment} from "../src/scorer.js";

describe("punctuation-only screening policy",()=>{
  const features={containsAssignment:false,containsPathLike:false,templateFrequency:0,asciiRatio:1,hasDialogueWrapper:false,hasCompleteNaturalSentence:false,hasInlineNaturalQuote:false,hasCommandContext:false,letterRatio:0,isShort:true,nonSpaceLength:1,cjkRatio:0,kanaRatio:0,hasSentenceEnd:false,nextNaturalLanguageRate:0,closedSetStrength:0,digitRatio:0} as any;

  it.each([",","，","、","。","...","!?","（）"])("protects %s instead of classifying it UNKNOWN",raw=>{
    const result=classifySegment({id:"punct",start:0,end:raw.length,raw} as any,features);
    expect(result.label).toBe("PROTECTED");
    expect(result.reviewRecommended).toBe(false);
  });

  it("defensively excludes legacy punctuation-only UNKNOWN segments from the review queue",()=>{
    const segment={id:"legacy-comma",start:0,end:1,raw:",",classification:{label:"UNKNOWN",scores:{PROTECTED:0,ENTITY:0,TEXT:0,UNKNOWN:100},confidence:1,margin:1,ambiguity:0,reviewRecommended:true,reasons:["legacy"],policy:"KEEP"}} as any;
    expect(buildUnknownReviewReport(",",[segment]).items).toEqual([]);
    expect(buildUnknownReviewReport(",",[segment]).clusters).toEqual([]);
  });
});
