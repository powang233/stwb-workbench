import type {StructuralObservation} from "./structural-observation.js";
import type {StructuralCluster} from "./structural-clustering.js";
import type {StructuralSemanticRole} from "./structural-role-evidence.js";
import { resourceLikeRegex } from "./resource-patterns.js";

export type ActiveStructuralTier="AUTO"|"FAST_CONFIRM"|"MANUAL";
export interface ActiveStructuralDecision {
  clusterId:string;role:StructuralSemanticRole|null;tier:ActiveStructuralTier;
  sampleCount:number;documentCount:number;dominantRatio:number;confidenceLowerBound:number;
  candidateObservationIds:string[];excludedObservationIds:string[];reasons:string[];blockers:string[];
}
export interface ActiveStructuralReviewReport {version:1;policyVersion:"active-structural-review-v1";items:ActiveStructuralDecision[];summary:{auto:number;fastConfirm:number;manual:number;coveredObservations:number};}

const natural=/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{L}]/u;
const resource=resourceLikeRegex();
function wilsonLower(success:number,total:number,z=1.96):number{if(!total)return 0;const p=success/total,z2=z*z,den=1+z2/total;return (p+z2/(2*total)-z*Math.sqrt((p*(1-p)+z2/(4*total))/total))/den;}
function inferredRole(item:StructuralObservation):StructuralSemanticRole|null{
  const value=item.value.trim();
  if(!value)return "RESOURCE";
  if(item.valueShape==="RESOURCE"||resource.test(value))return "RESOURCE";
  if(item.nextLineShape==="OPEN_QUOTE_TEXT"||item.nextBlockShape==="MULTILINE_DIALOGUE")return "ENTITY";
  if(item.slotKind==="named"&&/^(?:text|message|caption|title|label|prompt|dialogue|content)$/iu.test(item.slotName||""))return "TEXT";
  if(item.valueShape==="QUOTED"&&natural.test(value)&&[...value].length>=2)return "TEXT";
  return null;
}
function decide(cluster:StructuralCluster,observations:Map<string,StructuralObservation>):ActiveStructuralDecision{
  const members=cluster.observationIds.map(id=>observations.get(id)).filter((x):x is StructuralObservation=>Boolean(x));
  const votes=new Map<StructuralSemanticRole,StructuralObservation[]>();const unresolved:StructuralObservation[]=[];
  for(const item of members){const role=inferredRole(item);if(!role)unresolved.push(item);else{const list=votes.get(role)||[];list.push(item);votes.set(role,list);}}
  const ranked=[...votes.entries()].sort((a,b)=>b[1].length-a[1].length);const winner=ranked[0];
  const role=winner?.[0]??null,dominant=winner?.[1]??[],ratio=members.length?dominant.length/members.length:0,lower=wilsonLower(dominant.length,members.length);
  const conflicts=ranked.slice(1).reduce((n,[,items])=>n+items.length,0),documents=new Set(dominant.map(x=>x.documentId));
  const blockers:string[]=[];if(!role)blockers.push("没有足够的结构上下文确定槽位角色");if(conflicts)blockers.push(`存在 ${conflicts} 个角色冲突样本`);if(unresolved.length)blockers.push(`存在 ${unresolved.length} 个无法判断样本`);
  let tier:ActiveStructuralTier="MANUAL";
  if(role&&members.length>=20&&documents.size>=3&&ratio>=.97&&lower>=.80&&!conflicts&&!unresolved.length)tier="AUTO";
  else if(role&&members.length>=8&&documents.size>=2&&ratio>=.85&&conflicts/members.length<=.05)tier="FAST_CONFIRM";
  const reasons=[`同结构样本 ${members.length} 个，覆盖 ${cluster.documentCount} 个文档`,role?`主导角色 ${role}，一致率 ${(ratio*100).toFixed(1)}%`:"未形成主导角色",`Wilson 95% 下限 ${(lower*100).toFixed(1)}%`];
  return {clusterId:cluster.id,role,tier,sampleCount:members.length,documentCount:cluster.documentCount,dominantRatio:Number(ratio.toFixed(4)),confidenceLowerBound:Number(lower.toFixed(4)),candidateObservationIds:dominant.map(x=>x.id).sort(),excludedObservationIds:members.filter(x=>!dominant.includes(x)).map(x=>x.id).sort(),reasons,blockers};
}
export function buildActiveStructuralReview(observations:readonly StructuralObservation[],clusters:readonly StructuralCluster[]):ActiveStructuralReviewReport{
  const map=new Map(observations.map(x=>[x.id,x]));const items=clusters.map(cluster=>decide(cluster,map)).sort((a,b)=>({AUTO:0,FAST_CONFIRM:1,MANUAL:2}[a.tier]-{AUTO:0,FAST_CONFIRM:1,MANUAL:2}[b.tier])||b.sampleCount-a.sampleCount||a.clusterId.localeCompare(b.clusterId));
  return {version:1,policyVersion:"active-structural-review-v1",items,summary:{auto:items.filter(x=>x.tier==="AUTO").length,fastConfirm:items.filter(x=>x.tier==="FAST_CONFIRM").length,manual:items.filter(x=>x.tier==="MANUAL").length,coveredObservations:items.filter(x=>x.tier!=="MANUAL").reduce((n,x)=>n+x.candidateObservationIds.length,0)}};
}

export interface ActiveStructuralApplyPlan {version:1;planToken:string;clusterId:string;role:StructuralSemanticRole;observationIds:string[];tier:"AUTO"|"FAST_CONFIRM";allowed:boolean;reason:string;}
function stableHash(value:string):string{let h=2166136261;for(let i=0;i<value.length;i++){h^=value.charCodeAt(i);h=Math.imul(h,16777619);}return (h>>>0).toString(16).padStart(8,"0");}
function previewApply(report:ActiveStructuralReviewReport,clusterId:string,requiredTier:"AUTO"|"FAST_CONFIRM",manualEvidence:readonly {clusterId:string;role:StructuralSemanticRole;observationId:string}[]=[]):ActiveStructuralApplyPlan{
  const item=report.items.find(x=>x.clusterId===clusterId),manual=manualEvidence.filter(x=>x.clusterId===clusterId);
  const conflicting=Boolean(item?.role&&manual.some(x=>x.role!==item.role));
  const role=item?.role??"DATA",ids=item?.candidateObservationIds??[];
  const allowed=Boolean(item&&item.tier===requiredTier&&item.role&&ids.length&&!conflicting);
  const reason=!item?"未找到主动结构审核项":item.tier!==requiredTier?`当前结构为 ${item.tier}，不是 ${requiredTier}`:conflicting?"存在与主动判断冲突的人工结构角色证据":!ids.length?"没有可应用的结构观察":requiredTier==="AUTO"?"达到主动结构自动审核门槛":"达到主动结构一键确认门槛，等待人工确认";
  const payload=[report.policyVersion,requiredTier,clusterId,role,...ids].join("|");
  return {version:1,planToken:`active-struct-${stableHash(payload)}`,clusterId,role,observationIds:ids,tier:requiredTier,allowed,reason};
}
export function previewActiveStructuralApply(report:ActiveStructuralReviewReport,clusterId:string,manualEvidence:readonly {clusterId:string;role:StructuralSemanticRole;observationId:string}[]=[]):ActiveStructuralApplyPlan{return previewApply(report,clusterId,"AUTO",manualEvidence);}
export function previewActiveStructuralFastConfirm(report:ActiveStructuralReviewReport,clusterId:string,manualEvidence:readonly {clusterId:string;role:StructuralSemanticRole;observationId:string}[]=[]):ActiveStructuralApplyPlan{return previewApply(report,clusterId,"FAST_CONFIRM",manualEvidence);}
