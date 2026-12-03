import {describe,expect,it} from "vitest";
import {executeAdaptiveBatches,planTranslationBatches,summarizeBatchPlan} from "./translationBatchPlanner.js";

describe("translation batch planner",()=>{
  it("respects item, character and context-group boundaries",()=>{
    const units=[{unitId:"a",source:"1234",fileId:"f1"},{unitId:"b",source:"5678",fileId:"f1"},{unitId:"c",source:"xx",fileId:"f2"}];
    const plan=planTranslationBatches(units,{maxItems:10,maxCharacters:8});
    expect(plan.map(x=>x.units.map(u=>u.unitId))).toEqual([["a","b"],["c"]]);
    expect(summarizeBatchPlan(plan)).toMatchObject({batches:2,units:3,characters:10});
  });
  it("marks a single item that exceeds the safe single-item limit",()=>{
    const [batch]=planTranslationBatches([{unitId:"x",source:"x".repeat(20)}],{maxSingleCharacters:10});
    expect(batch.oversized).toBe(true);
  });
  it("recursively bisects HTTP 413 batches and preserves order",async()=>{
    const events=[];
    const plan=planTranslationBatches([1,2,3,4].map(n=>({unitId:String(n),source:"x"})),{maxItems:4,maxCharacters:100});
    const results=await executeAdaptiveBatches(plan,{onEvent:event=>events.push(event),translateBatch:async batch=>{
      if(batch.units.length>1)throw Object.assign(new Error("too large"),{status:413});
      return {ids:batch.units.map(x=>x.unitId)};
    }});
    expect(results.map(x=>x.ids[0])).toEqual(["1","2","3","4"]);
    expect(events.filter(x=>x.type==="batch-split").length).toBe(3);
  });
  it("does not loop forever on an oversized single item",async()=>{
    const plan=planTranslationBatches([{unitId:"x",source:"x"}],{});
    await expect(executeAdaptiveBatches(plan,{translateBatch:async()=>{
      throw Object.assign(new Error("too large"),{status:413});
    }})).rejects.toMatchObject({status:413});
  });
});
