export type CommandSlotShadowDecision="MATCH"|"REJECT"|"NEW_PATTERN";
export interface CommandSlotShadowReviewEvidence {
  id:string;
  sourcePatternId:string;
  candidatePatternId:string;
  itemId:string;
  decision:CommandSlotShadowDecision;
  projectHash:string;
  documentId:string;
  reviewerId:string;
  createdAt:string;
}
export interface CommandSlotShadowReviewLedger {version:1;entries:CommandSlotShadowReviewEvidence[];}
export interface CommandSlotShadowReviewMetrics {reviewed:number;matched:number;rejected:number;newPattern:number;precision:number|null;}
export function createCommandSlotShadowReviewLedger():CommandSlotShadowReviewLedger{return {version:1,entries:[]};}
export function recordCommandSlotShadowReview(ledger:CommandSlotShadowReviewLedger|undefined,evidence:CommandSlotShadowReviewEvidence):CommandSlotShadowReviewLedger{
  const current=ledger||createCommandSlotShadowReviewLedger();
  const key=`${evidence.sourcePatternId}:${evidence.candidatePatternId}:${evidence.itemId}`;
  const entries=current.entries.filter(item=>`${item.sourcePatternId}:${item.candidatePatternId}:${item.itemId}`!==key);
  return {version:1,entries:[...entries,evidence].sort((a,b)=>a.createdAt.localeCompare(b.createdAt)||a.id.localeCompare(b.id))};
}
export function commandSlotShadowReviewMetrics(ledger:CommandSlotShadowReviewLedger|undefined,sourcePatternId:string):CommandSlotShadowReviewMetrics{
  const entries=(ledger?.entries||[]).filter(item=>item.sourcePatternId===sourcePatternId);
  const matched=entries.filter(item=>item.decision==="MATCH").length;
  const rejected=entries.filter(item=>item.decision==="REJECT").length;
  const newPattern=entries.filter(item=>item.decision==="NEW_PATTERN").length;
  const reviewed=matched+rejected;
  return {reviewed,matched,rejected,newPattern,precision:reviewed?matched/reviewed:null};
}
