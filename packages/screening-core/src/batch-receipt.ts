export interface BatchOperationReceipt {
  operationId:string;
  suggestionId:string;
  planToken:string;
  command:string;
  slotKey:string;
  role:string;
  action:"CLASSIFY_UNKNOWN"|"PROTECT_UNKNOWN";
  candidateCount:number;
  candidateIds:string[];
  appliedAt:string;
  status:"APPLIED"|"ROLLED_BACK";
  postStateToken?:string;
  rolledBackAt?:string;
}

export function validateBatchReceipt(receipt:BatchOperationReceipt):string[]{
  const issues:string[]=[];
  if(!/^batch-/.test(receipt.operationId))issues.push("INVALID_OPERATION_ID");
  if(!/^plan-/.test(receipt.planToken))issues.push("INVALID_PLAN_TOKEN");
  if(receipt.candidateCount!==receipt.candidateIds.length)issues.push("CANDIDATE_COUNT_MISMATCH");
  if(new Set(receipt.candidateIds).size!==receipt.candidateIds.length)issues.push("DUPLICATE_CANDIDATES");
  if(receipt.status==="APPLIED"&&!/^state-/.test(receipt.postStateToken??""))issues.push("INVALID_POST_STATE_TOKEN");
  if(receipt.status==="ROLLED_BACK"&&!receipt.rolledBackAt)issues.push("MISSING_ROLLBACK_TIME");
  return issues;
}
