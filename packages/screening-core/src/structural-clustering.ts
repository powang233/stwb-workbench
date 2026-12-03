import type {StructuralObservation} from "./structural-observation.js";
export interface StructuralClusterSignature {
  commandFamily:string;argumentMode:StructuralObservation["argumentMode"];slotKind:StructuralObservation["slotKind"];
  slotIndex?:number;slotName?:string;slotNameMode?:"DECLARED"|"DYNAMIC_KEY";valueShape:string;delimiterBefore?:string;delimiterAfter?:string;
  nextLineShape:StructuralObservation["nextLineShape"];nextBlockShape:StructuralObservation["nextBlockShape"];indentation:number;quotePair?:string;
}
export interface StructuralCluster {
  id:string;signature:StructuralClusterSignature;observationIds:string[];sampleValues:string[];documentIds:string[];sampleCount:number;documentCount:number;semanticRole:null;
}
export interface StructuralClusteringResult {version:1;clusters:StructuralCluster[];observationCount:number;}
function stableHash(value:string):string{let hash=2166136261;for(let i=0;i<value.length;i++){hash^=value.charCodeAt(i);hash=Math.imul(hash,16777619);}return (hash>>>0).toString(16).padStart(8,"0");}
function signatureFor(item:StructuralObservation):StructuralClusterSignature{return {commandFamily:item.commandFamily,argumentMode:item.argumentMode,slotKind:item.slotKind,...(item.slotIndex!==undefined?{slotIndex:item.slotIndex}:{}),...(item.slotNameMode==="DECLARED"&&item.slotName?{slotName:item.slotName.toLowerCase(),slotNameMode:item.slotNameMode}:item.slotNameMode?{slotNameMode:item.slotNameMode}:{}),valueShape:item.valueShape,...(item.delimiterBefore?{delimiterBefore:item.delimiterBefore}:{}),...(item.delimiterAfter?{delimiterAfter:item.delimiterAfter}:{}),nextLineShape:item.nextLineShape,nextBlockShape:item.nextBlockShape,indentation:item.indentation,...(item.quotePair?{quotePair:item.quotePair}:{})};}
function signatureKey(signature:StructuralClusterSignature):string{return JSON.stringify(signature);}
export function clusterStructuralObservations(observations:readonly StructuralObservation[]):StructuralClusteringResult{
  const groups=new Map<string,{signature:StructuralClusterSignature;items:StructuralObservation[]}>();
  for(const item of observations){const signature=signatureFor(item),key=signatureKey(signature),group=groups.get(key);if(group)group.items.push(item);else groups.set(key,{signature,items:[item]});}
  const clusters=[...groups.entries()].map(([key,group])=>{const documents=[...new Set(group.items.map(item=>item.documentId))].sort(),values=[...new Set(group.items.map(item=>item.value))].slice(0,8);return {id:`structure:${stableHash(key)}`,signature:group.signature,observationIds:group.items.map(item=>item.id).sort(),sampleValues:values,documentIds:documents,sampleCount:group.items.length,documentCount:documents.length,semanticRole:null};}).sort((a,b)=>b.sampleCount-a.sampleCount||a.id.localeCompare(b.id));
  return {version:1,clusters,observationCount:observations.length};
}
