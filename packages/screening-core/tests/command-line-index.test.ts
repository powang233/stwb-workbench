import {describe,it,expect} from "vitest";
import {buildCommandLineIndex,detectCommandSemanticRanges} from "../src/index.js";

describe("command line index",()=>{
  it("parses each line once and preserves absolute offsets",()=>{
    const text='@msg text="一行目"\n@image file="背景.png"\n普通文';
    const index=buildCommandLineIndex(text);
    expect(index.records).toHaveLength(3);
    expect(index.records[1]?.start).toBe(text.indexOf("@image"));
    const ranges=detectCommandSemanticRanges(text,index);
    expect(ranges.some(range=>range.role==="TEXT"&&text.slice(range.start,range.end)==="一行目")).toBe(true);
  });
});
