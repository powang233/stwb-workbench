import type {ContextBoundaryRule} from "./context-boundary.js";
import {learningAutomationDecision,type LearningAutomationDecision} from "./legacy-learning-disabled.js";
import type {ReviewEvidenceSource} from "./review-evidence.js";
import {reviewEvidenceWeight} from "./review-evidence.js";

export interface BoundaryEvidenceLedgerEntry{
 modeId:string;boundaryId:string;command:string;slotKey:string;role:string;rule:ContextBoundaryRule;
 positive:number;negative:number;weightedPositive:number;weightedNegative:number;confidence:number;conflicts:number;
 positiveDocuments:string[];negativeDocuments:string[];positiveDocumentCounts:Record<string,number>;negativeDocumentCounts:Record<string,number>;automation:LearningAutomationDecision;status:"VALIDATING"|"SUGGEST"|"FAST_CONFIRM"|"AUTO_ELIGIBLE"|"SUSPENDED";
}
export interface BoundaryEvidenceLedger{version:1;entries:BoundaryEvidenceLedgerEntry[];}
export function createBoundaryEvidenceLedger():BoundaryEvidenceLedger{return {version:1,entries:[]};}
function status(weightedPositive:number,positiveDocuments:number,negative:number):BoundaryEvidenceLedgerEntry["status"]{
 if(negative>0)return "SUSPENDED";
 if(positiveDocuments<2)return "VALIDATING";
 if(weightedPositive>=12)return "AUTO_ELIGIBLE";
 if(weightedPositive>=6)return "FAST_CONFIRM";
 if(weightedPositive>=3)return "SUGGEST";
 return "VALIDATING";
}
export function recordBoundaryEvidence(ledger:BoundaryEvidenceLedger|undefined,input:{modeId:string;boundaryId:string;command:string;slotKey:string;role:string;rule:ContextBoundaryRule;accepted:boolean;documentId?:string;source?:ReviewEvidenceSource;}):BoundaryEvidenceLedger{
 const current=ledger||createBoundaryEvidenceLedger();const source=input.source||"MANUAL_SINGLE";const weight=reviewEvidenceWeight(source);
 const old=current.entries.find(x=>x.boundaryId===input.boundaryId);
 const positive=(old?.positive||0)+(input.accepted?1:0),negative=(old?.negative||0)+(input.accepted?0:1);
 const weightedPositive=Number(((old?.weightedPositive||0)+(input.accepted?weight:0)).toFixed(6));
 const weightedNegative=Number(((old?.weightedNegative||0)+(input.accepted?0:weight)).toFixed(6));
 const positiveDocumentCounts={...(old?.positiveDocumentCounts||Object.fromEntries((old?.positiveDocuments||[]).map(id=>[id,1])))};
 const negativeDocumentCounts={...(old?.negativeDocumentCounts||Object.fromEntries((old?.negativeDocuments||[]).map(id=>[id,1])))};
 if(input.documentId){const counts=input.accepted?positiveDocumentCounts:negativeDocumentCounts;counts[input.documentId]=(counts[input.documentId]||0)+1;}
 const positiveDocuments=Object.keys(positiveDocumentCounts).filter(id=>(positiveDocumentCounts[id]??0)>0).sort();
 const negativeDocuments=Object.keys(negativeDocumentCounts).filter(id=>(negativeDocumentCounts[id]??0)>0).sort();
 const samples=positive+negative,confidence=samples?positive/samples:0,conflicts=Math.min(positive,negative);
 const automation=learningAutomationDecision({weightedPositive,weightedNegative,confidence,conflicts});
 const next:BoundaryEvidenceLedgerEntry={modeId:input.modeId,boundaryId:input.boundaryId,command:input.command,slotKey:input.slotKey,role:input.role,rule:input.rule,positive,negative,weightedPositive,weightedNegative,confidence,conflicts,positiveDocuments,negativeDocuments,positiveDocumentCounts,negativeDocumentCounts,automation,status:status(weightedPositive,positiveDocuments.length,negative)};
 return {version:1,entries:[...current.entries.filter(x=>x.boundaryId!==input.boundaryId),next].sort((a,b)=>a.boundaryId.localeCompare(b.boundaryId))};
}

export function removeBoundaryEvidence(ledger:BoundaryEvidenceLedger|undefined,boundaryId:string,accepted:boolean,documentId?:string):BoundaryEvidenceLedger{
 const current=ledger||createBoundaryEvidenceLedger();
 const old=current.entries.find(entry=>entry.boundaryId===boundaryId);if(!old)return current;
 const positive=Math.max(0,old.positive-(accepted?1:0));
 const negative=Math.max(0,old.negative-(accepted?0:1));
 const weightedPositive=Math.max(0,Number((old.weightedPositive-(accepted?1:0)).toFixed(6)));
 const weightedNegative=Math.max(0,Number((old.weightedNegative-(accepted?0:1)).toFixed(6)));
 const positiveDocumentCounts={...(old.positiveDocumentCounts||Object.fromEntries(old.positiveDocuments.map(id=>[id,1])))};
 const negativeDocumentCounts={...(old.negativeDocumentCounts||Object.fromEntries(old.negativeDocuments.map(id=>[id,1])))};
 if(documentId){const counts=accepted?positiveDocumentCounts:negativeDocumentCounts;counts[documentId]=Math.max(0,(counts[documentId]||0)-1);if(counts[documentId]===0)delete counts[documentId];}
 const positiveDocuments=Object.keys(positiveDocumentCounts).filter(id=>(positiveDocumentCounts[id]??0)>0).sort();
 const negativeDocuments=Object.keys(negativeDocumentCounts).filter(id=>(negativeDocumentCounts[id]??0)>0).sort();
 const samples=positive+negative,confidence=samples?positive/samples:0,conflicts=Math.min(positive,negative);
 const automation=learningAutomationDecision({weightedPositive,weightedNegative,confidence,conflicts});
 const next={...old,positive,negative,weightedPositive,weightedNegative,positiveDocuments,negativeDocuments,positiveDocumentCounts,negativeDocumentCounts,confidence,conflicts,automation,status:status(weightedPositive,positiveDocuments.length,negative)};
 return {version:1,entries:[...current.entries.filter(entry=>entry.boundaryId!==boundaryId),next].sort((a,b)=>a.boundaryId.localeCompare(b.boundaryId))};
}