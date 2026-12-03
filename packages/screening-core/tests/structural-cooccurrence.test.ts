import {describe,expect,it} from "vitest";import {bindManualReviewToStructuralCluster,buildNamedPairObservations,buildStructuralCooccurrenceReport,clusterStructuralObservations,observeDocumentStructure} from "../src/index.js";
const text=`#say 美桜,
「台詞」
#say 杏,
「台詞」
#voice 杏=an10000
#voice 爽=su10000
#voice system=notice`;
describe("structural co-occurrence",()=>{
 it("links a reviewed structural value to the same text used as a named key",()=>{const observations=observeDocumentStructure("d",text),clusters=clusterStructuralObservations(observations).clusters,target=observations.find(x=>x.value==="杏"&&x.commandFamily==="#say")!;const bound=bindManualReviewToStructuralCluster(undefined,observations,clusters,{itemId:"r",role:"SPEAKER",projectHash:"p",documentId:"d",start:target.valueStart,end:target.valueEnd,reviewerId:"u"});const report=buildStructuralCooccurrenceReport(observations,buildNamedPairObservations(observations),bound.ledger);expect(report.edges).toHaveLength(1);expect(report.edges[0]).toMatchObject({text:"杏",sourceRole:"SPEAKER",pairSide:"KEY",pairCommandFamily:"#voice",weight:.5,status:"SUPPORTING"});});
 it("does not infer unrelated dynamic keys",()=>{const observations=observeDocumentStructure("d",text),clusters=clusterStructuralObservations(observations).clusters,target=observations.find(x=>x.value==="杏"&&x.commandFamily==="#say")!;const bound=bindManualReviewToStructuralCluster(undefined,observations,clusters,{itemId:"r",role:"SPEAKER",projectHash:"p",documentId:"d",start:target.valueStart,end:target.valueEnd,reviewerId:"u"});const texts=buildStructuralCooccurrenceReport(observations,buildNamedPairObservations(observations),bound.ledger).edges.map(x=>x.text);expect(texts).not.toContain("爽");expect(texts).not.toContain("system");});
 it("returns no edges without manual role evidence",()=>{const observations=observeDocumentStructure("d",text);expect(buildStructuralCooccurrenceReport(observations,buildNamedPairObservations(observations),undefined).edges).toEqual([]);});
});
