import {describe,expect,it} from "vitest";
import {inferContainerQuote,validateReplacementSafety} from "../src/index.js";
const unit:any={id:"T1",segmentId:"S1",source:"你好",start:9,end:11,sourceChecksum:"x",label:"TEXT",leftContext:'message "',rightContext:'" wait'};
describe("replacement safety",()=>{
 it("infers the surrounding script quote",()=>expect(inferContainerQuote(unit)).toBe('"'));
 it("rejects an unescaped container quote",()=>expect(validateReplacementSafety(unit,'He said "hi"').map(x=>x.code)).toContain("UNESCAPED_CONTAINER_QUOTE"));
 it("allows escaped container quotes",()=>expect(validateReplacementSafety(unit,'He said \\"hi\\"')).toEqual([]));
 it("rejects real newlines introduced into a single-line unit",()=>expect(validateReplacementSafety(unit,'Hello\nworld').map(x=>x.code)).toContain("NEWLINE_IN_SINGLE_LINE_UNIT"));
 it("rejects NUL characters",()=>expect(validateReplacementSafety(unit,'a\u0000b').map(x=>x.code)).toContain("NUL_CHARACTER"));
});
