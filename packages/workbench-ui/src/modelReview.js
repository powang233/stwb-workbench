import {loadTranslationSettings} from "./translationPipeline.js";

const ROLES=new Set(["TEXT","RESOURCE","ENTITY","FLOW_TARGET","DATA","UNKNOWN"]);
export function buildModelReviewPayload(items,settings=loadTranslationSettings()){
  return {schema:"stwb.review-request.v1",provider:settings.provider,model:settings.model||null,sourceLanguage:settings.sourceLanguage||"auto",instructions:["只判断候选是否应翻译，不翻译内容本身","逐项返回 itemId、role、confidence、reason","role 只能是 TEXT RESOURCE ENTITY FLOW_TARGET DATA UNKNOWN","reason 限长 40 字以内，仅一句话说明判断依据","不确定时返回 UNKNOWN，禁止猜测"],items:items.map(item=>({itemId:item.id,raw:item.unknown?.raw||item.token,leftContext:item.unknown?.commandIntent?.command||"",rightContext:item.unknown?.shape||"",risk:item.risk,command:item.unknown?.commandIntent?.command||null,slot:item.unknown?.commandIntent?.slot?.key||null,ruleHypothesis:item.unknown?.commandIntent?.primary||null}))};
}
export function normalizeModelReviewResponse(data,requestedIds){
  const rows=Array.isArray(data)?data:Array.isArray(data?.reviews)?data.reviews:Array.isArray(data?.items)?data.items:[];
  const allowed=new Set(requestedIds);const seen=new Set();const results=[];
  for(const row of rows){const itemId=String(row?.itemId||"");const role=String(row?.role||"UNKNOWN").toUpperCase();const confidence=Math.max(0,Math.min(1,Number(row?.confidence)||0));if(!allowed.has(itemId)||seen.has(itemId)||!ROLES.has(role))continue;seen.add(itemId);results.push({itemId,role,confidence,reason:String(row?.reason||"模型未提供理由").slice(0,40)});}
  return {results,missing:requestedIds.filter(id=>!seen.has(id))};
}
export function modelReviewDecision(item,result,{autoThreshold=.98,manualThreshold=.75}={}){
  const ruleRole=item.unknown?.commandIntent?.primary;
  const inferred=ruleRole==="TEXT_OUTPUT"||ruleRole==="CHOICE_OUTPUT"?"TEXT":ruleRole==="RESOURCE_REFERENCE"?"RESOURCE":ruleRole==="ENTITY_REFERENCE"?"ENTITY":ruleRole==="FLOW_CONTROL"?"FLOW_TARGET":ruleRole==="DATA_ASSIGNMENT"?"DATA":null;
  const agreement=!inferred||inferred===result.role;
  const auto=result.role!=="UNKNOWN"&&result.confidence>=autoThreshold&&agreement&&item.risk!=="HIGH";
  const review=!auto&&(result.role==="UNKNOWN"||result.confidence<manualThreshold||!agreement||item.risk==="HIGH");
  return {auto,review,agreement,action:result.role==="TEXT"?"CLASSIFY_UNKNOWN":result.role==="UNKNOWN"?"KEEP_UNKNOWN":"PROTECT_UNKNOWN",semanticRole:result.role};
}
export async function requestModelReview(items,settings=loadTranslationSettings(),{timeoutMs=45000,signal}={}){
  if(!settings.endpoint)throw new Error("请先配置模型审核代理地址");
  const payload=buildModelReviewPayload(items,settings);const controller=new AbortController();const forward=()=>controller.abort();if(signal){if(signal.aborted)controller.abort();else signal.addEventListener("abort",forward,{once:true});}const timer=setTimeout(()=>controller.abort(),timeoutMs);
  try{const response=await fetch(settings.endpoint,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload),signal:controller.signal});if(!response.ok)throw new Error(`模型审核服务返回 HTTP ${response.status}`);return normalizeModelReviewResponse(await response.json(),items.map(item=>item.id));}catch(error){if(signal?.aborted)throw new Error("模型审核已停止");if(error?.name==="AbortError")throw new Error("模型审核请求超时");throw error}finally{clearTimeout(timer);if(signal)signal.removeEventListener("abort",forward)}
}

export function mergeModelReviewPasses(first,second,requestedIds,{minimumConfidence=.98}={}){
  const a=new Map(first.results.map(item=>[item.itemId,item]));
  const b=new Map(second.results.map(item=>[item.itemId,item]));
  const consensus=[];const conflicts=[];
  for(const itemId of requestedIds){const left=a.get(itemId),right=b.get(itemId);if(!left||!right){conflicts.push({itemId,reason:"模型复核缺少返回项",first:left||null,second:right||null});continue;}if(left.role!==right.role){conflicts.push({itemId,reason:"两次模型审核角色不一致",first:left,second:right});continue;}const confidence=Math.min(left.confidence,right.confidence);if(confidence<minimumConfidence){conflicts.push({itemId,reason:`双次审核最低得分 ${confidence.toFixed(3)} 未达到 ${minimumConfidence}`,first:left,second:right});continue;}consensus.push({itemId,role:left.role,confidence,reason:`双次一致：${left.reason}；复核：${right.reason}`.slice(0,500),passes:2});}
  return {results:consensus,conflicts,missing:[...new Set([...first.missing,...second.missing])]};
}

export async function requestModelReviewConsensus(items,settings=loadTranslationSettings(),options={}){
  const passes=Math.max(1,Math.trunc(Number(options.passes)||2));
  if(passes<=1){const single=await requestModelReview(items,settings,options);return {results:single.results.map(result=>({...result,passes:1})),conflicts:[],missing:single.missing};}
  const first=await requestModelReview(items,settings,options);
  const second=await requestModelReview(items,settings,options);
  return mergeModelReviewPasses(first,second,items.map(item=>item.id),{minimumConfidence:options.minimumConfidence??.98});
}

export async function runModelReviewBatches({project,settings=loadTranslationSettings(),batchSize=50,passes=2,onBatch,options={}}){
  let current=project;let processed=0;let autoApplied=0;let suggested=0;let batches=0;const conflicts=[];const reviewedIds=new Set();
  const unresolvedCount=state=>state.reviewQueue.items.filter(item=>!item.decision&&item.kind==="UNKNOWN_ITEM").length;
  while(batches<(options.maxBatches??200)){if(options.signal?.aborted)throw new Error("模型审核已停止");batches++;const items=current.reviewQueue.items.filter(item=>!item.decision&&item.kind==="UNKNOWN_ITEM"&&!reviewedIds.has(item.id)).slice(0,batchSize);if(!items.length)break;
    items.forEach(item=>reviewedIds.add(item.id));
    const response=await requestModelReviewConsensus(items,settings,{...options,passes});
    const next=await onBatch(current,response.results,response);
    current=next;processed+=items.length;
    const appliedThisBatch=next.modelReview?.applied?.length||0;autoApplied+=appliedThisBatch;
    const suggestedThisBatch=next.modelReview?.suggested||0;suggested+=suggestedThisBatch;
    conflicts.push(...response.conflicts);
    if(options.stopOnNoProgress===false)continue;
    if(appliedThisBatch===0&&suggestedThisBatch===0)break;
  }
  return {project:current,summary:{processed,autoApplied,suggested,batches,manualRequired:current.reviewQueue.items.filter(item=>!item.decision&&item.kind==="UNKNOWN_ITEM").length,conflicts,finishedAt:new Date().toISOString()}};
}
