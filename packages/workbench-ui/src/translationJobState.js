import {planTranslationBatches,summarizeBatchPlan} from "./translationBatchPlanner.js";
const TERMINAL=new Set(["COMPLETED","FAILED","CANCELLED","ROLLED_BACK"]);
const TRANSITIONS={
 DRAFT:["PREFLIGHT","CANCELLED"],PREFLIGHT:["BLOCKED","QUEUED","CANCELLED"],BLOCKED:["PREFLIGHT","CANCELLED"],
 QUEUED:["LEASED","CANCELLED"],LEASED:["RUNNING","QUEUED","CANCELLED"],RUNNING:["PAUSING","RETRY_WAIT","RATE_LIMITED","VALIDATING","PARTIAL","FAILED","CANCELLING"],
 PAUSING:["PAUSED","CANCELLING"],PAUSED:["QUEUED","CANCELLING"],RETRY_WAIT:["RUNNING","QUEUED","CANCELLING","FAILED"],RATE_LIMITED:["RETRY_WAIT","CANCELLING"],
 VALIDATING:["REVIEW_REQUIRED","COMMITTING","PARTIAL","FAILED","CANCELLING"],REVIEW_REQUIRED:["VALIDATING","COMMITTING","CANCELLING"],
 COMMITTING:["COMPLETED","PARTIAL","FAILED"],PARTIAL:["QUEUED","REVIEW_REQUIRED","COMMITTING","CANCELLING"],CANCELLING:["CANCELLED"],
 COMPLETED:["ROLLED_BACK"],FAILED:["QUEUED","ROLLED_BACK"],CANCELLED:["QUEUED","ROLLED_BACK"],ROLLED_BACK:[]
};
const now=()=>new Date().toISOString();
function hash(value){let h=2166136261;for(const ch of value){h^=ch.codePointAt(0);h=Math.imul(h,16777619)}return (h>>>0).toString(16).padStart(8,"0")}
export function unitIdentity(unit){const sourceHash=unit.sourceHash||hash(unit.source||"");const contextHash=unit.contextHash||hash(`${unit.leftContext||""}\u0000${unit.rightContext||""}\u0000${unit.role||""}`);return {unitId:unit.unitId||unit.id,sourceHash,contextHash,key:`${unit.unitId||unit.id}:${sourceHash}:${contextHash}`};}
export function createTranslationJob({id,projectHash,units,providerId,sourceLanguage="auto",targetLanguage,budget=null,priority=50,batchOptions={}}){const createdAt=now(),batchPlan=planTranslationBatches(units,batchOptions),batchSummary=summarizeBatchPlan(batchPlan);return {version:2,id,projectHash,status:"DRAFT",priority,providerId,sourceLanguage,targetLanguage,budget,batchOptions,batchSummary,createdAt,updatedAt:createdAt,revision:0,progress:{total:units.length,completed:0,failed:0,skipped:0,percent:0},units:units.map(unit=>({...unit,...unitIdentity(unit),status:"PENDING",attempts:[]})),events:[{id:`evt-${hash(`${id}|${createdAt}|created`)}`,at:createdAt,from:null,to:"DRAFT",reason:"JOB_CREATED",actor:"user"}],checkpoint:null};}
export function canTransition(from,to){return (TRANSITIONS[from]||[]).includes(to)}
export function transitionTranslationJob(job,to,{reason,actor="system",checkpointId=null,details=null}={}){if(!canTransition(job.status,to))throw new Error(`非法翻译任务状态转换: ${job.status} -> ${to}`);const at=now(),event={id:`evt-${hash(`${job.id}|${job.revision+1}|${job.status}|${to}|${at}`)}`,at,from:job.status,to,reason:reason||`${job.status}_TO_${to}`,actor,...(checkpointId?{checkpointId}:{}),...(details?{details}:{})};return {...job,status:to,updatedAt:at,revision:job.revision+1,events:[...job.events,event]};}
export function checkpointTranslationJob(job,unitResults=[],reason="PROGRESS"){const at=now(),results=new Map(unitResults.map(item=>[item.unitId,item])),units=job.units.map(unit=>results.has(unit.unitId)?{...unit,...results.get(unit.unitId),attempts:[...(unit.attempts||[]),...(results.get(unit.unitId).attempts||[])]}:unit);const completed=units.filter(x=>["VALIDATED","COMPLETED","SKIPPED"].includes(x.status)).length,failed=units.filter(x=>x.status==="FAILED").length,skipped=units.filter(x=>x.status==="SKIPPED").length;const checkpoint={id:`cp-${hash(`${job.id}|${job.revision}|${at}|${completed}|${failed}`)}`,at,reason,completed,failed,skipped,unitKeys:units.filter(x=>x.status!=="PENDING").map(x=>x.key)};return {...job,units,checkpoint,updatedAt:at,revision:job.revision+1,progress:{total:units.length,completed,failed,skipped,percent:units.length?Math.round((completed+failed)/units.length*100):100}};}
export function resumableUnits(job,currentUnits){const byKey=new Map(job.units.map(x=>[x.key,x]));return currentUnits.map(unit=>({...unit,...unitIdentity(unit)})).filter(unit=>{const prior=byKey.get(unit.key);return !prior||!["VALIDATED","COMPLETED","SKIPPED"].includes(prior.status)});}

export function recordRuntimeEvent(job,event){
 if(!event||!job)return job;
 const details={unitId:event.unitId,attempt:event.attempt,nextAttempt:event.nextAttempt,delayMs:event.delayMs,errorKind:event.errorKind,httpStatus:event.classification?.status};
 if(event.type==="rate-limited"&&job.status==="RUNNING")return transitionTranslationJob(job,"RATE_LIMITED",{reason:"PROVIDER_RATE_LIMIT",actor:"provider",details});
 if(event.type==="retry-wait"){
  let next=job;if(next.status==="RUNNING"&&event.errorKind!=="RATE_LIMITED")next=transitionTranslationJob(next,"RETRY_WAIT",{reason:"TRANSIENT_RETRY_WAIT",actor:"workbench",details});
  else if(next.status==="RATE_LIMITED")next=transitionTranslationJob(next,"RETRY_WAIT",{reason:"RATE_LIMIT_RETRY_WAIT",actor:"workbench",details});
  const nextRetryAt=new Date(Date.now()+Math.max(0,event.delayMs||0)).toISOString();return {...next,retry:{unitId:event.unitId,attempt:event.attempt,nextAttempt:event.nextAttempt,delayMs:event.delayMs||0,errorKind:event.errorKind,nextRetryAt}};
 }
 if(event.type==="retry-resumed"&&job.status==="RETRY_WAIT")return {...transitionTranslationJob(job,"RUNNING",{reason:"RETRY_RESUMED",actor:"workbench",details}),retry:null};
 return job;
}

export function isTerminalJob(job){return TERMINAL.has(job.status)}
