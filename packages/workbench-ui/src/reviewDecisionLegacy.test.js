import {describe,expect,it} from "vitest";
import {analyzeText,decideProjectItem} from "./coreAdapter.js";

describe("legacy review decisions",()=>{
 it("creates a decision log when an old project has none",()=>{
  const project=analyzeText("と\n@cmd x=1");
  delete project.decisionLog;
  const item=project.reviewQueue.items[0];
  const next=decideProjectItem(project,item.id,"PROTECT_UNKNOWN");
  expect(next.decisionLog.records.length).toBe(1);
  expect(next.reviewQueue.items.find(x=>x.id===item.id)?.decision?.action).toBe("PROTECT_UNKNOWN");
 });
});
