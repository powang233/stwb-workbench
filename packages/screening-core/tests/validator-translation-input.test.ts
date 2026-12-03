import {describe,expect,it} from "vitest";
import {applyTranslations,detectMetadata,screenDocument} from "../src/index.js";
describe("translation input validation",()=>{
 const source='message text="欢迎，[player]。"';
 const pkg=screenDocument({text:source,metadata:detectMetadata(source)},{namespaceSeed:"VALIDATE",minAutoConfidence:.2});
 it("rejects lost inline placeholders",()=>{const unit=pkg.translationUnits.find(x=>x.source.includes("[player]"))!;const translations=pkg.translationUnits.map(x=>({unitId:x.id,text:x.id===unit.id?"Welcome.":x.source}));expect(applyTranslations(pkg,translations).errors.join(" ")).toContain("内联符号不守恒");});
 it("rejects duplicate and unknown unit ids",()=>{const valid=pkg.translationUnits.map(x=>({unitId:x.id,text:x.source}));const duplicate=valid[0]!;const result=applyTranslations(pkg,[...valid,duplicate,{unitId:"T99999",text:"x"}]);expect(result.errors.join(" ")).toContain("重复翻译单元");expect(result.errors.join(" ")).toContain("未知翻译单元");});
});
