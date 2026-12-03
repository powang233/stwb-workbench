import { checksum } from "./protection.js";
import type {
  DecisionLog, DecisionRecord, KnowledgePackDiff, ProjectDocumentInput, ProjectLifecycle,
  ReviewAction, ReviewQueue, ReviewQueueItem, VersionedKnowledgePack
} from "./types.js";

function canonical(value:unknown):string{
  if(Array.isArray(value))return `[${value.map(canonical).join(",")}]`;
  if(value&&typeof value==="object")return `{${Object.entries(value as Record<string,unknown>).sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>`${JSON.stringify(k)}:${canonical(v)}`).join(",")}}`;
  return JSON.stringify(value);
}

export function projectContentHash(documents:readonly ProjectDocumentInput[]):string{
  const normalized=[...documents].sort((a,b)=>a.id.localeCompare(b.id)).map(x=>({id:x.id,text:x.document.text,sourceName:x.document.sourceName??"",metadata:x.document.metadata}));
  return checksum(canonical(normalized));
}

export function createDecisionLog(projectHash:string):DecisionLog{return {version:1,projectHash,records:[]};}

export function recordReviewDecision(log:DecisionLog,item:ReviewQueueItem,action:Exclude<ReviewAction,"VIEW_IMPACT">,actor:string,reason:string,decidedAt=new Date().toISOString()):DecisionLog{
  if(!actor.trim())throw new Error("决策人不能为空");if(!reason.trim())throw new Error("决策理由不能为空");if(!item.actions.includes(action))throw new Error(`审核项不允许动作: ${action}`);
  const record:DecisionRecord={itemId:item.id,token:item.token,kind:item.kind,action,actor:actor.trim(),reason:reason.trim(),decidedAt,projectHash:log.projectHash,...(item.sourceKey?{sourceKey:item.sourceKey}:{})};
  return {...log,records:[...log.records.filter(x=>x.itemId!==item.id),record]};
}

export function decisionsForProject(log:DecisionLog,currentProjectHash:string):{valid:DecisionRecord[];stale:DecisionRecord[]}{
  return {valid:log.records.filter(x=>x.projectHash===currentProjectHash),stale:log.records.filter(x=>x.projectHash!==currentProjectHash)};
}

export function updateReviewQueue(queue:ReviewQueue,log:DecisionLog,currentProjectHash:string):ReviewQueue{
  const {valid}=decisionsForProject(log,currentProjectHash);const decisions=new Map(valid.map(x=>[x.itemId,x]));
  return {...queue,items:queue.items.map(item=>{const decision=decisions.get(item.id);return decision?{...item,decision}:{...item};})};
}

export function deriveProjectLifecycle(queue:ReviewQueue,hasScan=true):ProjectLifecycle{
  if(!hasScan)return "UNSCANNED";
  const unresolved=queue.items.filter(x=>!x.decision);
  if(unresolved.some(x=>x.risk==="HIGH"))return "BLOCKED";
  if(queue.items.some(x=>x.kind==="DRIFT"&&(x.status==="DRIFTED"||x.status==="MISSING")&&!x.decision))return "DRIFTED";
  if(unresolved.length)return "NEEDS_REVIEW";
  return "READY";
}

export function diffKnowledgePacks(previous:VersionedKnowledgePack,next:VersionedKnowledgePack):KnowledgePackDiff{
  if(previous.id!==next.id)throw new Error("只能比较相同ID的知识包");const before=new Map((previous.commandTemplates??[]).map(x=>[x.token,canonical(x)]));const after=new Map((next.commandTemplates??[]).map(x=>[x.token,canonical(x)]));
  const added=[...after.keys()].filter(x=>!before.has(x)).sort();const removed=[...before.keys()].filter(x=>!after.has(x)).sort();const changed=[...after.keys()].filter(x=>before.has(x)&&before.get(x)!==after.get(x)).sort();
  return {version:1,packId:previous.id,fromRevision:previous.revision,toRevision:next.revision,added,removed,changed};
}

export function rollbackKnowledgePack(history:readonly VersionedKnowledgePack[],revision:number):VersionedKnowledgePack{
  const pack=history.find(x=>x.revision===revision);if(!pack)throw new Error(`未找到知识包修订版: ${revision}`);return pack;
}

export function screeningRulesetHash(value:unknown):string{
  return checksum(canonical(value));
}

export interface ReviewDecisionMigrationResult {log:DecisionLog;migrated:number;stale:DecisionRecord[];}
function sourceKeySignature(value:ReviewQueueItem["sourceKey"]):string|undefined{
  if(!value)return undefined;return canonical({version:value.version,documentId:value.documentId,sourceTextHash:value.sourceTextHash,kind:value.kind,start:value.start??null,end:value.end??null,normalizedShape:value.normalizedShape??null});
}
export function migrateReviewDecisions(
  previousQueue:ReviewQueue,nextQueue:ReviewQueue,log:DecisionLog,currentProjectHash:string
):ReviewDecisionMigrationResult{
  const nextById=new Map(nextQueue.items.map(item=>[item.id,item]));
  const nextBySourceKey=new Map<string,ReviewQueueItem[]>();const nextBySignature=new Map<string,ReviewQueueItem[]>();
  for(const item of nextQueue.items){const sourceSignature=sourceKeySignature(item.sourceKey);if(sourceSignature){const list=nextBySourceKey.get(sourceSignature)??[];list.push(item);nextBySourceKey.set(sourceSignature,list);}const key=`${item.kind}:${item.token}`;const list=nextBySignature.get(key)??[];list.push(item);nextBySignature.set(key,list);}
  const previousById=new Map(previousQueue.items.map(item=>[item.id,item]));const migrated:DecisionRecord[]=[];const stale:DecisionRecord[]=[];
  for(const record of log.records){
    const exact=nextById.get(record.itemId);if(exact){migrated.push({...record,projectHash:currentProjectHash,...(exact.sourceKey?{sourceKey:exact.sourceKey}:{})});continue;}
    const previous=previousById.get(record.itemId);const sourceSignature=sourceKeySignature(record.sourceKey??previous?.sourceKey);const sourceMatches=sourceSignature?(nextBySourceKey.get(sourceSignature)??[]):[];
    if(sourceMatches.length===1){const match=sourceMatches[0]!;migrated.push({...record,itemId:match.id,token:match.token,kind:match.kind,projectHash:currentProjectHash,...(match.sourceKey?{sourceKey:match.sourceKey}:{})});continue;}
    const signature=previous?`${previous.kind}:${previous.token}`:`${record.kind}:${record.token}`;const matches=nextBySignature.get(signature)??[];
    if(matches.length===1){const match=matches[0]!;migrated.push({...record,itemId:match.id,token:match.token,kind:match.kind,projectHash:currentProjectHash,...(match.sourceKey?{sourceKey:match.sourceKey}:{})});}else stale.push(record);
  }
  return {log:{version:1,projectHash:currentProjectHash,records:migrated},migrated:migrated.length,stale};
}

export function screeningRunId(projectHash:string,rulesetHash:string,coreVersion:string):string{
  return checksum(canonical({projectHash,rulesetHash,coreVersion}));
}

export type StaleDecisionResolutionAction="DROP"|"REBIND";
export interface StaleDecisionResolutionAudit {record:DecisionRecord;action:StaleDecisionResolutionAction;reason:string;resolvedAt:string;targetItemId?:string;}
export interface StaleDecisionResolutionResult {log:DecisionLog;stale:DecisionRecord[];audit:StaleDecisionResolutionAudit;}
export function resolveStaleDecision(
  log:DecisionLog,stale:readonly DecisionRecord[],record:DecisionRecord,
  action:StaleDecisionResolutionAction,target?:ReviewQueueItem,reason="人工复核",resolvedAt=new Date().toISOString()
):StaleDecisionResolutionResult{
  if(!reason.trim())throw new Error("复核理由不能为空");
  const remaining=stale.filter(item=>!(item.itemId===record.itemId&&item.decidedAt===record.decidedAt));
  if(action==="DROP")return {log,stale:remaining,audit:{record,action,reason:reason.trim(),resolvedAt}};
  if(!target)throw new Error("重新绑定决策必须指定目标审核项");
  if(!target.actions.includes(record.action))throw new Error(`目标审核项不允许原决策动作: ${record.action}`);
  const rebound:DecisionRecord={...record,itemId:target.id,token:target.token,kind:target.kind,projectHash:log.projectHash,...(target.sourceKey?{sourceKey:target.sourceKey}:{})};
  return {log:{...log,records:[...log.records.filter(item=>item.itemId!==target.id),rebound]},stale:remaining,audit:{record,action,reason:reason.trim(),resolvedAt,targetItemId:target.id}};
}
