import {describe,expect,it} from "vitest";
import {projectRollbackStateToken} from "../src/index.js";
describe("rollback state token",()=>{
 it("is order independent for equivalent history",()=>{const a={lifecycle:"REVIEW",decisionLog:{records:[{itemId:"b",action:"X",decidedAt:"2"},{itemId:"a",action:"Y",decidedAt:"1"}]}};const b={lifecycle:"REVIEW",decisionLog:{records:[...a.decisionLog.records].reverse()}};expect(projectRollbackStateToken(a)).toBe(projectRollbackStateToken(b));});
 it("changes after manual decisions or learning changes",()=>{const a={lifecycle:"REVIEW",decisionLog:{records:[]}};const b={lifecycle:"REVIEW",decisionLog:{records:[{itemId:"a",action:"X",decidedAt:"1"}]}};expect(projectRollbackStateToken(a)).not.toBe(projectRollbackStateToken(b));});
});

it("changes when boundary learning safety state changes",()=>{
 const base={boundaryEvidenceLedger:{entries:[{boundaryId:"b",positive:6,negative:0,status:"FAST_CONFIRM"}]},contextBoundaryRules:[{id:"b",status:"FAST_CONFIRM",kind:"VALUE_SHAPE",value:"RESOURCE"}]};
 const changed={...base,boundaryEvidenceLedger:{entries:[{boundaryId:"b",positive:6,negative:1,status:"SUSPENDED"}]}};
 expect(projectRollbackStateToken(base)).not.toBe(projectRollbackStateToken(changed));
});
