import type {AnchorActivationAudit,AnchorActivationResult,AnchorKnowledgePack,AnchorModelState,AnchorShadowReport,Classification,Segment} from "./types.js";

function clone<T>(value:T):T{return JSON.parse(JSON.stringify(value));}
function learnedClassification(before:Classification|undefined,after:"TEXT"|"PROTECTED",ruleId:string):Classification{
 if(after==="TEXT")return {label:"TEXT",scores:{PROTECTED:0,ENTITY:0,TEXT:100,UNKNOWN:0},confidence:1,margin:1,ambiguity:0,reviewRecommended:false,reasons:[`已激活项目学习规则: ${ruleId}`],policy:"TRANSLATE_TEXT",textRole:"FREE"};
 return {label:"PROTECTED",scores:{PROTECTED:100,ENTITY:0,TEXT:0,UNKNOWN:0},confidence:1,margin:1,ambiguity:0,reviewRecommended:false,reasons:[`已激活项目学习规则: ${ruleId}`],policy:"PROTECT"};
}
export function activateAnchorKnowledgeRevision(state:AnchorModelState|undefined,pack:AnchorKnowledgePack,shadow:AnchorShadowReport,actor:string,reason:string,activatedAt:string):AnchorActivationResult{
 const previous:AnchorModelState=state?clone(state):{version:1,activeRevision:null,history:[],audits:[]};const errors:string[]=[];
 if(!actor.trim()||!reason.trim())errors.push("激活操作必须提供操作人和原因");
 if(shadow.mode!=="SHADOW"||shadow.packRevision!==pack.revision)errors.push("影子报告与知识包 revision 不一致");
 if(!shadow.activationEligible)errors.push(`影子报告未通过激活门禁: ${shadow.blockers.join("；")}`);
 if(shadow.gates.hardRuleConflicts||shadow.gates.manualDecisionReversals||shadow.gates.highRiskChanges)errors.push("影子报告包含高风险冲突");
 const audit:AnchorActivationAudit={id:`anchor-activation:${pack.revision}:${activatedAt}`,type:"ACTIVATE",actor,reason,at:activatedAt,fromRevision:previous.activeRevision,toRevision:pack.revision,committed:errors.length===0,errors};
 if(errors.length)return {committed:false,state:previous,errors,audit};
 const next:AnchorModelState={version:1,activeRevision:pack.revision,history:[...previous.history.filter(x=>x.revision!==pack.revision),{revision:pack.revision,pack:clone(pack),activatedAt,actor,reason}],audits:[...previous.audits,audit]};
 return {committed:true,state:next,errors:[],audit};
}
export function applyActiveAnchorShadow(segments:readonly Segment[],shadow:AnchorShadowReport,state:AnchorModelState):Segment[]{
 if(state.activeRevision===null||state.activeRevision!==shadow.packRevision)throw new Error("活动模型 revision 与影子报告不一致");
 if(!shadow.activationEligible)throw new Error("未通过激活门禁的影子报告不能应用");
 const byId=new Map(shadow.changes.map(x=>[x.segmentId,x]));
 return segments.map(segment=>{const change=byId.get(segment.id);if(!change)return clone(segment);if(change.risk==="HIGH")throw new Error(`高风险影子变化不能应用: ${segment.id}`);return {...clone(segment),classification:learnedClassification(segment.classification,change.after as "TEXT"|"PROTECTED",change.ruleId)};});
}
export function rollbackAnchorKnowledgeRevision(state:AnchorModelState,targetRevision:number|null,actor:string,reason:string,rolledBackAt:string):AnchorActivationResult{
 const previous=clone(state);const errors:string[]=[];if(!actor.trim()||!reason.trim())errors.push("回滚操作必须提供操作人和原因");if(targetRevision!==null&&!state.history.some(x=>x.revision===targetRevision))errors.push(`目标 revision 不存在: ${targetRevision}`);const audit:AnchorActivationAudit={id:`anchor-rollback:${targetRevision??"none"}:${rolledBackAt}`,type:"ROLLBACK",actor,reason,at:rolledBackAt,fromRevision:state.activeRevision,toRevision:targetRevision,committed:errors.length===0,errors};if(errors.length)return {committed:false,state:previous,errors,audit};return {committed:true,state:{...previous,activeRevision:targetRevision,audits:[...previous.audits,audit]},errors:[],audit};
}
