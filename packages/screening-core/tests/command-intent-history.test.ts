import { describe, expect, it } from "vitest";
import { commandIntentAutoEligible, createCommandIntentHistory, observationsForCommand, recordCommandIntentReview } from "../src/index.js";

describe("command intent review history", () => {
  it("keeps distinct reviewed roles without learning KEEP_UNKNOWN", () => {
    let history=createCommandIntentHistory();
    history=recordCommandIntentReview(history,"show_message","TEXT_OUTPUT","KEEP_UNKNOWN");
    expect(history.entries).toHaveLength(0);
    history=recordCommandIntentReview(history,"show_message","TEXT_OUTPUT","CLASSIFY_UNKNOWN");
    history=recordCommandIntentReview(history,"show_message","RESOURCE_REFERENCE","PROTECT_UNKNOWN");
    expect(history.entries).toHaveLength(2);
    expect(history.entries.find(entry=>entry.intent==="TEXT_OUTPUT")).toMatchObject({positive:1,negative:0,samples:1,conflicts:0,confidence:1});
    expect(history.entries.find(entry=>entry.intent==="RESOURCE_REFERENCE")).toMatchObject({positive:1,negative:0,samples:1,conflicts:0,confidence:1});
  });
  it("only allows auto eligibility after six conflict-free 95% samples", () => {
    let history=createCommandIntentHistory();
    for(let i=0;i<6;i++)history=recordCommandIntentReview(history,"adv","TEXT_OUTPUT","CLASSIFY_UNKNOWN");
    expect(commandIntentAutoEligible(history.entries[0]!)).toBe(true);
    expect(observationsForCommand(history,"ADV")[0]).toMatchObject({positive:6,negative:0,reviewed:true});
  });
});

it("does not invent DATA_ASSIGNMENT from an ambiguous protect decision",()=>{
  const history=recordCommandIntentReview(createCommandIntentHistory(),"voice","UNKNOWN","PROTECT_UNKNOWN","MANUAL_SINGLE");
  expect(history.entries).toEqual([]);
});
