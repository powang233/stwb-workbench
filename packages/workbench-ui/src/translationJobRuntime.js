import {checkpointTranslationJob,createTranslationJob,recordRuntimeEvent,resumableUnits,transitionTranslationJob} from "./translationJobState.js";
function toUnit(unit){return {unitId:unit.unitId||unit.id,source:unit.source||unit.text||"",leftContext:unit.leftContext||"",rightContext:unit.rightContext||"",role:unit.role||"TEXT",...unit};}
export function ensurePersistentJob(task,storedJob,{projectHash,providerId="browser",sourceLanguage="auto",targetLanguage="zh-Hans",batchOptions={}}={}){
 const requestedSourceLanguage=task.sourceLanguage||sourceLanguage||"auto",requestedTargetLanguage=task.targetLanguage||targetLanguage;
 if(storedJob?.version===2&&storedJob.id===task.id){
  if(storedJob.targetLanguage&&storedJob.targetLanguage!==requestedTargetLanguage)throw new Error(`任务目标语言已从 ${storedJob.targetLanguage} 改为 ${requestedTargetLanguage}，不能沿用旧检查点，请创建新任务`);
  if(storedJob.sourceLanguage&&storedJob.sourceLanguage!==requestedSourceLanguage)throw new Error(`任务源语言已从 ${storedJob.sourceLanguage} 改为 ${requestedSourceLanguage}，不能沿用旧检查点，请创建新任务`);
  return {...storedJob,sourceLanguage:storedJob.sourceLanguage||requestedSourceLanguage,targetLanguage:storedJob.targetLanguage||requestedTargetLanguage};
 }
 return createTranslationJob({id:task.id,projectHash:projectHash||task.projectHash,units:(task.units||[]).map(toUnit),providerId,sourceLanguage:requestedSourceLanguage,targetLanguage:requestedTargetLanguage,priority:task.priority||50,batchOptions});
}
export function queuePersistentJob(job){let next=job;if(["FAILED","CANCELLED","PAUSED","PARTIAL"].includes(next.status))return transitionTranslationJob(next,"QUEUED",{reason:"USER_RESUME",actor:"user"});if(next.status==="DRAFT")next=transitionTranslationJob(next,"PREFLIGHT",{reason:"PREFLIGHT_STARTED",actor:"system"});if(next.status==="PREFLIGHT")next=transitionTranslationJob(next,"QUEUED",{reason:"PREFLIGHT_PASSED",actor:"system"});return next;}
export function startPersistentJob(job){let next=queuePersistentJob(job);if(next.status==="QUEUED")next=transitionTranslationJob(next,"LEASED",{reason:"LEASE_ACQUIRED",actor:"workbench"});if(next.status==="LEASED")next=transitionTranslationJob(next,"RUNNING",{reason:"BROWSER_RUN_STARTED",actor:"workbench"});return next;}
export function requestPause(job){return job.status==="RUNNING"?transitionTranslationJob(job,"PAUSING",{reason:"USER_PAUSE",actor:"user"}):job;}
export function completePause(job,unitResults=[]){let next=checkpointTranslationJob(job,unitResults,"USER_PAUSE");if(next.status==="PAUSING")next=transitionTranslationJob(next,"PAUSED",{reason:"SAFE_BOUNDARY_REACHED",actor:"workbench",checkpointId:next.checkpoint?.id});return next;}
export function requestCancel(job){return ["RUNNING","PAUSING","PAUSED","QUEUED","LEASED","PARTIAL"].includes(job.status)?transitionTranslationJob(job,"CANCELLING",{reason:"USER_CANCEL",actor:"user"}):job;}
export function completeCancel(job,unitResults=[]){let next=checkpointTranslationJob(job,unitResults,"USER_CANCEL");if(next.status==="CANCELLING")next=transitionTranslationJob(next,"CANCELLED",{reason:"CANCELLED_AT_SAFE_BOUNDARY",actor:"workbench",checkpointId:next.checkpoint?.id});return next;}
export function finishPersistentJob(job,result){let next=checkpointTranslationJob(job,result.unitResults||[],result.status==="paused"?"PAUSED":"RUN_FINISHED");if(result.status==="paused")return completePause(next);if(next.status==="RUNNING")next=transitionTranslationJob(next,"VALIDATING",{reason:"UNITS_FINISHED",actor:"workbench",checkpointId:next.checkpoint?.id});if(next.status==="VALIDATING")next=transitionTranslationJob(next,result.failed?"PARTIAL":"COMMITTING",{reason:result.failed?"SOME_UNITS_FAILED":"VALIDATION_PASSED",actor:"workbench"});if(next.status==="COMMITTING")next=transitionTranslationJob(next,"COMPLETED",{reason:"RESULTS_COMMITTED",actor:"workbench"});return next;}
export function unitsForResume(job,task){return resumableUnits(job,(task.units||[]).map(toUnit));}

export function applyPersistentRuntimeEvent(job,event){return recordRuntimeEvent(job,event);}
