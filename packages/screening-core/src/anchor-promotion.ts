import type {AnchorKnowledgePack,AnchorKnowledgeRule,AnchorPromotionDecision,AnchorPromotionResult,AnchorReviewItem} from "./types.js";

function checksum(value:string):string{let h=2166136261;for(const ch of value){h^=ch.codePointAt(0)!;h=Math.imul(h,16777619);}return (h>>>0).toString(16).padStart(8,"0");}
function ruleRole(item:AnchorReviewItem):AnchorKnowledgeRule["role"]{return item.role==="TEXT"?"TEXT":"PROTECTED";}
function ruleFrom(item:AnchorReviewItem,decision:AnchorPromotionDecision):AnchorKnowledgeRule{
  return {id:`anchor-rule:${checksum(`${item.commandToken}|${item.discriminator.valueShape}|${decision.action}`)}`,commandToken:item.commandToken,role:ruleRole(item),valueShape:item.discriminator.valueShape,linePolicies:item.discriminator.linePolicies,status:"ENABLED",source:{candidateId:item.candidateId,subclusterId:item.subclusterId,reviewItemId:item.id,actor:decision.actor,reason:decision.reason,approvedAt:decision.decidedAt},evidence:{support:item.examples.length,exampleIds:item.examples.map(x=>x.id),rootEvidenceIds:[...new Set(item.examples.flatMap(x=>x.rootEvidenceIds))]}};
}
function conflicts(rules:readonly AnchorKnowledgeRule[]):string[]{
 const found:string[]=[];const map=new Map<string,AnchorKnowledgeRule>();
 for(const rule of rules){const key=`${rule.commandToken}|${rule.valueShape}|${rule.linePolicies.slice().sort().join(",")}`;const old=map.get(key);if(old&&old.role!==rule.role)found.push(`${old.id} / ${rule.id}: 同一判别条件存在 ${old.role} 与 ${rule.role} 冲突`);else map.set(key,rule);}
 return found;
}
export function promoteAnchorReviewItemsAtomic(existing:AnchorKnowledgePack|undefined,items:readonly AnchorReviewItem[],decisions:readonly AnchorPromotionDecision[]):AnchorPromotionResult{
 const original:AnchorKnowledgePack=existing?JSON.parse(JSON.stringify(existing)):{version:1,revision:0,id:"project-anchor-knowledge",createdAt:new Date(0).toISOString(),updatedAt:new Date(0).toISOString(),rules:[],audit:[]};
 const errors:string[]=[];const byId=new Map(items.map(x=>[x.id,x]));const additions:AnchorKnowledgeRule[]=[];
 for(const decision of decisions){const item=byId.get(decision.reviewItemId);if(!item){errors.push(`审核项不存在: ${decision.reviewItemId}`);continue;}if(!decision.actor.trim()||!decision.reason.trim())errors.push(`审核项 ${item.id} 缺少审核人或原因`);if(item.status!=="READY")errors.push(`审核项 ${item.id} 尚未满足发布门槛`);if(!item.actions.includes(decision.action==="APPROVE_TEXT"?"APPROVE_TEXT":"APPROVE_PROTECTED"))errors.push(`审核项 ${item.id} 不允许操作 ${decision.action}`);if(item.impact.safety.blockers.length)errors.push(`审核项 ${item.id} 仍有安全阻断: ${item.impact.safety.blockers.join("；")}`);if((decision.action==="APPROVE_TEXT")!==(item.role==="TEXT"))errors.push(`审核项 ${item.id} 的角色与审批动作不一致`);if(item.status==="READY"&&!item.impact.safety.blockers.length)additions.push(ruleFrom(item,decision));}
 const dedup=new Map(original.rules.map(x=>[x.id,x]));for(const rule of additions)dedup.set(rule.id,rule);const candidateRules=[...dedup.values()];const conflictList=conflicts(candidateRules);errors.push(...conflictList);
 const now=decisions.map(x=>x.decidedAt).sort().at(-1)??new Date().toISOString();const audit={id:`anchor-audit:${checksum(`${now}|${decisions.map(x=>x.reviewItemId).join("|")}`)}`,decidedAt:now,actors:[...new Set(decisions.map(x=>x.actor))],reviewItemIds:decisions.map(x=>x.reviewItemId),addedRuleIds:additions.map(x=>x.id),committed:errors.length===0,errors};
 if(errors.length)return {committed:false,pack:original,addedRuleIds:[],errors,audit};
 const pack:AnchorKnowledgePack={...original,revision:original.revision+1,updatedAt:now,rules:candidateRules,audit:[...original.audit,audit]};
 return {committed:true,pack,addedRuleIds:additions.map(x=>x.id),errors:[],audit};
}
