import type {AnchorLearningCandidate,AnchorOverloadSubcluster,AnchorReviewImpact,AnchorReviewItem,AnchorReviewQueue,AnchorReviewRisk} from "./types.js";

function riskFor(candidate:AnchorLearningCandidate,subcluster:AnchorOverloadSubcluster):AnchorReviewRisk{
  if(!subcluster.publishable)return "HIGH";
  if(candidate.overloaded||candidate.score.blockers.length)return "MEDIUM";
  return "LOW";
}
function actionsFor(subcluster:AnchorOverloadSubcluster):AnchorReviewItem["actions"]{
  if(!subcluster.publishable)return ["KEEP_CANDIDATE","REJECT"];
  if(subcluster.role==="TEXT")return ["APPROVE_TEXT","KEEP_CANDIDATE","REJECT"];
  if(subcluster.role==="AMBIGUOUS")return ["KEEP_CANDIDATE","REJECT"];
  return ["APPROVE_PROTECTED","KEEP_CANDIDATE","REJECT"];
}
function impactFor(candidate:AnchorLearningCandidate,subcluster:AnchorOverloadSubcluster):AnchorReviewImpact{
  const changed=subcluster.examples.map(x=>({documentId:x.documentId,raw:x.raw,beforeRole:x.rootEvidenceIds.length?x.role:"UNKNOWN",afterRole:subcluster.role,risk:x.rootEvidenceIds.length?"LOW" as const:"MEDIUM" as const,evidenceIds:x.rootEvidenceIds}));
  const blockers=[...subcluster.blockers];
  if(candidate.overloaded&&!subcluster.publishable)blockers.push("父候选为重载命令，当前子簇证据不足");
  return {estimated:{matched:subcluster.support,toText:subcluster.role==="TEXT"?subcluster.support:0,toProtected:["PATH","NUMBER","IDENTIFIER"].includes(subcluster.role)?subcluster.support:0,ambiguous:subcluster.role==="AMBIGUOUS"?subcluster.support:0},changed,safety:{readOnly:true,sourceRoundTripRequired:true,structuralFingerprintRequired:true,blockers:[...new Set(blockers)]}};
}
export function buildAnchorReviewQueue(candidates:readonly AnchorLearningCandidate[]):AnchorReviewQueue{
  const items:AnchorReviewItem[]=[];
  for(const candidate of candidates)for(const subcluster of candidate.subclusters??[]){const risk=riskFor(candidate,subcluster);items.push({id:`anchor-review:${subcluster.id}`,candidateId:candidate.id,subclusterId:subcluster.id,commandToken:candidate.commandToken??"",role:subcluster.role,status:subcluster.publishable?"READY":"BLOCKED",risk,reason:subcluster.publishable?`子簇证据满足审核门槛：${subcluster.support} 个样本`:`子簇暂不可发布：${subcluster.blockers.join("；")}`,actions:actionsFor(subcluster),discriminator:subcluster.discriminator,examples:subcluster.examples.slice(0,10),impact:impactFor(candidate,subcluster)});}
  items.sort((a,b)=>({HIGH:0,MEDIUM:1,LOW:2}[a.risk]-{HIGH:0,MEDIUM:1,LOW:2}[b.risk])||a.commandToken.localeCompare(b.commandToken)||a.role.localeCompare(b.role));
  return {version:1,mode:"READ_ONLY",items,summary:{high:items.filter(x=>x.risk==="HIGH").length,medium:items.filter(x=>x.risk==="MEDIUM").length,low:items.filter(x=>x.risk==="LOW").length,ready:items.filter(x=>x.status==="READY").length,blocked:items.filter(x=>x.status==="BLOCKED").length}};
}
