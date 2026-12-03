import {describe,expect,it} from "vitest";
import {validateBatchReceipt} from "../src/index.js";
describe("batch operation receipt",()=>{
 it("validates auditable receipts",()=>expect(validateBatchReceipt({operationId:"batch-1",suggestionId:"s",planToken:"plan-abcd",command:"message",slotKey:"named:text",role:"TEXT",action:"CLASSIFY_UNKNOWN",candidateCount:2,candidateIds:["a","b"],appliedAt:new Date().toISOString(),status:"APPLIED",postStateToken:"state-abcd"})).toEqual([]));
 it("detects inconsistent rollback receipts",()=>expect(validateBatchReceipt({operationId:"x",suggestionId:"s",planToken:"x",command:"message",slotKey:"named:text",role:"TEXT",action:"CLASSIFY_UNKNOWN",candidateCount:2,candidateIds:["a","a"],appliedAt:"",status:"ROLLED_BACK"})).toEqual(expect.arrayContaining(["INVALID_OPERATION_ID","INVALID_PLAN_TOKEN","DUPLICATE_CANDIDATES","MISSING_ROLLBACK_TIME"])));
});
