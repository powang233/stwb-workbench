import {executeAdaptiveBatches,planTranslationBatches} from "./translationBatchPlanner.js";
import {translateBatchWithContext} from "./translationPipeline.js";
export async function runBatchTranslationTask({task,settings,existing={},onEvent,signal,batchOptions={}}){
  const translations={...existing},unitResults=[];const pending=(task.units||[]).filter(unit=>!translations[unit.unitId]);
  const batches=planTranslationBatches(pending,batchOptions);
  const completedResults=await executeAdaptiveBatches(batches,{onEvent,translateBatch:async batch=>{
    if(signal?.aborted)throw new DOMException("任务已取消","AbortError");
    const response=await translateBatchWithContext({items:batch.units,settings});
    for(const result of response.results){if(!result.validation?.ok)throw Object.assign(new Error(result.validation?.errors?.join("；")||"批次翻译校验失败"),{retryable:false});translations[result.unitId]=result.translation;unitResults.push({unitId:result.unitId,status:"VALIDATED",translation:result.translation,attempts:[{attempt:1,status:"VALIDATED",at:new Date().toISOString()}],providerId:result.raw?.providerId||settings.provider,model:result.raw?.model||settings.model||null});}
    return {unitIds:response.results.map(result=>result.unitId)};
  }});
  for(const unit of task.units||[])if(existing[unit.unitId])unitResults.push({unitId:unit.unitId,status:"SKIPPED",translation:existing[unit.unitId]});
  return {translations,unitResults,completed:unitResults.filter(item=>item.status!=="FAILED").length,failed:0,total:task.units.length,status:"completed",batches:completedResults.length,finishedAt:new Date().toISOString()};
}
