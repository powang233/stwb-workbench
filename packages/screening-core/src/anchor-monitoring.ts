import type {AnchorCalibrationBand,AnchorCalibrationReport,AnchorDriftReport,AnchorDriftRule,AnchorKnowledgePack,AnchorModelState,AnchorReviewedOutcome,AnchorShadowReport} from "./types.js";

const BANDS:Array<[number,number]>=[[0,.6],[.6,.7],[.7,.8],[.8,.9],[.9,1.000001]];
export function calibrateAnchorOutcomes(outcomes:readonly AnchorReviewedOutcome[]):AnchorCalibrationReport{
 const bands:AnchorCalibrationBand[]=BANDS.map(([min,max])=>{const values=outcomes.filter(x=>x.predictedScore>=min&&x.predictedScore<max);const correct=values.filter(x=>x.correct).length;const reviewed=values.length;const empiricalPrecision=reviewed?correct/reviewed:0;return {min,max:max>1?1:max,reviewed,correct,empiricalPrecision:Number(empiricalPrecision.toFixed(4)),autoEligible:reviewed>=30&&empiricalPrecision>=.99&&values.every(x=>!x.hardConflict)};});
 return {version:1,bands,summary:{reviewed:outcomes.length,correct:outcomes.filter(x=>x.correct).length,hardConflicts:outcomes.filter(x=>x.hardConflict).length,autoEligibleBands:bands.filter(x=>x.autoEligible).length}};
}
export function evaluateAnchorDrift(pack:AnchorKnowledgePack,shadow:AnchorShadowReport,recent:readonly AnchorReviewedOutcome[]):AnchorDriftReport{
 const rules:AnchorDriftRule[]=pack.rules.map(rule=>{const samples=recent.filter(x=>x.ruleId===rule.id);const incorrect=samples.filter(x=>!x.correct).length;const hard=samples.filter(x=>x.hardConflict).length;const errorRate=samples.length?incorrect/samples.length:0;let status:AnchorDriftRule["status"]="ACTIVE";const reasons:string[]=[];
  if(hard>0){status="DRIFTED";reasons.push("出现硬冲突");}else if(samples.length>=10&&errorRate>.1){status="SHADOW_ONLY";reasons.push("最近错误率超过 10%");}else if(samples.length>=10&&errorRate>.05){status="WEAKENED";reasons.push("最近错误率超过 5%");}else if(samples.length===0){status="UNOBSERVED";reasons.push("近期没有已审核命中");}
  return {ruleId:rule.id,status,recentReviewed:samples.length,recentIncorrect:incorrect,errorRate:Number(errorRate.toFixed(4)),hardConflicts:hard,reasons};});
 const highRisk=shadow.gates.highRiskChanges+shadow.gates.hardRuleConflicts+shadow.gates.manualDecisionReversals;return {version:1,packRevision:pack.revision,rules,summary:{active:rules.filter(x=>x.status==="ACTIVE").length,weakened:rules.filter(x=>x.status==="WEAKENED").length,shadowOnly:rules.filter(x=>x.status==="SHADOW_ONLY").length,drifted:rules.filter(x=>x.status==="DRIFTED").length,unobserved:rules.filter(x=>x.status==="UNOBSERVED").length},recommendedMode:highRisk||rules.some(x=>x.status==="DRIFTED"||x.status==="SHADOW_ONLY")?"SHADOW_ONLY":rules.some(x=>x.status==="WEAKENED")?"WEAKENED":"ACTIVE"};
}
export function applyAnchorDriftSafety(state:AnchorModelState,report:AnchorDriftReport,actor:string,reason:string,at:string):AnchorModelState{
 if(report.recommendedMode==="ACTIVE")return state;return {...state,activeRevision:null,audits:[...state.audits,{id:`anchor-drift:${report.packRevision}:${at}`,type:"ROLLBACK",actor,reason,at,fromRevision:state.activeRevision,toRevision:null,committed:true,errors:[`漂移安全降级: ${report.recommendedMode}`]}]};
}
