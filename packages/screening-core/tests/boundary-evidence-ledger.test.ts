import {describe,expect,it} from "vitest";
import {createBoundaryEvidenceLedger,recordBoundaryEvidence} from "../src/index.js";
const rule={kind:"VALUE_SHAPE" as const,value:"RESOURCE",support:2,counterSupport:0,confidence:1};
const base={modeId:"voice:named:file:RESOURCE",boundaryId:"boundary-1",command:"voice",slotKey:"named:file",role:"RESOURCE",rule};
describe("boundary evidence ledger",()=>{
 it("requires two files before promotion",()=>{let l=createBoundaryEvidenceLedger();for(let i=0;i<6;i++)l=recordBoundaryEvidence(l,{...base,accepted:true,documentId:"a"});expect(l.entries[0]).toMatchObject({status:"VALIDATING",positiveDocuments:["a"]});l=recordBoundaryEvidence(l,{...base,accepted:true,documentId:"b"});expect(l.entries[0]?.status).toBe("FAST_CONFIRM");});
 it("promotes at 3, 6 and 12 independent weighted examples",()=>{let l=createBoundaryEvidenceLedger();for(let i=0;i<3;i++)l=recordBoundaryEvidence(l,{...base,accepted:true,documentId:i%2?"b":"a"});expect(l.entries[0]?.status).toBe("SUGGEST");for(let i=3;i<6;i++)l=recordBoundaryEvidence(l,{...base,accepted:true,documentId:i%2?"b":"a"});expect(l.entries[0]?.status).toBe("FAST_CONFIRM");for(let i=6;i<12;i++)l=recordBoundaryEvidence(l,{...base,accepted:true,documentId:i%2?"b":"a"});expect(l.entries[0]?.status).toBe("AUTO_ELIGIBLE");});
 it("suspends the child boundary on one counterexample",()=>{let l=createBoundaryEvidenceLedger();for(let i=0;i<12;i++)l=recordBoundaryEvidence(l,{...base,accepted:true,documentId:i%2?"b":"a"});l=recordBoundaryEvidence(l,{...base,accepted:false,documentId:"c"});expect(l.entries[0]).toMatchObject({status:"SUSPENDED",negative:1,weightedNegative:1});});
});
