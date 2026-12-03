import {describe,expect,it} from "vitest";
import {applyTranslations,detectMetadata,screenDocument} from "../src/index.js";
describe("translation source range integrity",()=>{
 const source='message text="欢迎回来"';
 it("records exact source ranges and checksums",()=>{const pkg=screenDocument({text:source,metadata:detectMetadata(source)},{namespaceSeed:"RANGE",minAutoConfidence:.2});const unit=pkg.translationUnits[0]!;expect(pkg.sourceText.slice(unit.start,unit.end)).toBe(unit.source);expect(unit.sourceChecksum).toMatch(/^[0-9a-f]{16}$/);});
 it("rejects stale or tampered unit ranges",()=>{const pkg=screenDocument({text:source,metadata:detectMetadata(source)},{namespaceSeed:"RANGE",minAutoConfidence:.2});const unit=pkg.translationUnits[0]!;const altered={...pkg,translationUnits:[{...unit,start:unit.start+1}]};expect(applyTranslations(altered,[{unitId:unit.id,text:unit.source}]).errors.join(" ")).toContain("原始区间不匹配");});
});
