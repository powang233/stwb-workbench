import {reviewEvidenceWeight,type ReviewEvidenceSource} from "./review-evidence.js";
import type { CommandIntent } from "./command-intent-inference.js";
import type { CommandIntentReviewAction } from "./command-intent-history.js";

export type CommandSlotRole = "TEXT" | "RESOURCE" | "ENTITY" | "FLOW_TARGET" | "DATA" | "UNKNOWN";
export interface CommandSlotStructuralFeatures {
  kind:"named"|"positional"|"flag"|"unbound";
  valueShape:string;
  argumentCount:number;
  absoluteIndex?:number;
  quotedIndex?:number;
  indexFromEnd?:number;
  leftType?:string;
  rightType?:string;
}
export interface CommandSlotEvidenceContext extends Partial<CommandSlotStructuralFeatures> { evidenceKey?:string; groupKey?:string; projectHash?:string; documentIds?:string[]; reviewerId?:string; contextKey?:string; commandFamily?:string; }
export type CommandSlotEvidenceGroupStatus="POSITIVE"|"NEGATIVE"|"MIXED"|"INVALIDATED";
export interface CommandSlotEvidenceGroup { key:string; source:ReviewEvidenceSource; weight:number; projectHash?:string; documentIds:string[]; reviewerId?:string; status:CommandSlotEvidenceGroupStatus; }
export interface CommandSlotHistoryEntry {
  command:string; slotKey:string; contextKey:string; commandFamily:string; role:Exclude<CommandSlotRole,"UNKNOWN">;
  kind:CommandSlotStructuralFeatures["kind"]; valueShape:string; argumentCount:number;
  absoluteIndex?:number; quotedIndex?:number; indexFromEnd?:number; leftType?:string; rightType?:string;
  positive:number; negative:number; mixed:number; invalidated:number; weightedPositive:number; weightedNegative:number;
  samples:number; conflicts:number; confidence:number;
  evidenceGroups?:CommandSlotEvidenceGroup[]; distinctProjects?:number; distinctDocuments?:number;
}
export interface CommandSlotHistory { version:2; entries:CommandSlotHistoryEntry[]; }

export function createCommandSlotHistory():CommandSlotHistory{return {version:2,entries:[]};}
export function intentToSlotRole(intent:CommandIntent):CommandSlotRole{
  if(intent==="TEXT_OUTPUT"||intent==="CHOICE_OUTPUT")return "TEXT";
  if(intent==="RESOURCE_REFERENCE")return "RESOURCE";
  if(intent==="ENTITY_REFERENCE")return "ENTITY";
  if(intent==="FLOW_CONTROL")return "FLOW_TARGET";
  if(intent==="DATA_ASSIGNMENT")return "DATA";
  return "UNKNOWN";
}

let legacyEvidenceSequence=0;
function evidenceGroup(source:ReviewEvidenceSource,status:"POSITIVE"|"NEGATIVE",context:CommandSlotEvidenceContext={}):CommandSlotEvidenceGroup{
  const key=context.groupKey||context.evidenceKey||`legacy:${++legacyEvidenceSequence}`;
  return {key,source,weight:reviewEvidenceWeight(source),status,...(context.projectHash?{projectHash:context.projectHash}:{}),documentIds:[...new Set(context.documentIds||[])],...(context.reviewerId?{reviewerId:context.reviewerId}:{})};
}
function mergeEvidenceGroups(groups:CommandSlotEvidenceGroup[]):CommandSlotEvidenceGroup[]{
  const byKey=new Map<string,CommandSlotEvidenceGroup>();
  for(const group of groups){const prior=byKey.get(group.key);if(!prior){byKey.set(group.key,group);continue;}const statuses=new Set([prior.status,group.status]);const status:CommandSlotEvidenceGroupStatus=statuses.has("INVALIDATED")?"INVALIDATED":statuses.has("MIXED")||statuses.has("POSITIVE")&&statuses.has("NEGATIVE")?"MIXED":group.status;byKey.set(group.key,{...prior,...group,status,weight:Math.max(prior.weight,group.weight),documentIds:[...new Set([...prior.documentIds,...group.documentIds])]});}
  return [...byKey.values()];
}
function rebuild(entry:Omit<CommandSlotHistoryEntry,"positive"|"negative"|"mixed"|"invalidated"|"weightedPositive"|"weightedNegative"|"samples"|"conflicts"|"confidence"|"distinctProjects"|"distinctDocuments">,groups:CommandSlotEvidenceGroup[]):CommandSlotHistoryEntry{
  const unique=mergeEvidenceGroups(groups);
  const positives=unique.filter(group=>group.status==="POSITIVE");
  const negatives=unique.filter(group=>group.status==="NEGATIVE");
  const mixed=unique.filter(group=>group.status==="MIXED");
  const invalidated=unique.filter(group=>group.status==="INVALIDATED");
  const weightedPositive=Number(positives.reduce((sum,group)=>sum+group.weight,0).toFixed(6));
  const weightedNegative=Number(negatives.reduce((sum,group)=>sum+group.weight,0).toFixed(6));
  const weightedTotal=weightedPositive+weightedNegative;
  const projects=new Set(unique.map(group=>group.projectHash).filter(Boolean));
  const documents=new Set(unique.flatMap(group=>group.documentIds));
  return {...entry,evidenceGroups:unique,positive:positives.length,negative:negatives.length,mixed:mixed.length,invalidated:invalidated.length,weightedPositive,weightedNegative,samples:positives.length+negatives.length+mixed.length,conflicts:negatives.length+mixed.length,confidence:weightedTotal?weightedPositive/weightedTotal:0,distinctProjects:projects.size,distinctDocuments:documents.size};
}
function upsert(history:CommandSlotHistory,command:string,slotKey:string,role:Exclude<CommandSlotRole,"UNKNOWN">,group:CommandSlotEvidenceGroup,context:CommandSlotEvidenceContext):CommandSlotHistory{
  const contextKey=context.contextKey||`${command}|${slotKey}`;
  const commandFamily=context.commandFamily||command;
  const existing=history.entries.find(entry=>entry.contextKey===contextKey&&entry.role===role);
  const structural={kind:context.kind||(slotKey.startsWith("named:")?"named":slotKey.startsWith("flag:")?"flag":slotKey==="unbound"?"unbound":"positional"),valueShape:context.valueShape||"UNKNOWN",argumentCount:context.argumentCount??0,...(context.absoluteIndex!==undefined?{absoluteIndex:context.absoluteIndex}:{}),...(context.quotedIndex!==undefined?{quotedIndex:context.quotedIndex}:{}),...(context.indexFromEnd!==undefined?{indexFromEnd:context.indexFromEnd}:{}),...(context.leftType?{leftType:context.leftType}:{}),...(context.rightType?{rightType:context.rightType}:{})};
  const next=rebuild({command,slotKey,contextKey,commandFamily,role,...structural},[...(existing?.evidenceGroups||[]),group]);
  return {version:2,entries:[...history.entries.filter(entry=>!(entry.contextKey===contextKey&&entry.role===role)),next].sort((a,b)=>a.contextKey.localeCompare(b.contextKey)||a.role.localeCompare(b.role))};
}

export function recordCommandSlotReview(history:CommandSlotHistory,command:string,slotKey:string,inferredIntent:CommandIntent,action:CommandIntentReviewAction,source:ReviewEvidenceSource="MANUAL_SINGLE",context:CommandSlotEvidenceContext={}):CommandSlotHistory{
  if(slotKey==="unbound"||action==="KEEP_UNKNOWN")return history;
  const normalizedCommand=command.trim().toLowerCase();
  const inferredRole=intentToSlotRole(inferredIntent);
  if(action==="PROTECT_UNKNOWN"&&inferredRole==="UNKNOWN"&&!context.evidenceKey&&!context.groupKey)return history;
  if(action==="PROTECT_UNKNOWN"&&inferredRole==="UNKNOWN")return upsert(history,normalizedCommand,slotKey,"TEXT",evidenceGroup(source,"NEGATIVE",context),context);
  if(action==="PROTECT_UNKNOWN"&&inferredRole==="TEXT")return upsert(history,normalizedCommand,slotKey,"TEXT",evidenceGroup(source,"NEGATIVE",context),context);
  if(action!=="CLASSIFY_UNKNOWN"&&inferredRole==="UNKNOWN")return history;
  const role:Exclude<CommandSlotRole,"UNKNOWN">=action==="CLASSIFY_UNKNOWN"?"TEXT":inferredRole as Exclude<CommandSlotRole,"UNKNOWN">;
  return upsert(history,normalizedCommand,slotKey,role,evidenceGroup(source,"POSITIVE",context),context);
}
export function recordExplicitCommandSlotRole(history:CommandSlotHistory,command:string,slotKey:string,role:Exclude<CommandSlotRole,"UNKNOWN">,source:ReviewEvidenceSource="MANUAL_SINGLE",context:CommandSlotEvidenceContext={}):CommandSlotHistory{
  if(slotKey==="unbound")return history;
  return upsert(history,command.trim().toLowerCase(),slotKey,role,evidenceGroup(source,"POSITIVE",context),context);
}
export function recordCommandSlotCounterexample(history:CommandSlotHistory,command:string,slotKey:string,role:Exclude<CommandSlotRole,"UNKNOWN">,source:ReviewEvidenceSource="MANUAL_SINGLE",context:CommandSlotEvidenceContext={}):CommandSlotHistory{
  if(slotKey==="unbound")return history;
  return upsert(history,command.trim().toLowerCase(),slotKey,role,evidenceGroup(source,"NEGATIVE",context),context);
}
export function invalidateCommandSlotEvidenceGroup(history:CommandSlotHistory,groupKey:string):CommandSlotHistory{
  return {version:2,entries:history.entries.map(entry=>{const {positive,negative,mixed,invalidated,weightedPositive,weightedNegative,samples,conflicts,confidence,distinctProjects,distinctDocuments,...base}=entry;void positive;void negative;void mixed;void invalidated;void weightedPositive;void weightedNegative;void samples;void conflicts;void confidence;void distinctProjects;void distinctDocuments;return rebuild(base,(entry.evidenceGroups||[]).map(group=>group.key===groupKey?{...group,status:"INVALIDATED"}:group));})};
}
export function entriesForSlot(history:CommandSlotHistory|undefined,command:string,slotKey:string):CommandSlotHistoryEntry[]{
  if(!history)return [];
  const normalized=command.trim().toLowerCase();
  return history.entries.filter(entry=>entry.command===normalized&&entry.slotKey===slotKey);
}

export function slotAutoEligible(entry:CommandSlotHistoryEntry):boolean{
  const enoughIndependentDocuments=!entry.evidenceGroups?.some(group=>group.documentIds.length)||(entry.distinctDocuments||0)>=2;
  return entry.positive>=6&&entry.weightedPositive>=6&&entry.negative===0&&entry.mixed===0&&entry.weightedNegative===0&&entry.conflicts===0&&entry.confidence>=.95&&enoughIndependentDocuments;
}
