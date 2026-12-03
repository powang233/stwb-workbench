import {describe,expect,it} from "vitest";
import {analyzeBytes,analyzeDocuments,decideProjectItemsAndReanalyzeAtomic} from "./coreAdapter.js";

function projectFrom(text){const bytes=new TextEncoder().encode(text);const session=analyzeBytes(bytes,"scene.ks");return analyzeDocuments([{id:"scene.ks",bytes,document:session.document}]);}

describe("atomic batch review learning",()=>{
  it("records all decisions and performs one learning rebuild",()=>{
    const project=projectFrom("*,map504b,800\nplain_unknown_987\n");
    const targets=project.reviewQueue.items.filter(x=>!x.decision&&(x.kind==="UNKNOWN_ITEM"||x.kind==="UNKNOWN_CLUSTER")).slice(0,2);
    expect(targets).toHaveLength(2);
    const result=decideProjectItemsAndReanalyzeAtomic(project,targets.map(x=>x.id),"PROTECT_UNKNOWN","atomic batch");
    expect(result.learningImpact).toMatchObject({operation:"BATCH_DECIDE",batchSize:2});
    expect(result.learningHistory.at(-1)).toMatchObject({operation:"BATCH_DECIDE",batchSize:2});
    expect(result.decisionLog.records.filter(x=>targets.some(t=>t.id===x.itemId))).toHaveLength(2);
    expect(result.unknownRules.filter(x=>x.id.startsWith("learned-")).length).toBeGreaterThanOrEqual(2);
  });
  it("rejects the whole request before mutation when any target is invalid",()=>{
    const project=projectFrom("*,map504b,800\nplain_unknown_987\n");
    const target=project.reviewQueue.items.find(x=>!x.decision&&(x.kind==="UNKNOWN_ITEM"||x.kind==="UNKNOWN_CLUSTER"));
    const before=JSON.stringify({rules:project.unknownRules||[],records:project.decisionLog.records});
    expect(()=>decideProjectItemsAndReanalyzeAtomic(project,[target.id,"missing-item"],"PROTECT_UNKNOWN","invalid batch")).toThrow("不存在");
    expect(JSON.stringify({rules:project.unknownRules||[],records:project.decisionLog.records})).toBe(before);
  });
});
