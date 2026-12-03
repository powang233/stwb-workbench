import {translateWithContext} from "./translationPipeline.js";
import {classifyTranslationError,retryDelayMs} from "./translationRetryPolicy.js";

const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
export async function runBrowserTranslationTask({task,settings,existing={},onProgress,onEvent,shouldPause,signal,maxAttempts=4,sleepFn=sleep,random=Math.random}){
  const translations={...existing};const unitResults=[];let completed=0,failed=0,characters=0;
  for(const unit of task.units){
    if(signal?.aborted)throw new DOMException("任务已取消","AbortError");
    if(shouldPause?.()){onEvent?.({type:"paused",reason:"USER_PAUSE",at:new Date().toISOString(),completed,failed});return {translations,unitResults,completed,failed,total:task.units.length,characters,status:"paused",finishedAt:new Date().toISOString()};}
    onEvent?.({type:"unit-started",unitId:unit.unitId,at:new Date().toISOString()});
    if(translations[unit.unitId]){completed++;unitResults.push({unitId:unit.unitId,status:"SKIPPED",translation:translations[unit.unitId]});continue;}
    let lastError=null;const attempts=[];
    for(let attempt=1;attempt<=maxAttempts;attempt++){
      try{
        const result=await translateWithContext({text:unit.source,kind:unit.label||"通用文本",settings});
        if(!result.validation?.ok)throw Object.assign(new Error(result.validation?.errors?.join("；")||"翻译校验失败"),{retryable:false});
        translations[unit.unitId]=result.translation;completed++;characters+=unit.source.length;
        attempts.push({attempt,status:"VALIDATED",at:new Date().toISOString()});
        unitResults.push({unitId:unit.unitId,status:"VALIDATED",attempts,translation:result.translation,providerId:result.raw?.providerId||result.raw?.provider||settings.provider,model:result.raw?.model||settings.model||null,requestId:result.raw?.requestId||null,attempt,validatedAt:new Date().toISOString()});lastError=null;break;
      }catch(error){lastError=error;const classification=classifyTranslationError(error);const attemptRecord={attempt,status:"FAILED",at:new Date().toISOString(),error:error?.message||String(error),errorKind:classification.kind,httpStatus:classification.status};attempts.push(attemptRecord);onEvent?.({type:classification.kind==="RATE_LIMITED"?"rate-limited":"attempt-failed",unitId:unit.unitId,attempt,classification,at:attemptRecord.at});if(attempt>=maxAttempts||!classification.retryable)break;const delayMs=retryDelayMs({attempt,classification,random});onEvent?.({type:"retry-wait",unitId:unit.unitId,attempt,nextAttempt:attempt+1,delayMs,errorKind:classification.kind,at:new Date().toISOString()});await sleepFn(delayMs);onEvent?.({type:"retry-resumed",unitId:unit.unitId,attempt:attempt+1,at:new Date().toISOString()});}
    }
    if(lastError){failed++;const classification=classifyTranslationError(lastError);unitResults.push({unitId:unit.unitId,status:"FAILED",attempts,error:lastError.message||String(lastError),errorKind:classification.kind,httpStatus:classification.status});}
    onEvent?.({type:lastError?"unit-failed":"unit-completed",unitId:unit.unitId,at:new Date().toISOString()});
    onProgress?.({completed,failed,total:task.units.length,characters,percent:Math.round((completed+failed)/task.units.length*100)});
  }
  return {translations,unitResults,completed,failed,total:task.units.length,characters,status:failed?"failed":"completed",finishedAt:new Date().toISOString()};
}
