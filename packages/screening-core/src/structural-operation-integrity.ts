export type StructuralIntegritySeverity="ERROR"|"WARNING";
export interface StructuralIntegrityIssue {id:string;severity:StructuralIntegritySeverity;operationId:string;code:string;message:string;}
export interface StructuralOperationIntegrityReport {version:1;ok:boolean;issues:StructuralIntegrityIssue[];summary:{errors:number;warnings:number;operations:number};}
export function validateStructuralOperationIntegrity(operations:readonly any[],queue:readonly any[],samples:readonly any[],finalizeAudits:readonly any[]=[],rollbackAudits:readonly any[]=[],dispositionAudits:readonly any[]=[]):StructuralOperationIntegrityReport{
 const issues:StructuralIntegrityIssue[]=[];const ids=new Set<string>();
 const issue=(severity:StructuralIntegritySeverity,operationId:string,code:string,message:string)=>issues.push({id:`integrity:${operationId}:${code}`,severity,operationId,code,message});
 for(const operation of operations){const id=String(operation.operationId||"");if(!id){issue("ERROR","unknown","MISSING_OPERATION_ID","结构预分类操作缺少operationId");continue;}if(ids.has(id))issue("ERROR",id,"DUPLICATE_OPERATION_ID","存在重复的结构预分类operationId");ids.add(id);const items=queue.filter(item=>item.operationId===id),operationSamples=samples.filter(item=>item.operationId===id),finalAudit=finalizeAudits.some(item=>item.operationId===id&&item.status==="FINALIZED"),rollbackAudit=rollbackAudits.some(item=>item.operationId===id&&item.status==="ROLLED_BACK"),dispositionAudit=dispositionAudits.some(item=>item.operationId===id&&item.status==="DISCARDED");
  if(operation.status==="PENDING_SAMPLE"&&(!operationSamples.length||!operationSamples.some(item=>item.status==="PENDING")))issue("ERROR",id,"PENDING_WITHOUT_SAMPLE","PENDING_SAMPLE操作没有待审核样本");
  if(operation.status==="SAMPLE_PASSED"&&operationSamples.some(item=>item.status!=="ACCEPTED"))issue("ERROR",id,"PASSED_WITH_UNACCEPTED_SAMPLE","SAMPLE_PASSED操作仍包含非ACCEPTED样本");
  if(operation.status==="FAILED_ISOLATED"&&(!items.length||items.some(item=>item.status!=="ISOLATED")))issue("ERROR",id,"FAILED_WITHOUT_FULL_ISOLATION","FAILED_ISOLATED操作没有完整隔离全部候选");
  if(operation.status==="FINALIZED"&&(!items.length||items.some(item=>item.status!=="APPLIED")||!finalAudit))issue("ERROR",id,"FINALIZED_INCOMPLETE","FINALIZED操作缺少APPLIED候选或最终确认审计");
  if(operation.status==="ROLLED_BACK"&&(!items.length||items.some(item=>item.status!=="ROLLED_BACK")||!rollbackAudit))issue("ERROR",id,"ROLLBACK_INCOMPLETE","ROLLED_BACK操作缺少回滚候选或回滚审计");
  if(operation.status==="FAILED_DISCARDED"&&(!items.length||items.some(item=>item.status!=="DISCARDED")||!dispositionAudit))issue("ERROR",id,"DISPOSITION_INCOMPLETE","FAILED_DISCARDED操作缺少丢弃候选或处置审计");
 }
 for(const item of [...queue,...samples])if(item.operationId&&!ids.has(item.operationId))issue("ERROR",item.operationId,"ORPHAN_RECORD","存在没有对应操作的结构预分类记录");
 const errors=issues.filter(item=>item.severity==="ERROR").length,warnings=issues.length-errors;return {version:1,ok:errors===0,issues,summary:{errors,warnings,operations:operations.length}};
}
