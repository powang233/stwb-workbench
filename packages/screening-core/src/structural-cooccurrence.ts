import type {NamedPairObservation} from "./named-pair-observation.js";
import type {StructuralObservation} from "./structural-observation.js";
import type {StructuralRoleEvidenceLedger,StructuralSemanticRole} from "./structural-role-evidence.js";
export interface StructuralCooccurrenceEdge {
  id:string;text:string;sourceClusterId:string;sourceObservationId:string;sourceRole:StructuralSemanticRole;pairObservationId:string;pairCommandFamily:string;pairSide:"KEY";documentIds:string[];evidenceCount:number;weight:number;status:"SUPPORTING";
}
export interface StructuralCooccurrenceReport {version:1;edges:StructuralCooccurrenceEdge[];summary:{edges:number;texts:number;sourceClusters:number;totalWeight:number};}
export function buildStructuralCooccurrenceReport(observations:readonly StructuralObservation[],pairs:readonly NamedPairObservation[],ledger:StructuralRoleEvidenceLedger|undefined):StructuralCooccurrenceReport{
  const evidence=ledger?.entries||[],edges:StructuralCooccurrenceEdge[]=[];
  for(const item of evidence){const source=observations.find(observation=>observation.id===item.observationId);if(!source)continue;const matches=pairs.filter(pair=>pair.key===source.value&&pair.sourceObservationId!==source.id);for(const pair of matches){const id=`co:${item.clusterId}:${item.role}:${pair.id}`;const existing=edges.find(edge=>edge.id===id);if(existing){existing.evidenceCount++;existing.documentIds=[...new Set([...existing.documentIds,item.documentId,pair.documentId])].sort();existing.weight=Number(Math.min(1,existing.evidenceCount*.5).toFixed(3));}else edges.push({id,text:source.value,sourceClusterId:item.clusterId,sourceObservationId:source.id,sourceRole:item.role,pairObservationId:pair.id,pairCommandFamily:pair.commandFamily,pairSide:"KEY",documentIds:[...new Set([item.documentId,pair.documentId])].sort(),evidenceCount:1,weight:.5,status:"SUPPORTING"});}}
  const texts=new Set(edges.map(edge=>edge.text)),clusters=new Set(edges.map(edge=>edge.sourceClusterId));return {version:1,edges:edges.sort((a,b)=>a.text.localeCompare(b.text)||a.id.localeCompare(b.id)),summary:{edges:edges.length,texts:texts.size,sourceClusters:clusters.size,totalWeight:Number(edges.reduce((sum,edge)=>sum+edge.weight,0).toFixed(3))}};
}
