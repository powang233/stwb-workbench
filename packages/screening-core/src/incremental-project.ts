import { checksum } from "./protection.js";
import { discoverCommandTemplates } from "./template-discovery.js";
import type {
  FileTemplateSnapshot, IncrementalProjectAnalysis, ProjectDocumentInput,
  ReviewQueue, ReviewQueueItem, TemplateDiscoveryReport
} from "./types.js";

const fileHash=(item:ProjectDocumentInput)=>checksum(`${item.id}\u0000${item.document.sourceName??""}\u0000${item.document.text}\u0000${JSON.stringify(item.document.metadata)}`);

export function createFileTemplateSnapshot(item:ProjectDocumentInput):FileTemplateSnapshot{
  return {id:item.id,contentHash:fileHash(item),sourceName:item.document.sourceName??"",report:discoverCommandTemplates(item.document.text)};
}

export function buildFileTemplateSnapshots(documents:readonly ProjectDocumentInput[]):Record<string,FileTemplateSnapshot>{
  return Object.fromEntries(documents.map(item=>[item.id,createFileTemplateSnapshot(item)]));
}

export function diffProjectFiles(previous:Readonly<Record<string,FileTemplateSnapshot>>,documents:readonly ProjectDocumentInput[]){
  const currentIds=new Set(documents.map(x=>x.id));const added:string[]=[];const changed:string[]=[];const unchanged:string[]=[];
  for(const item of documents){const prior=previous[item.id];if(!prior)added.push(item.id);else if(prior.contentHash===fileHash(item))unchanged.push(item.id);else changed.push(item.id);}
  const removed=Object.keys(previous).filter(id=>!currentIds.has(id));return {added,changed,removed,unchanged};
}

function tokensOf(report:TemplateDiscoveryReport|undefined):Set<string>{return new Set(report?.templates.map(x=>x.token)??[]);}

export function analyzeProjectIncrementally(previous:Readonly<Record<string,FileTemplateSnapshot>>,documents:readonly ProjectDocumentInput[]):IncrementalProjectAnalysis{
  const files=diffProjectFiles(previous,documents);const snapshots:Record<string,FileTemplateSnapshot>={};
  for(const item of documents){snapshots[item.id]=files.unchanged.includes(item.id)?previous[item.id]!:createFileTemplateSnapshot(item);}
  const affected=new Set<string>();
  for(const id of [...files.changed,...files.removed])for(const token of tokensOf(previous[id]?.report))affected.add(token);
  for(const id of [...files.changed,...files.added])for(const token of tokensOf(snapshots[id]?.report))affected.add(token);
  const reverseIndex:Record<string,string[]>={};
  for(const [id,snapshot] of Object.entries(snapshots))for(const template of snapshot.report.templates)(reverseIndex[template.token]??=[]).push(id);
  for(const ids of Object.values(reverseIndex))ids.sort();
  return {version:1,files,snapshots,affectedTokens:[...affected].sort(),reverseIndex,reusedFiles:files.unchanged.length,reanalyzedFiles:files.added.length+files.changed.length};
}

export function updateReviewQueueIncrementally(previous:ReviewQueue,next:ReviewQueue,affectedTokens:readonly string[]):ReviewQueue{
  const affected=new Set(affectedTokens);const oldById=new Map(previous.items.map(x=>[x.id,x]));
  const items:ReviewQueueItem[]=next.items.map(item=>{
    if(affected.has(item.token))return item;
    const old=oldById.get(item.id);return old?.decision?{...item,decision:old.decision}:item;
  });
  return {...next,items};
}

export function invalidateAffectedDecisions(queue:ReviewQueue,affectedTokens:readonly string[]):ReviewQueue{
  const affected=new Set(affectedTokens);return {...queue,items:queue.items.map(item=>affected.has(item.token)?(({decision:_decision,...rest})=>rest)(item):item)};
}
