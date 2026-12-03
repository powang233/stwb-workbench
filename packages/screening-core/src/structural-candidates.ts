import type {StructuralObservation} from "./structural-observation.js";
import type {StructuralCluster} from "./structural-clustering.js";
import type {StructuralRoleEvidenceLedger,StructuralSemanticRole} from "./structural-role-evidence.js";
export interface StructuralRoleCandidate {
  id:string;clusterId:string;observationId:string;documentId:string;value:string;valueStart:number;valueEnd:number;role:StructuralSemanticRole;status:"SUSPECTED";
  evidenceCount:number;reviewedItemIds:string[];reason:string;
}
export interface StructuralCandidateReport {version:1;items:StructuralRoleCandidate[];summary:{clusters:number;candidates:number;roles:Partial<Record<StructuralSemanticRole,number>>};}
export function buildStructuralRoleCandidates(observations:readonly StructuralObservation[],clusters:readonly StructuralCluster[],ledger:StructuralRoleEvidenceLedger|undefined):StructuralCandidateReport{
  const evidence=ledger?.entries||[],items:StructuralRoleCandidate[]=[];const roles:Partial<Record<StructuralSemanticRole,number>>={};let clusterCount=0;
  for(const cluster of clusters){const clusterEvidence=evidence.filter(item=>item.clusterId===cluster.id);if(!clusterEvidence.length)continue;const byRole=new Map<StructuralSemanticRole,typeof clusterEvidence>();for(const item of clusterEvidence){const bucket=byRole.get(item.role)||[];bucket.push(item);byRole.set(item.role,bucket);}for(const [role,roleEvidence] of byRole){clusterCount++;const reviewedObservationIds=new Set(roleEvidence.map(item=>item.observationId)),reviewedItemIds=[...new Set(roleEvidence.map(item=>item.itemId))];for(const observationId of cluster.observationIds){if(reviewedObservationIds.has(observationId))continue;const observation=observations.find(item=>item.id===observationId);if(!observation)continue;items.push({id:`struct-candidate:${cluster.id}:${role}:${observation.id}`,clusterId:cluster.id,observationId:observation.id,documentId:observation.documentId,value:observation.value,valueStart:observation.valueStart,valueEnd:observation.valueEnd,role,status:"SUSPECTED",evidenceCount:roleEvidence.length,reviewedItemIds,reason:`同一结构簇已有 ${roleEvidence.length} 条 ${role} 人工证据`});roles[role]=(roles[role]||0)+1;}}}
  return {version:1,items:items.sort((a,b)=>a.documentId.localeCompare(b.documentId)||a.valueStart-b.valueStart||a.id.localeCompare(b.id)),summary:{clusters:clusterCount,candidates:items.length,roles}};
}
