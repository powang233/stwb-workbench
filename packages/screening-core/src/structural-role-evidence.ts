import type {StructuralObservation} from "./structural-observation.js";
import type {StructuralCluster} from "./structural-clustering.js";
export type StructuralSemanticRole="SPEAKER"|"TERM"|"TEXT"|"RESOURCE"|"ENTITY"|"FLOW_TARGET"|"DATA";
export interface StructuralRoleEvidence {
  id:string;clusterId:string;observationId:string;itemId:string;role:StructuralSemanticRole;source:"MANUAL_REVIEW"|"ACTIVE_STRUCTURAL_REVIEW";
  projectHash:string;documentId:string;reviewerId:string;decisionId?:string;createdAt:string;
}
export interface StructuralRoleEvidenceLedger {version:1;entries:StructuralRoleEvidence[];}
export interface StructuralRoleBindingInput {itemId:string;role:StructuralSemanticRole;projectHash:string;documentId:string;start:number;end:number;reviewerId:string;decisionId?:string;createdAt?:string;}
export interface StructuralRoleBindingResult {ledger:StructuralRoleEvidenceLedger;bound:boolean;clusterId?:string;observationId?:string;reason:string;}
export function createStructuralRoleEvidenceLedger():StructuralRoleEvidenceLedger{return {version:1,entries:[]};}
function findObservation(observations:readonly StructuralObservation[],input:StructuralRoleBindingInput):StructuralObservation|undefined{return observations.filter(item=>item.documentId===input.documentId&&item.valueStart<input.end&&item.valueEnd>input.start).sort((a,b)=>Math.abs(a.valueStart-input.start)-Math.abs(b.valueStart-input.start)||a.id.localeCompare(b.id))[0];}
export function bindManualReviewToStructuralCluster(ledger:StructuralRoleEvidenceLedger|undefined,observations:readonly StructuralObservation[],clusters:readonly StructuralCluster[],input:StructuralRoleBindingInput):StructuralRoleBindingResult{
  const observation=findObservation(observations,input);if(!observation)return {ledger:ledger||createStructuralRoleEvidenceLedger(),bound:false,reason:"审核范围未命中结构观测"};
  const cluster=clusters.find(item=>item.observationIds.includes(observation.id));if(!cluster)return {ledger:ledger||createStructuralRoleEvidenceLedger(),bound:false,observationId:observation.id,reason:"结构观测尚未归入结构簇"};
  const current=ledger||createStructuralRoleEvidenceLedger(),key=`${cluster.id}:${input.itemId}:${input.role}`;
  const evidence:StructuralRoleEvidence={id:`struct-role:${cluster.id}:${input.itemId}:${input.role}`,clusterId:cluster.id,observationId:observation.id,itemId:input.itemId,role:input.role,source:"MANUAL_REVIEW",projectHash:input.projectHash,documentId:input.documentId,reviewerId:input.reviewerId,...(input.decisionId?{decisionId:input.decisionId}:{}),createdAt:input.createdAt||new Date().toISOString()};
  return {ledger:{version:1,entries:[...current.entries.filter(item=>`${item.clusterId}:${item.itemId}:${item.role}`!==key),evidence].sort((a,b)=>a.createdAt.localeCompare(b.createdAt)||a.id.localeCompare(b.id))},bound:true,clusterId:cluster.id,observationId:observation.id,reason:"人工审核角色已绑定到结构簇"};
}
export function structuralRoleEvidenceForCluster(ledger:StructuralRoleEvidenceLedger|undefined,clusterId:string):StructuralRoleEvidence[]{return (ledger?.entries||[]).filter(item=>item.clusterId===clusterId);}
