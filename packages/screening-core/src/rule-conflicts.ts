import type {ProjectRule,UnknownOverrideRule} from "./types.js";

export type RuleConflictSeverity="BLOCKER"|"WARNING";
export interface RuleConflictFinding {
  id:string;
  severity:RuleConflictSeverity;
  family:"UNKNOWN_OVERRIDE"|"PROJECT_RULE";
  ruleIds:string[];
  selector:string;
  message:string;
}
export interface RuleConflictReport {
  version:1;
  conflicts:RuleConflictFinding[];
  blockers:number;
  warnings:number;
  publishable:boolean;
}
const unknownSelector=(rule:UnknownOverrideRule):string=>{
  if(rule.scope==="SEGMENT")return `SEGMENT:${rule.documentId??""}:${rule.sourceTextHash??""}:${rule.start}:${rule.end}`;
  if(rule.scope==="EXACT_TEXT")return `EXACT_TEXT:${rule.exactText??""}`;
  return `NORMALIZED_SHAPE:${rule.shape??""}`;
};
export function detectRuleConflicts(projectRules:readonly ProjectRule[]=[],unknownRules:readonly UnknownOverrideRule[]=[]):RuleConflictReport{
  const conflicts:RuleConflictFinding[]=[];
  const enabledUnknown=unknownRules.filter(x=>x.status==="ENABLED");
  const bySelector=new Map<string,UnknownOverrideRule[]>();
  for(const rule of enabledUnknown){const key=unknownSelector(rule);const list=bySelector.get(key)??[];list.push(rule);bySelector.set(key,list);}
  for(const [selector,rules] of bySelector){
    const actions=[...new Set(rules.map(x=>x.action))];
    if(actions.length>1)conflicts.push({id:`unknown:${selector}`,severity:"BLOCKER",family:"UNKNOWN_OVERRIDE",ruleIds:rules.map(x=>x.id),selector,message:`同一UNKNOWN选择器存在冲突动作: ${actions.join(", ")}`});
    else if(rules.length>1)conflicts.push({id:`unknown-duplicate:${selector}`,severity:"WARNING",family:"UNKNOWN_OVERRIDE",ruleIds:rules.map(x=>x.id),selector,message:"同一UNKNOWN选择器存在重复规则"});
  }
  const enabledProject=projectRules.filter(x=>x.status==="ENABLED");
  const byToken=new Map<string,ProjectRule[]>();
  for(const rule of enabledProject){const key=rule.token;const list=byToken.get(key)??[];list.push(rule);byToken.set(key,list);}
  for(const [token,rules] of byToken){
    const kinds=[...new Set(rules.map(x=>x.kind))];
    if(kinds.length>1)conflicts.push({id:`project:${token}`,severity:"BLOCKER",family:"PROJECT_RULE",ruleIds:rules.map((x,i)=>`${x.kind}:${x.token}:${i}`),selector:token,message:`同一项目令牌存在冲突角色: ${kinds.join(", ")}`});
    else if(rules.length>1)conflicts.push({id:`project-duplicate:${token}`,severity:"WARNING",family:"PROJECT_RULE",ruleIds:rules.map((x,i)=>`${x.kind}:${x.token}:${i}`),selector:token,message:"同一项目令牌存在重复规则"});
  }
  conflicts.sort((a,b)=>(a.severity==="BLOCKER"?0:1)-(b.severity==="BLOCKER"?0:1)||a.id.localeCompare(b.id));
  const blockers=conflicts.filter(x=>x.severity==="BLOCKER").length,warnings=conflicts.length-blockers;
  return {version:1,conflicts,blockers,warnings,publishable:blockers===0};
}
export function assertRulesPublishable(report:RuleConflictReport):void{
  if(!report.publishable)throw new Error(`规则发布被阻止: ${report.blockers} 个阻断冲突`);
}

import type {ReviewQueue} from "./types.js";
export function buildRuleConflictReviewQueue(report:RuleConflictReport):ReviewQueue{
  const items=report.conflicts.map(conflict=>({
    id:`rule-conflict:${conflict.id}`,
    kind:"CONFLICT" as const,
    token:conflict.selector,
    status:conflict.severity,
    reason:`${conflict.message}；涉及规则: ${conflict.ruleIds.join(", ")}`,
    risk:conflict.severity==="BLOCKER"?"HIGH" as const:"MEDIUM" as const,
    actions:["PAUSE","REJECT","VIEW_IMPACT"] as const
  })).map(item=>({...item,actions:[...item.actions]}));
  return {version:1,items,summary:{high:items.filter(x=>x.risk==="HIGH").length,medium:items.filter(x=>x.risk==="MEDIUM").length,low:0}};
}

export function disableConflictingUnknownRules(
  rules:readonly UnknownOverrideRule[],report:RuleConflictReport,keepRuleIds:ReadonlySet<string>
):UnknownOverrideRule[]{
  const conflicting=new Set(report.conflicts.filter(x=>x.family==="UNKNOWN_OVERRIDE").flatMap(x=>x.ruleIds));
  return rules.map(rule=>conflicting.has(rule.id)&&!keepRuleIds.has(rule.id)?{...rule,status:"DISABLED" as const}:rule);
}

export interface ConflictResolutionAudit {
  version:1;
  actor:string;
  reason:string;
  resolvedAt:string;
  keptRuleIds:string[];
  disabledRuleIds:string[];
  beforeBlockers:number;
  afterBlockers:number;
  committed:boolean;
}
export interface ConflictResolutionTransactionResult {
  rules:UnknownOverrideRule[];
  report:RuleConflictReport;
  audit:ConflictResolutionAudit;
}
export function resolveUnknownRuleConflictsAtomic(
  rules:readonly UnknownOverrideRule[],projectRules:readonly ProjectRule[],report:RuleConflictReport,
  keepRuleIds:ReadonlySet<string>,actor:string,reason:string,resolvedAt=new Date().toISOString()
):ConflictResolutionTransactionResult{
  if(!actor.trim()||!reason.trim())throw new Error("冲突解决缺少审核人或原因");
  const original=rules.map(rule=>({...rule}));
  const candidate=disableConflictingUnknownRules(original,report,keepRuleIds);
  const after=detectRuleConflicts(projectRules,candidate);
  const disabledRuleIds=candidate.filter((rule,index)=>rule.status!==original[index]?.status&&rule.status==="DISABLED").map(x=>x.id);
  const auditBase={version:1 as const,actor,reason,resolvedAt,keptRuleIds:[...keepRuleIds],disabledRuleIds,beforeBlockers:report.blockers,afterBlockers:after.blockers};
  if(!after.publishable)return {rules:original,report:detectRuleConflicts(projectRules,original),audit:{...auditBase,committed:false}};
  return {rules:candidate,report:after,audit:{...auditBase,committed:true}};
}
