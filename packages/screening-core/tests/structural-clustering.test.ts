import {describe,expect,it} from "vitest";import {clusterStructuralObservations,observeDocumentStructure} from "../src/index.js";
const sample=`#say 美桜,
「一行の台詞」
#say 杏,
「二行の台詞」
#say 爽,
「三行の台詞」
#voice 杏=an10000
#voice 爽=su10000
#label 杏
#face file=image/fsu/se103`;
describe("structural clustering",()=>{
 it("groups equivalent observed slots without assigning semantics",()=>{const result=clusterStructuralObservations(observeDocumentStructure("d",sample));const say=result.clusters.find(x=>x.signature.commandFamily==="#say");expect(say).toMatchObject({sampleCount:3,documentCount:1,semanticRole:null});expect(say?.sampleValues).toEqual(["美桜","杏","爽"]);expect(say?.signature).toMatchObject({slotKind:"positional",slotIndex:0,valueShape:"SHORT_LANGUAGE_TOKEN",delimiterAfter:",",nextLineShape:"OPEN_QUOTE_TEXT"});});
 it("keeps different command and context structures separate",()=>{const result=clusterStructuralObservations(observeDocumentStructure("d",sample));const voice=result.clusters.find(x=>x.signature.commandFamily==="#voice");const label=result.clusters.find(x=>x.signature.commandFamily==="#label");const face=result.clusters.find(x=>x.signature.commandFamily==="#face");expect(voice).toMatchObject({sampleCount:2,semanticRole:null});expect(label).toMatchObject({sampleCount:1,semanticRole:null});expect(face?.signature.valueShape).toBe("RESOURCE");expect(new Set([voice?.id,label?.id,face?.id]).size).toBe(3);});
 it("generates stable IDs regardless of observation order",()=>{const observations=observeDocumentStructure("d",sample),a=clusterStructuralObservations(observations),b=clusterStructuralObservations([...observations].reverse());expect(a.clusters.map(x=>x.id).sort()).toEqual(b.clusters.map(x=>x.id).sort());});
});
