import {compareProjectScriptSignatures} from "./project-signature.js";
import type {AnchorKnowledgePack,AnchorKnowledgeTransferAssessment,ProjectScriptSignature} from "./types.js";

export function assessAnchorKnowledgeTransfer(pack:AnchorKnowledgePack,target:ProjectScriptSignature):AnchorKnowledgeTransferAssessment{
 const blockers:string[]=[];const scope=pack.projectScope,source=pack.sourceSignature;
 if(!scope||!source){return {packRevision:pack.revision,sourceProjectId:"unknown",targetProjectId:target.projectId,compatibility:{total:0,components:{extensionSimilarity:0,commandVocabularySimilarity:0,commandLayoutSimilarity:0,containerSimilarity:0,lineBoundarySimilarity:0,languageScriptSimilarity:0},evidence:{sharedCommands:[],missingRequiredCommands:[],conflictingLayouts:[]},decision:"INCOMPATIBLE"},allowedMode:"REJECT",transferWeight:0,blockers:["知识包缺少来源项目签名，禁止跨项目使用"]};}
 if(scope.sourceProjectId===target.projectId&&scope.sourceSignatureId===target.signatureId)return {packRevision:pack.revision,sourceProjectId:scope.sourceProjectId,targetProjectId:target.projectId,compatibility:compareProjectScriptSignatures(source,target),allowedMode:"PROJECT_NATIVE",transferWeight:1,blockers:[]};
 const compatibility=compareProjectScriptSignatures(source,target);let allowedMode:AnchorKnowledgeTransferAssessment["allowedMode"]="REJECT",transferWeight=0;
 if(scope.portability==="PROJECT_ONLY"){blockers.push("知识包作用域为 PROJECT_ONLY");}
 else if(compatibility.decision==="INCOMPATIBLE"){blockers.push("目标项目脚本特征不兼容");}
 else if(compatibility.decision==="OBSERVE_ONLY"){allowedMode="OBSERVE_ONLY";transferWeight=.05;blockers.push("兼容度仅允许观察，不允许影子推理");}
 else if(compatibility.decision==="SHADOW_ONLY"){allowedMode="SHADOW_ONLY";transferWeight=.1;}
 else {allowedMode="REVIEW_REQUIRED";transferWeight=.2;blockers.push("跨项目规则必须在目标项目重新审核，不能直接激活");}
 return {packRevision:pack.revision,sourceProjectId:scope.sourceProjectId,targetProjectId:target.projectId,compatibility,allowedMode,transferWeight,blockers};
}
export function canRunTransferredShadow(assessment:AnchorKnowledgeTransferAssessment):boolean{return assessment.allowedMode==="PROJECT_NATIVE"||assessment.allowedMode==="SHADOW_ONLY"||assessment.allowedMode==="REVIEW_REQUIRED";}
export function canActivateTransferredKnowledge(assessment:AnchorKnowledgeTransferAssessment,targetIndependentEvidence:number):{allowed:boolean;blockers:string[]}{const blockers=[...assessment.blockers];if(assessment.allowedMode==="PROJECT_NATIVE")return {allowed:true,blockers:[]};if(assessment.allowedMode!=="REVIEW_REQUIRED")blockers.push("当前兼容模式不允许激活");if(assessment.compatibility.total<.85)blockers.push("项目兼容度低于 0.85");if(targetIndependentEvidence<2)blockers.push("目标项目至少需要 2 个独立证据");return {allowed:blockers.length===0,blockers:[...new Set(blockers)]};}
