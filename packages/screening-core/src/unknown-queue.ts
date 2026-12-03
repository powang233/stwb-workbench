import { previewUnknownOverrides } from "./unknown-review.js";
import { checksum } from "./protection.js";
import type {
  ReviewQueue, ReviewQueueItem, Segment, UnknownAction, UnknownOverrideRule,
  UnknownReviewReport, UnknownRuleScope
} from "./types.js";

export interface UnknownQueueOptions {
  projectHash:string;
  actor?:string;
  documentId?:string;
  itemRiskThreshold?:number;
  clusterRiskThreshold?:number;
}

function ruleForItem(id:string,item:UnknownReviewReport["items"][number],action:UnknownAction,scope:UnknownRuleScope,projectHash:string,actor:string,documentId:string,sourceTextHash:string):UnknownOverrideRule{
  const base={id,scope,action,status:"ENABLED" as const,actor,reason:"UNKNOWN review preview",projectHash};
  if(scope==="SEGMENT")return {...base,documentId,sourceTextHash,start:item.start,end:item.end};
  if(scope==="EXACT_TEXT")return {...base,exactText:item.raw};
  return {...base,shape:item.normalizedShape};
}

function occurrenceEvidence(text:string,documentId:string,item:UnknownReviewReport["items"][number]){
  const radius=140;const start=Math.max(0,item.start);const end=Math.max(start,item.end);
  const before=text.slice(0,start);const line=1+before.split(/\r?\n/).length-1;
  const leftStart=Math.max(0,start-radius);const rightEnd=Math.min(text.length,end+radius);
  const lineStart=Math.max(0,text.lastIndexOf("\n",Math.max(0,start-1))+1);
  const nextBreak=text.indexOf("\n",end);const lineEnd=nextBreak<0?text.length:nextBreak;
  const lines=text.split(/\r?\n/);const contextStartLine=Math.max(1,line-3);const contextEndLine=Math.min(lines.length,line+3);
  const contextBlock=lines.slice(contextStartLine-1,contextEndLine).map((value,index)=>`${contextStartLine+index}: ${value}`).join("\n");
  return {documentId,segmentId:item.segmentId,start,end,line,leftContext:text.slice(leftStart,start),raw:text.slice(start,end)||item.raw,rightContext:text.slice(end,rightEnd),rawLine:text.slice(lineStart,lineEnd),contextBlock,contextStartLine,contextEndLine};
}

function riskForUnknown(count:number,rawLength:number,threshold:number):ReviewQueueItem["risk"]{
  if(count>=threshold||rawLength>=500)return "HIGH";
  if(count>=3||rawLength>=120)return "MEDIUM";
  return "LOW";
}

export function buildUnknownReviewQueue(
  text:string,segments:readonly Segment[],report:UnknownReviewReport,
  options:UnknownQueueOptions
):ReviewQueue{
  const actor=options.actor??"reviewer";const sourceTextHash=checksum(text);const documentId=options.documentId??"unknown-document";const itemIdPrefix=options.documentId?`${options.documentId}:`:"";const itemThreshold=options.itemRiskThreshold??20;const clusterThreshold=options.clusterRiskThreshold??50;const items:ReviewQueueItem[]=[];
  for(const item of report.items){
    const rule=ruleForItem(`preview-item-${item.segmentId.toLowerCase()}`,item,"KEEP_UNKNOWN","SEGMENT",options.projectHash,actor,documentId,sourceTextHash);
    const impact=previewUnknownOverrides(text,segments,[rule],documentId,sourceTextHash);
    items.push({id:`unknown-item:${itemIdPrefix}${item.segmentId}`,sourceKey:{version:1,documentId,sourceTextHash,kind:"UNKNOWN_ITEM",start:item.start,end:item.end,normalizedShape:item.normalizedShape},kind:"UNKNOWN_ITEM",token:item.segmentId,status:"UNKNOWN",reason:`单项UNKNOWN: ${item.raw.slice(0,120)}`,risk:riskForUnknown(1,item.raw.length,itemThreshold),actions:["CLASSIFY_UNKNOWN","PROTECT_UNKNOWN","KEEP_UNKNOWN","VIEW_IMPACT"],impact,unknown:{scope:"SEGMENT",raw:item.raw,shape:item.normalizedShape,count:1,start:item.start,end:item.end,occurrences:[occurrenceEvidence(text,documentId,item)],...(item.commandIntent?{commandIntent:item.commandIntent}:{})}});
  }
  for(const cluster of report.clusters){if(cluster.count<2)continue;const member=report.items.find(x=>x.segmentId===cluster.segmentIds[0]);if(!member)continue;
    const rule=ruleForItem(`preview-cluster-${cluster.segmentIds[0]!.toLowerCase()}`,member,"KEEP_UNKNOWN","NORMALIZED_SHAPE",options.projectHash,actor,documentId,sourceTextHash);const impact=previewUnknownOverrides(text,segments,[rule],documentId,sourceTextHash);
    items.push({id:`unknown-cluster:${itemIdPrefix}${cluster.id}`,sourceKey:{version:1,documentId,sourceTextHash,kind:"UNKNOWN_CLUSTER",normalizedShape:cluster.shape},kind:"UNKNOWN_CLUSTER",token:cluster.shape,status:"UNKNOWN_CLUSTER",reason:`同形UNKNOWN ${cluster.count}项`,risk:riskForUnknown(cluster.count,cluster.samples.reduce((n,x)=>n+x.length,0),clusterThreshold),actions:["CLASSIFY_UNKNOWN","PROTECT_UNKNOWN","KEEP_UNKNOWN","VIEW_IMPACT"],impact,unknown:{scope:"NORMALIZED_SHAPE",shape:member.normalizedShape,count:cluster.count,samples:cluster.samples,occurrences:cluster.segmentIds.slice(0,8).map(id=>report.items.find(x=>x.segmentId===id)).filter((x):x is UnknownReviewReport["items"][number]=>Boolean(x)).map(x=>occurrenceEvidence(text,documentId,x)),...(member.commandIntent?{commandIntent:member.commandIntent}:{})}});
  }
  items.sort((a,b)=>({HIGH:0,MEDIUM:1,LOW:2}[a.risk]-{HIGH:0,MEDIUM:1,LOW:2}[b.risk])||(b.unknown?.count??0)-(a.unknown?.count??0)||a.id.localeCompare(b.id));
  return {version:1,items,summary:{high:items.filter(x=>x.risk==="HIGH").length,medium:items.filter(x=>x.risk==="MEDIUM").length,low:items.filter(x=>x.risk==="LOW").length}};
}

export function mergeReviewQueues(...queues:readonly ReviewQueue[]):ReviewQueue{
  const byId=new Map<string,ReviewQueueItem>();for(const queue of queues)for(const item of queue.items)byId.set(item.id,item);const items=[...byId.values()].sort((a,b)=>({HIGH:0,MEDIUM:1,LOW:2}[a.risk]-{HIGH:0,MEDIUM:1,LOW:2}[b.risk])||a.id.localeCompare(b.id));
  return {version:1,items,summary:{high:items.filter(x=>x.risk==="HIGH").length,medium:items.filter(x=>x.risk==="MEDIUM").length,low:items.filter(x=>x.risk==="LOW").length}};
}

export function unknownDecisionToRule(
  item:ReviewQueueItem,action:UnknownAction,scope:UnknownRuleScope,
  actor:string,reason:string,projectHash:string,id=`unknown-${Date.now()}`
):UnknownOverrideRule{
  if(item.kind!=="UNKNOWN_ITEM"&&item.kind!=="UNKNOWN_CLUSTER")throw new Error("审核项不是UNKNOWN类型");if(!item.unknown)throw new Error("UNKNOWN审核项缺少载荷");
  const base={id,scope,action,status:"ENABLED" as const,actor,reason,projectHash};
  if(scope==="SEGMENT"){
    if(item.kind==="UNKNOWN_CLUSTER")throw new Error("UNKNOWN聚类不能直接生成区段规则");
    if(item.unknown.start===undefined||item.unknown.end===undefined||!item.sourceKey?.documentId||!item.sourceKey.sourceTextHash)throw new Error("区段规则缺少文档来源身份");return {...base,documentId:item.sourceKey.documentId,sourceTextHash:item.sourceKey.sourceTextHash,start:item.unknown.start,end:item.unknown.end};
  }
  if(scope==="EXACT_TEXT"){
    if(!item.unknown.raw)throw new Error("审核项缺少精确文本");return {...base,exactText:item.unknown.raw};
  }
  return {...base,shape:item.unknown.shape};
}
