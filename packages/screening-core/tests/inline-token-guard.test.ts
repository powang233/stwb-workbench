import {describe,expect,it} from "vitest";
import {compareInlineTokens,extractInlineTokens} from "../src/index.js";
describe("inline token conservation",()=>{
 it("extracts common script placeholders and escapes",()=>{const tokens=extractInlineTokens('欢迎 [player] {color=#fff} %(name)s ${value} {{count}}\\n');expect(tokens.map(x=>x.token)).toEqual(expect.arrayContaining(["[player]","{color=#fff}","%(name)s","${value}","{{count}}","\\n"]));});
 it("allows surrounding translation while preserving tokens",()=>expect(compareInlineTokens('欢迎 [player]。','Hello, [player].')).toEqual([]));
 it("rejects missing, duplicated, changed, and newly invented tokens",()=>{expect(compareInlineTokens('[player] {color=#fff}','[player] [player] {color=#000}')).toEqual(expect.arrayContaining([expect.stringContaining('[player]'),expect.stringContaining('{color=#fff}'),expect.stringContaining('新增 brace-tag {color=#000}')]));});
});
