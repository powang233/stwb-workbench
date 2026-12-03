import {describe,expect,it} from "vitest";
import {normalizeTranslationRecord,reconcileTranslationRecords,translationUnitStructureHash} from "./coreAdapter.js";
const unit=(source,start=0,end=source.length)=>({id:"u1",source,start,end,label:"TEXT",role:"FREE",leftContext:"L",rightContext:"R"});
const project=u=>({analysis:{packages:{f:{translationUnits:u?[u]:[]}}}});
describe("translation record reconciliation",()=>{
 it("persists source, structure and revision metadata",()=>{const record=normalizeTranslationRecord("译文",unit("原文"));expect(record).toMatchObject({translationRevision:1,status:"draft"});expect(record.sourceHash).toMatch(/^[0-9a-f]{64}$/);expect(record.unitStructureHash).toBe(translationUnitStructureHash(unit("原文")));});
 it("marks text changes stale without losing the translation",()=>{const before=unit("原文"),after=unit("原文已修改"),record=normalizeTranslationRecord({text:"译文",status:"approved"},before),result=reconcileTranslationRecords(project(before),project(after),{f:{u1:record}});expect(result.translationsByFile.f.u1).toMatchObject({text:"译文",status:"stale-text",translationRevision:2});expect(result.report.staleText).toBe(1);});
 it("marks structural changes separately",()=>{const before=unit("原文"),after={...unit("原文"),role:"DIALOGUE"},record=normalizeTranslationRecord("译文",before),result=reconcileTranslationRecords(project(before),project(after),{f:{u1:record}});expect(result.translationsByFile.f.u1.status).toBe("stale-structure");expect(result.report.staleStructure).toBe(1);});
 it("retains disappeared units as orphaned records",()=>{const before=unit("原文"),record=normalizeTranslationRecord("译文",before),result=reconcileTranslationRecords(project(before),project(null),{f:{u1:record}});expect(result.translationsByFile.f.u1).toMatchObject({status:"orphaned",text:"译文"});expect(result.report.orphaned).toBe(1);});
});
