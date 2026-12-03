import {describe,expect,it} from "vitest";import {bindManualReviewToStructuralCluster,buildStructuralRoleCandidates,clusterStructuralObservations,observeDocumentStructure} from "../src/index.js";
const text=`#say 美桜,
「一行の台詞」
#say 杏,
「二行の台詞」
#say 爽,
「三行の台詞」
#voice 杏=an10000
#voice 爽=su10000
#face file=image/fsu/se103`;
describe("structural candidate propagation",()=>{
 it("creates only SUSPECTED candidates for unreviewed members of the reviewed cluster",()=>{const observations=observeDocumentStructure("d",text),clusters=clusterStructuralObservations(observations).clusters,target=observations.find(x=>x.value==="美桜")!;const bound=bindManualReviewToStructuralCluster(undefined,observations,clusters,{itemId:"r1",role:"SPEAKER",projectHash:"p",documentId:"d",start:target.valueStart,end:target.valueEnd,reviewerId:"u"});const report=buildStructuralRoleCandidates(observations,clusters,bound.ledger);expect(report.items.map(x=>x.value)).toEqual(["杏","爽"]);expect(report.items.every(x=>x.status==="SUSPECTED"&&x.role==="SPEAKER")).toBe(true);expect(report.summary).toMatchObject({clusters:1,candidates:2});});
 it("does not propagate to other clusters or resource values",()=>{const observations=observeDocumentStructure("d",text),clusters=clusterStructuralObservations(observations).clusters,target=observations.find(x=>x.value==="美桜")!;const bound=bindManualReviewToStructuralCluster(undefined,observations,clusters,{itemId:"r1",role:"ENTITY",projectHash:"p",documentId:"d",start:target.valueStart,end:target.valueEnd,reviewerId:"u"});const values=buildStructuralRoleCandidates(observations,clusters,bound.ledger).items.map(x=>x.value);expect(values).not.toContain("an10000");expect(values).not.toContain("su10000");expect(values).not.toContain("image/fsu/se103");expect(values).not.toContain("美桜");});
 it("returns no candidates without manual structural evidence",()=>{const observations=observeDocumentStructure("d",text),clusters=clusterStructuralObservations(observations).clusters;expect(buildStructuralRoleCandidates(observations,clusters,undefined).items).toEqual([]);});
});
