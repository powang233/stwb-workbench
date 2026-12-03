import {describe,expect,it} from "vitest";
import {screenDocument} from "../src/pipeline.js";
import {segmentDocument} from "../src/segmenter.js";
import {extractFeatures} from "../src/features.js";
import {buildGlobalStats} from "../src/stats.js";
import {classifySegment} from "../src/scorer.js";

const doc=(text:string)=>({sourceName:"scene.ks",text,metadata:{encoding:"utf-8",lineEnding:"LF" as const}});

describe("semicolon script comments and scene markers",()=>{
 it.each([";※■５月２７日（月）",";▲〓シーンリプレイ杏02〓","　;管理用メモ"])("protects %s",raw=>{
  const pkg=screenDocument(doc(raw),{outputMode:"diagnostic"});
  expect(pkg.translationUnits).toHaveLength(0);
  expect(pkg.segments.filter(x=>x.raw.trim()).every(x=>x.classification?.label==="PROTECTED")).toBe(true);
 });
 it("keeps following natural language translatable",()=>{
  const pkg=screenDocument(doc(";※■５月２７日（月）\n「これは翻訳対象の長い日本語文章です。」"),{outputMode:"diagnostic"});
  expect(pkg.translationUnits.some(x=>x.source.includes("これは翻訳対象"))).toBe(true);
  expect(pkg.translationUnits.some(x=>x.source.includes("５月２７日"))).toBe(false);
 });
 it("defensively protects a raw semicolon segment without hard spans",()=>{
  const segment=segmentDocument(";▲〓シーンリプレイ杏02〓",[],true)[0]!;
  const classification=classifySegment({...segment,hardSpan:undefined},extractFeatures(segment,buildGlobalStats(segment.raw)));
  expect(classification.label).toBe("PROTECTED");
 });
});
