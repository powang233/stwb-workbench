import type {StructuralObservation} from "./structural-observation.js";
export interface NamedPairObservation {
  id:string;sourceObservationId:string;documentId:string;line:number;commandToken:string;commandFamily:string;
  key:string;keyStart:number;keyEnd:number;keyShape:string;value:string;valueStart:number;valueEnd:number;valueShape:string;
  keyRoleHypothesis:null;valueRoleHypothesis:null;
}
export function buildNamedPairObservations(observations:readonly StructuralObservation[]):NamedPairObservation[]{return observations.filter(item=>item.slotKind==="named"&&item.key!==undefined&&item.keyStart!==undefined&&item.keyEnd!==undefined).map(item=>({id:`pair:${item.id}`,sourceObservationId:item.id,documentId:item.documentId,line:item.line,commandToken:item.commandToken,commandFamily:item.commandFamily,key:item.key!,keyStart:item.keyStart!,keyEnd:item.keyEnd!,keyShape:item.keyShape||"VALUE",value:item.value,valueStart:item.valueStart,valueEnd:item.valueEnd,valueShape:item.valueShape,keyRoleHypothesis:null,valueRoleHypothesis:null})).sort((a,b)=>a.documentId.localeCompare(b.documentId)||a.keyStart-b.keyStart||a.id.localeCompare(b.id));}
