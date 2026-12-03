import {describe,expect,it} from "vitest";
import {analyzeContextBoundary,previewContextBoundary} from "../src/index.js";
describe("context boundary discovery",()=>{
 it("finds a resource-shape boundary against natural language counterexamples",()=>{
  const result=analyzeContextBoundary([{raw:"voice/a.ogg",documentId:"a"},{raw:"voice/b.ogg",documentId:"b"}],[{raw:"开始游戏",documentId:"c"}]);
  expect(result.bestRule).toMatchObject({kind:"VALUE_SHAPE",value:"RESOURCE",support:2,counterSupport:0,confidence:1});
 });
 it("does not propose a boundary from a single example",()=>expect(analyzeContextBoundary([{raw:"a.ogg"}],[{raw:"文本"}]).rules).toEqual([]));
});

it("previews inclusion and rejects boundaries that hit counterexamples",()=>{
 const rule={kind:"VALUE_SHAPE" as const,value:"RESOURCE",support:2,counterSupport:0,confidence:1};
 const clean=previewContextBoundary([{itemId:"a",raw:"a.ogg",documentId:"one"},{itemId:"b",raw:"b.ogg",documentId:"two"},{itemId:"c",raw:"文本",documentId:"two"}],[{itemId:"x",raw:"开始"}],rule);
 expect(clean).toMatchObject({included:2,excluded:1,counterexampleHits:0,safe:true,documentCount:2});
 const unsafe=previewContextBoundary([{itemId:"a",raw:"a.ogg"}],[{itemId:"x",raw:"bad.ogg"}],rule);
 expect(unsafe.safe).toBe(false);
});
