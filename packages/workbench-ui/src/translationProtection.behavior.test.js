import {describe,it,expect} from "vitest";
import {protectText,restoreText,validateTranslation} from "./translationPipeline.js";
describe("translation protected-token integrity",()=>{
  it("protects complete variable syntaxes without leaving sigils",()=>{const source="ようこそ、${playerName}。{gold}G、HP %HP%";const r=protectText(source);expect(r.tokens.map(x=>x.value)).toEqual(["${playerName}","{gold}","%HP%"]);expect(r.protectedText).not.toContain("$");expect(restoreText(r.protectedText,r.tokens)).toBe(source)});
  it("rejects missing protected tokens",()=>{const source="${playerName} has {gold}";const tokens=protectText(source).tokens;const r=validateTranslation(source,"玩家有 {gold}",[],tokens);expect(r.ok).toBe(false);expect(r.missingTokens).toContain("${playerName}")});
  it("rejects duplicated protected tokens",()=>{const source="HP %HP%";const tokens=protectText(source).tokens;const r=validateTranslation(source,"生命 %HP% %HP%",[],tokens);expect(r.ok).toBe(false);expect(r.duplicatedTokens).toContain("%HP%")});
  it("accepts exact protected-token multiplicity",()=>{const source="${name} 对 ${name} 说";const tokens=protectText(source).tokens;const r=validateTranslation(source,"${name} 向 ${name} 说道",[],tokens);expect(r.ok).toBe(true)});
});
