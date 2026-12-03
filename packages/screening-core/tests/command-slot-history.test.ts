import { describe,expect,it } from "vitest";
import { createCommandSlotHistory,entriesForSlot,recordCommandSlotReview,recordCommandSlotCounterexample,slotAutoEligible } from "../src/index.js";
describe("command slot history",()=>{
  it("learns named and positional slots independently",()=>{
    let h=createCommandSlotHistory();
    for(let i=0;i<6;i++)h=recordCommandSlotReview(h,"message","named:text","TEXT_OUTPUT","CLASSIFY_UNKNOWN");
    h=recordCommandSlotReview(h,"message","named:voice","RESOURCE_REFERENCE","PROTECT_UNKNOWN");
    expect(entriesForSlot(h,"message","named:text")[0]?.role).toBe("TEXT");
    expect(entriesForSlot(h,"message","named:voice")[0]?.role).toBe("RESOURCE");
    expect(slotAutoEligible(entriesForSlot(h,"message","named:text")[0]!)).toBe(true);
  });
  it("revokes eligibility on conflict",()=>{
    let h=createCommandSlotHistory();
    for(let i=0;i<6;i++)h=recordCommandSlotReview(h,"adv","positional:1","TEXT_OUTPUT","CLASSIFY_UNKNOWN");
    h=recordCommandSlotReview(h,"adv","positional:1","TEXT_OUTPUT","PROTECT_UNKNOWN");
    const entry=entriesForSlot(h,"adv","positional:1")[0]!;
    expect(entry.conflicts).toBe(1);
    expect(slotAutoEligible(entry)).toBe(false);
  });
});

it("does not invent DATA for an ambiguous protect decision",()=>{
  const history=recordCommandSlotReview(createCommandSlotHistory(),"voice","positional:0","UNKNOWN","PROTECT_UNKNOWN","MANUAL_SINGLE");
  expect(history.entries).toEqual([]);
});

it("records an explicit counterexample against the failed role",()=>{
 let h=createCommandSlotHistory();
 for(let i=0;i<12;i++)h=recordCommandSlotReview(h,"voice","named:file","RESOURCE_REFERENCE","PROTECT_UNKNOWN","MANUAL_SINGLE");
 h=recordCommandSlotCounterexample(h,"voice","named:file","RESOURCE","MANUAL_SINGLE");
 const entry=entriesForSlot(h,"voice","named:file")[0]!;
 expect(entry).toMatchObject({negative:1,weightedNegative:1,conflicts:1});
 expect(slotAutoEligible(entry)).toBe(false);
});

describe("independent command-slot evidence",()=>{
 it("deduplicates one correlated batch into one evidence group",()=>{
  let h=createCommandSlotHistory();
  for(let i=0;i<100;i++)h=recordCommandSlotReview(h,"message","named:text","TEXT_OUTPUT","CLASSIFY_UNKNOWN","MANUAL_BATCH_CONFIRMED",{groupKey:"batch-1",projectHash:"p1",documentIds:["d1"]});
  expect(h.entries[0]).toMatchObject({positive:1,samples:1,weightedPositive:.2,distinctProjects:1,distinctDocuments:1});
 });
 it("uses weighted evidence for confidence",()=>{
  let h=createCommandSlotHistory();
  h=recordCommandSlotReview(h,"message","named:text","TEXT_OUTPUT","CLASSIFY_UNKNOWN","MANUAL_SINGLE",{evidenceKey:"yes"});
  h=recordCommandSlotCounterexample(h,"message","named:text","TEXT","MANUAL_BATCH_CONFIRMED",{evidenceKey:"no"});
  expect(h.entries[0].confidence).toBeCloseTo(1/1.2,6);
 });
 it("retains a negative fact even before a positive TEXT entry exists",()=>{
  const h=recordCommandSlotReview(createCommandSlotHistory(),"message","named:text","UNKNOWN","PROTECT_UNKNOWN","MANUAL_SINGLE",{evidenceKey:"negative"});
  expect(h.entries[0]).toMatchObject({role:"TEXT",positive:0,negative:1,weightedNegative:1,confidence:0});
 });
});

it("persists normalized structural fields with reviewed evidence",()=>{
 const h=recordCommandSlotReview(createCommandSlotHistory(),"say","struct:end0:BOL>VALUE>EOL","ENTITY_REFERENCE","CLASSIFY_UNKNOWN","MANUAL_SINGLE",{contextKey:"say|ctx",commandFamily:"say",kind:"positional",valueShape:"VALUE",argumentCount:1,absoluteIndex:0,indexFromEnd:0,leftType:"BOL",rightType:"EOL",evidenceKey:"e1"});
 expect(h.entries[0]).toMatchObject({kind:"positional",valueShape:"VALUE",argumentCount:1,absoluteIndex:0,indexFromEnd:0,leftType:"BOL",rightType:"EOL"});
});

it("marks one correlated positive and negative batch as MIXED",()=>{
 let h=createCommandSlotHistory();
 const context={groupKey:"batch-1",contextKey:"message|named:text",commandFamily:"message",kind:"named" as const,valueShape:"QUOTED",argumentCount:1};
 h=recordCommandSlotReview(h,"message","named:text","TEXT_OUTPUT","CLASSIFY_UNKNOWN","MANUAL_SINGLE",context);
 h=recordCommandSlotCounterexample(h,"message","named:text","TEXT","MANUAL_SINGLE",context);
 expect(h.entries[0]).toMatchObject({positive:0,negative:0,mixed:1,invalidated:0,samples:1,conflicts:1,weightedPositive:0,weightedNegative:0,confidence:0});
 expect(h.entries[0].evidenceGroups).toEqual([expect.objectContaining({key:"batch-1",status:"MIXED"})]);
 expect(slotAutoEligible(h.entries[0]!)).toBe(false);
});

it("invalidates a group without contributing to thresholds",async()=>{
 const {invalidateCommandSlotEvidenceGroup}=await import("../src/index.js");
 let h=createCommandSlotHistory();
 h=recordCommandSlotReview(h,"message","named:text","TEXT_OUTPUT","CLASSIFY_UNKNOWN","MANUAL_SINGLE",{groupKey:"batch-1",contextKey:"message|named:text",commandFamily:"message",kind:"named",valueShape:"QUOTED",argumentCount:1});
 h=invalidateCommandSlotEvidenceGroup(h,"batch-1");
 expect(h.entries[0]).toMatchObject({positive:0,negative:0,mixed:0,invalidated:1,samples:0,weightedPositive:0,weightedNegative:0,confidence:0});
});
