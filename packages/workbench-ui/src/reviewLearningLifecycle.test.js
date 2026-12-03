import {describe,expect,it} from "vitest";
import {analyzeBytes,analyzeDocuments,changeProjectItemDecision,decideProjectItemAndReanalyze,undoProjectItemDecision} from "./coreAdapter.js";

describe("review learning lifecycle",()=>{
  const source="*,map504b,800\n*,map010,800\n*,map777c,800\n";
  it("applies, changes, and undoes the learned rule atomically",()=>{
    const bytes=new TextEncoder().encode(source);const session=analyzeBytes(bytes,"scene.txt");const project=analyzeDocuments([{id:"scene.txt",bytes,document:session.document}]);
    const cluster=project.reviewQueue.items.find(x=>x.kind==="UNKNOWN_CLUSTER");
    expect(cluster).toBeDefined();
    const protectedProject=decideProjectItemAndReanalyze(project,cluster.id,"PROTECT_UNKNOWN","protect cluster");
    const learnedId=protectedProject.unknownRules.find(x=>x.action==="PROTECT")?.id;expect(learnedId).toMatch(/^learned-[0-9a-f]{8}$/);
    expect(protectedProject.analysis.totals.unknown).toBe(0);

    const changed=changeProjectItemDecision(protectedProject,cluster.id,"CLASSIFY_UNKNOWN","translate cluster");
    expect(changed.unknownRules.filter(x=>x.id===learnedId)).toHaveLength(1);
    expect(changed.unknownRules.find(x=>x.id===learnedId)?.action).toBe("TRANSLATE_UI");
    expect(changed.analysis.totals.unknown).toBe(0);
    expect(changed.analysis.totals.translationUnits).toBeGreaterThanOrEqual(3);

    const undone=undoProjectItemDecision(changed,cluster.id,"undo cluster decision");
    expect(undone.unknownRules.some(x=>x.id===learnedId)).toBe(false);
    expect(undone.analysis.totals.unknown).toBe(3);
    expect(undone.reviewQueue.items.some(x=>x.id===cluster.id&&!x.decision)).toBe(true);
  });
});


describe("project-wide executable impact",()=>{
  it("reports and applies normalized-shape matches across files",()=>{
    const docs=[
      ["a.ks","*,map504b,800\n*,map010,800\n"],
      ["b.ks","*,map777c,800\n*,map888,800\n"]
    ].map(([id,text])=>{const bytes=new TextEncoder().encode(text);const session=analyzeBytes(bytes,id);return {id,bytes,document:session.document};});
    const project=analyzeDocuments(docs);
    const cluster=project.reviewQueue.items.find(x=>x.kind==="UNKNOWN_CLUSTER");
    expect(cluster?.projectImpact).toMatchObject({executableMatches:4,affectedFiles:2});
    const learned=decideProjectItemAndReanalyze(project,cluster.id,"PROTECT_UNKNOWN","protect cross-file cluster");
    expect(learned.analysis.totals.unknown).toBe(0);
    expect(learned.learningImpact.delta.unknown).toBe(-4);
    expect(learned.reviewQueue.items.filter(x=>!x.historical&&!x.decision)).toHaveLength(0);
    expect(learned.reviewQueue.items.some(x=>x.historical&&x.id===cluster.id)).toBe(true);
  });
});

import {restoreProjectState,serializeProject} from "./coreAdapter.js";
import {filterReviewItems} from "./ProjectPages.jsx";

describe("review history write, filtering, and persistence",()=>{
  it("writes a resolved review into persistent history and restores it from a snapshot",()=>{
    const text="*,map504b,800\n*,map010,800\n*,map777c,800\n";
    const bytes=new TextEncoder().encode(text);const session=analyzeBytes(bytes,"scene.txt");
    const project=analyzeDocuments([{id:"scene.txt",bytes,document:session.document}]);
    const cluster=project.reviewQueue.items.find(x=>x.kind==="UNKNOWN_CLUSTER");
    const learned=decideProjectItemAndReanalyze(project,cluster.id,"PROTECT_UNKNOWN","history persistence");
    expect(learned.reviewHistory).toHaveLength(1);
    expect(learned.reviewHistory[0]).toMatchObject({id:cluster.id,historical:true,status:"RESOLVED_BY_LEARNING"});
    expect(learned.reviewHistory[0].decision?.action).toBe("PROTECT_UNKNOWN");
    expect(learned.reviewQueue.items.some(x=>x.id===cluster.id&&x.historical&&x.decision?.action==="PROTECT_UNKNOWN")).toBe(true);

    const restored=restoreProjectState(serializeProject(learned)).project;
    expect(restored.reviewHistory).toHaveLength(1);
    expect(restored.reviewHistory[0]).toMatchObject({id:cluster.id,historical:true,status:"RESOLVED_BY_LEARNING"});
    expect(restored.reviewQueue.items.some(x=>x.id===cluster.id&&x.historical)).toBe(true);
    expect(restored.unknownRules).toHaveLength(1);
    expect(restored.learningHistory.length).toBeGreaterThan(0);
  });

  it("shows historical reviewed items under the history reviewed filter only",()=>{
    const items=[
      {id:"current",historical:false,decision:undefined,reason:"current",token:"#a",kind:"UNKNOWN_ITEM"},
      {id:"history",historical:true,decision:{action:"PROTECT_UNKNOWN"},reason:"history",token:"#b",kind:"UNKNOWN_CLUSTER"}
    ];
    expect(filterReviewItems(items,"current","pending","").map(x=>x.id)).toEqual(["current"]);
    expect(filterReviewItems(items,"history","reviewed","").map(x=>x.id)).toEqual(["history"]);
    expect(filterReviewItems(items,"history","pending","")).toEqual([]);
  });
});
