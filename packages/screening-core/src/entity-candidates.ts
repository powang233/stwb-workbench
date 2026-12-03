import type {CommandTemplate, EntityRole, ProjectDocumentInput, ScreeningPackage} from "./types.js";

export type GlossaryEntryKind="PERSON"|"TERM";
export interface GlossaryEntry {id:string;source:string;target?:string;kind:GlossaryEntryKind;aliases?:string[];}
export interface EntityCandidateOccurrence {documentId:string;unitId:string;segmentId:string;leftContext:string;rightContext:string;}
export interface EntityCandidate {id:string;source:string;kind:GlossaryEntryKind;count:number;documentCount:number;documents:string[];occurrences:EntityCandidateOccurrence[];status:"LINKED"|"SUSPECTED";glossaryEntryId?:string;target?:string;}
export interface EntityCandidateReport {version:1;items:EntityCandidate[];summary:{persons:number;terms:number;linked:number;suspected:number};}

function normalized(value:string):string{return value.normalize("NFKC").trim().replace(/\s+/gu," ").toLocaleLowerCase();}
function kindFor(role:EntityRole|undefined):GlossaryEntryKind|undefined{return role==="SPEAKER"?"PERSON":role==="TERM"?"TERM":undefined;}

export function buildEntityCandidateReport(
  documents:readonly ProjectDocumentInput[],packages:Readonly<Record<string,ScreeningPackage>>,
  glossary:readonly GlossaryEntry[]=[]
):EntityCandidateReport{
  const glossaryByKey=new Map<string,GlossaryEntry>();
  for(const entry of glossary)for(const value of [entry.source,...(entry.aliases??[])])glossaryByKey.set(`${entry.kind}:${normalized(value)}`,entry);
  const grouped=new Map<string,{source:string;kind:GlossaryEntryKind;occurrences:EntityCandidateOccurrence[]}>();
  for(const item of documents){
    const pkg=packages[item.id];if(!pkg)continue;
    // Entity candidates are classified segments, not translation units.
    for(const segment of pkg.segments){
      if(segment.classification?.label!=="ENTITY")continue;
      const kind=kindFor(segment.classification.entityRole);if(!kind)continue;
      const source=segment.raw.trim();if(!source)continue;const key=`${kind}:${normalized(source)}`;
      const bucket=grouped.get(key)??{source,kind,occurrences:[]};
      bucket.occurrences.push({documentId:item.id,unitId:segment.id,segmentId:segment.id,leftContext:pkg.sourceText.slice(Math.max(0,segment.start-80),segment.start),rightContext:pkg.sourceText.slice(segment.end,segment.end+80)});grouped.set(key,bucket);
    }  }
  const items=[...grouped.entries()].map(([key,value])=>{
    const match=glossaryByKey.get(key);const documents=[...new Set(value.occurrences.map(x=>x.documentId))].sort();
    const base={id:`entity:${key}`,source:value.source,kind:value.kind,count:value.occurrences.length,documentCount:documents.length,documents,occurrences:value.occurrences,status:match?"LINKED" as const:"SUSPECTED" as const};
    return match?{...base,glossaryEntryId:match.id,...(match.target!==undefined?{target:match.target}:{})}:base;
  }).sort((a,b)=>b.count-a.count||a.source.localeCompare(b.source));
  return {version:1,items,summary:{persons:items.filter(x=>x.kind==="PERSON").length,terms:items.filter(x=>x.kind==="TERM").length,linked:items.filter(x=>x.status==="LINKED").length,suspected:items.filter(x=>x.status==="SUSPECTED").length}};
}

export interface ManualCommandStructure {kind:"speaker-dialogue"|"protect-rest";token:string;separator?:string;open?:string;close?:string;}
export function createManualCommandTemplate(input:ManualCommandStructure):CommandTemplate{
  const token=input.token.trim();if(!token)throw new Error("指令标记不能为空");if(/[\r\n]/u.test(token))throw new Error("指令标记不能包含换行");
  if(input.kind==="protect-rest")return {kind:"protect-rest",token};
  const separator=input.separator??",";const open=input.open??"「";const close=input.close??"」";
  if(!separator||!open||!close)throw new Error("人物对白结构必须提供分隔符和文本边界");
  return {kind:"speaker-dialogue",token,separator,open,close};
}

export interface TermDiscoveryOptions {minOccurrences?:number;minLength?:number;maxLength?:number;}
const TERM_WRAPPERS:Array<[string,string]>=[["《","》"],["〈","〉"],["【","】"],["『","』"],["「","」"]];
export function discoverTextTermCandidates(
  documents:readonly ProjectDocumentInput[],_packages:Readonly<Record<string,ScreeningPackage>>,
  glossary:readonly GlossaryEntry[]=[],options:TermDiscoveryOptions={}
):EntityCandidateReport{
  const minOccurrences=options.minOccurrences??2,minLength=options.minLength??2,maxLength=options.maxLength??24;
  const glossaryByKey=new Map(glossary.filter(x=>x.kind==="TERM").flatMap(x=>[x.source,...(x.aliases??[])].map(v=>[normalized(v),x] as const)));
  const grouped=new Map<string,{source:string;occurrences:EntityCandidateOccurrence[]}>();
  for(const item of documents){const text=item.document.text;for(const [open,close] of TERM_WRAPPERS){let from=0,index=0;while(from<text.length){const a=text.indexOf(open,from);if(a<0)break;const b=text.indexOf(close,a+open.length);if(b<0)break;from=b+close.length;const source=text.slice(a+open.length,b).trim();
    if(source.length<minLength||source.length>maxLength||/[。！？!?\r\n]/u.test(source))continue;const key=normalized(source);const bucket=grouped.get(key)??{source,occurrences:[]};const left=text.slice(Math.max(0,a-24),a),right=text.slice(b+close.length,b+close.length+24);bucket.occurrences.push({documentId:item.id,unitId:`discovered-term:${item.id}:${index}`,segmentId:`offset:${a}-${b+close.length}`,leftContext:left,rightContext:right});grouped.set(key,bucket);index++;
  }}}
  const items:EntityCandidate[]=[];for(const [key,value] of grouped){if(value.occurrences.length<minOccurrences)continue;const match=glossaryByKey.get(key);const documents=[...new Set(value.occurrences.map(x=>x.documentId))].sort();const base={id:`term-discovery:${key}`,source:value.source,kind:"TERM" as const,count:value.occurrences.length,documentCount:documents.length,documents,occurrences:value.occurrences,status:match?"LINKED" as const:"SUSPECTED" as const};items.push(match?{...base,glossaryEntryId:match.id,...(match.target!==undefined?{target:match.target}:{})}:base);}
  items.sort((a,b)=>b.count-a.count||a.source.localeCompare(b.source));return {version:1,items,summary:{persons:0,terms:items.length,linked:items.filter(x=>x.status==="LINKED").length,suspected:items.filter(x=>x.status==="SUSPECTED").length}};
}

export interface CommandStructureImpact {version:1;before:{translationUnits:number;unknown:number;entities:number};after:{translationUnits:number;unknown:number;entities:number};delta:{translationUnits:number;unknown:number;entities:number};affectedDocuments:string[];}
export function previewCommandStructureImpact(documents:readonly ProjectDocumentInput[],template:CommandTemplate):CommandStructureImpact{
  const {screenDocument}=requirePipeline();
  let beforeTranslation=0,beforeUnknown=0,beforeEntities=0,afterTranslation=0,afterUnknown=0,afterEntities=0;const affectedDocuments:string[]=[];
  for(const item of documents){const before=screenDocument(item.document,{outputMode:"diagnostic"});const pack={id:"manual-preview",family:"scenario" as const,extensions:[],notes:"Manual command preview.",commandTemplates:[template]};const after=screenDocument(item.document,{outputMode:"diagnostic",knowledgeCatalog:{version:1,packs:[pack]},enabledKnowledgePackIds:[pack.id]});
    const count=(pkg:ScreeningPackage)=>({translation:pkg.translationUnits.length,unknown:pkg.stats.labelCounts.UNKNOWN,entities:pkg.segments.filter(x=>x.classification?.label==="ENTITY").length});const a=count(before),b=count(after);beforeTranslation+=a.translation;beforeUnknown+=a.unknown;beforeEntities+=a.entities;afterTranslation+=b.translation;afterUnknown+=b.unknown;afterEntities+=b.entities;if(a.translation!==b.translation||a.unknown!==b.unknown||a.entities!==b.entities)affectedDocuments.push(item.id);
  }
  return {version:1,before:{translationUnits:beforeTranslation,unknown:beforeUnknown,entities:beforeEntities},after:{translationUnits:afterTranslation,unknown:afterUnknown,entities:afterEntities},delta:{translationUnits:afterTranslation-beforeTranslation,unknown:afterUnknown-beforeUnknown,entities:afterEntities-beforeEntities},affectedDocuments};
}

// Kept behind a tiny indirection to avoid a module initialization cycle in consumers.
function requirePipeline(){return {screenDocument:screenDocumentForImpact};}
import {screenDocument as screenDocumentForImpact} from "./pipeline.js";

export type EntityCandidateDecisionAction="IGNORE"|"CONFIRM_PERSON"|"CONFIRM_TERM"|"LINK_ALIAS";
export interface EntityCandidateDecision {candidateId:string;action:EntityCandidateDecisionAction;glossaryEntryId?:string;decidedAt:string;}
export interface EntityCandidateDecisionResult {glossary:GlossaryEntry[];ignoredCandidateIds:string[];}
export function applyEntityCandidateDecision(
  candidate:EntityCandidate,decision:EntityCandidateDecision,
  glossary:readonly GlossaryEntry[],ignoredCandidateIds:readonly string[]=[]
):EntityCandidateDecisionResult{
  if(decision.candidateId!==candidate.id)throw new Error("候选项与决策不匹配");
  if(decision.action==="IGNORE")return {glossary:[...glossary],ignoredCandidateIds:[...new Set([...ignoredCandidateIds,candidate.id])]};
  if(decision.action==="LINK_ALIAS"){
    if(!decision.glossaryEntryId)throw new Error("关联别名必须指定词库条目");const found=glossary.some(x=>x.id===decision.glossaryEntryId);if(!found)throw new Error("未找到要关联的词库条目");
    return {glossary:glossary.map(entry=>entry.id===decision.glossaryEntryId?{...entry,aliases:[...new Set([...(entry.aliases??[]),candidate.source])]}:entry),ignoredCandidateIds:[...ignoredCandidateIds]};
  }
  const kind=decision.action==="CONFIRM_PERSON"?"PERSON":"TERM";const existing=glossary.find(x=>x.kind===kind&&normalized(x.source)===normalized(candidate.source));
  if(existing)return {glossary:[...glossary],ignoredCandidateIds:ignoredCandidateIds.filter(x=>x!==candidate.id)};
  return {glossary:[...glossary,{id:`${kind.toLowerCase()}-${stableId(candidate.source)}`,source:candidate.source,kind,aliases:[]}],ignoredCandidateIds:ignoredCandidateIds.filter(x=>x!==candidate.id)};
}
function stableId(value:string):string{let hash=2166136261;for(const ch of normalized(value)){hash^=ch.codePointAt(0)??0;hash=Math.imul(hash,16777619);}return (hash>>>0).toString(16).padStart(8,"0");}
