import { findTemplateConflicts, previewTemplateImpact } from "./template-review.js";
import { verifyVersionedKnowledgePack } from "./project-templates.js";
import { projectContentHash } from "./project-state.js";
import type {
  CommandTemplate, KnowledgeCatalog, KnowledgePack, ProjectDocumentInput,
  ProjectTemplateDiscovery, ReviewQueue, ReviewQueueItem, ScreeningOptions,
  TemplateDriftReport, VersionedKnowledgePack
} from "./types.js";

const safeToken=/^[A-Za-z_@#$\\*][\w@#$\\*.-]{0,63}$/u;
const safeBoundary=(value:string)=>value.length>0&&value.length<=8&&!/[\r\n\u0000]/u.test(value);

function templateKey(template:CommandTemplate):string{return template.token;}

export function validateKnowledgePackStrict(pack:KnowledgePack):string[]{
  const errors:string[]=[];const seen=new Set<string>();
  if(!/^[a-z0-9][a-z0-9-]{1,63}$/u.test(pack.id))errors.push(`知识包ID无效: ${pack.id}`);
  if(!Array.isArray(pack.extensions)||pack.extensions.some(x=>!/^[a-z0-9]{1,16}$/u.test(x)))errors.push("扩展名列表无效");
  for(const template of pack.commandTemplates??[]){
    if(!safeToken.test(template.token))errors.push(`模板词元不安全: ${template.token}`);
    const key=templateKey(template);if(seen.has(key))errors.push(`知识包内模板重复: ${template.token}`);seen.add(key);
    if(template.kind==="speaker-dialogue"){
      if(!safeBoundary(template.separator))errors.push(`分隔符不安全: ${template.token}`);
      if(!safeBoundary(template.open)||!safeBoundary(template.close))errors.push(`包装符不安全: ${template.token}`);
      if(template.open===template.close&&template.open.length>1)errors.push(`包装符歧义: ${template.token}`);
    }
  }
  const tokens=[...seen].sort((a,b)=>a.length-b.length);
  for(let i=0;i<tokens.length;i++)for(let j=i+1;j<tokens.length;j++){
    const short=tokens[i]!,long=tokens[j]!;if(long.startsWith(short)&&long!==short)errors.push(`模板前缀重叠: ${short} / ${long}`);
  }
  return [...new Set(errors)];
}

export function loadVersionedKnowledgePack(pack:VersionedKnowledgePack):VersionedKnowledgePack{
  const errors=validateKnowledgePackStrict(pack);
  if(!Number.isInteger(pack.revision)||pack.revision<1)errors.push("知识包修订号无效");
  if(!/^\d{4}-\d{2}-\d{2}T/u.test(pack.createdAt)||Number.isNaN(Date.parse(pack.createdAt)))errors.push("知识包创建时间无效");
  if(!verifyVersionedKnowledgePack(pack))errors.push("知识包内容哈希不匹配");
  if(errors.length)throw new Error(errors.join("; "));
  return pack;
}

function riskOf(item:Omit<ReviewQueueItem,"risk"|"actions">):ReviewQueueItem["risk"]{
  if(item.kind==="DRIFT"&&(item.status==="DRIFTED"||item.status==="MISSING"))return "HIGH";
  const templateImpact=item.impact&&"delta" in item.impact?item.impact:undefined;
  if(item.kind==="CONFLICT"||templateImpact?.delta.translationUnits&&Math.abs(templateImpact.delta.translationUnits)>=20)return "HIGH";
  if(item.kind==="DRIFT"&&item.status==="WEAKENED")return "MEDIUM";
  if(templateImpact&&(templateImpact.delta.unknown>0||Math.abs(templateImpact.delta.translationUnits)>=5))return "MEDIUM";
  return "LOW";
}

export function buildReviewQueue(
  documents:readonly ProjectDocumentInput[],discovery:ProjectTemplateDiscovery,
  catalog:KnowledgeCatalog,drift?:TemplateDriftReport,options:Partial<ScreeningOptions>={}
):ReviewQueue{
  const items:ReviewQueueItem[]=[];const projectHash=projectContentHash(documents);const projectSource=(kind:string,token:string)=>({version:1 as const,documentId:"*project*",sourceTextHash:projectHash,kind,normalizedShape:token.normalize("NFKC")});
  for(const template of discovery.templates){
    const parameterizedTemplate=discovery.parameterizedTemplates?.find(item=>item.token===template.token);
    const previewTemplate:CommandTemplate=parameterizedTemplate??(template.slots[0]?.suggestedRole==="SPEAKER"&&template.slots[1]?.suggestedRole==="TEXT"&&template.slots[1]?.open&&template.slots[1]?.close?{kind:"speaker-dialogue",token:template.token,separator:",",open:template.slots[1].open,close:template.slots[1].close}:{kind:"protect-rest",token:template.token});
    const pack:KnowledgePack={id:"preview-template",family:"scenario",extensions:[],notes:"preview",commandTemplates:[previewTemplate]};
    const impact=documents[0]?previewTemplateImpact(documents[0].document,pack,options):undefined;
    const optionalCount=parameterizedTemplate?.parameters.filter(x=>x.cardinality==="0..1"||x.cardinality==="0..N").length??0;
    const base={id:`candidate:${template.token}`,sourceKey:projectSource("CANDIDATE",template.token),kind:"CANDIDATE" as const,token:template.token,status:"DISCOVERED",reason:parameterizedTemplate?`${template.fileCount}/${discovery.fileCount} 文件，${parameterizedTemplate.parameters.length} 个参数，其中 ${optionalCount} 个可选，置信度 ${parameterizedTemplate.confidence}`:`${template.fileCount}/${discovery.fileCount} 文件，置信度 ${template.confidence}`,...(parameterizedTemplate?{parameterizedTemplate}:{}),...(impact?{impact}:{})};
    items.push({...base,risk:riskOf(base),actions:["ACCEPT","PAUSE","REJECT","VIEW_IMPACT"]});
    for(const conflict of findTemplateConflicts(pack,catalog)){
      const conflictBase={id:`conflict:${template.token}`,sourceKey:projectSource("CONFLICT",template.token),kind:"CONFLICT" as const,token:template.token,status:"CONFLICT",reason:conflict};
      items.push({...conflictBase,risk:riskOf(conflictBase),actions:["PAUSE","REJECT","VIEW_IMPACT"]});
    }
  }
  for(const driftItem of drift?.items??[]){
    const base={id:`drift:${driftItem.token}`,sourceKey:projectSource("DRIFT",driftItem.token),kind:"DRIFT" as const,token:driftItem.token,status:driftItem.status,reason:driftItem.reason};
    const actions=driftItem.status==="STABLE"?["ACCEPT","VIEW_IMPACT"] as const:driftItem.status==="WEAKENED"?["ACCEPT","PAUSE","VIEW_IMPACT"] as const:["PAUSE","REJECT","VIEW_IMPACT"] as const;
    items.push({...base,risk:riskOf(base),actions:[...actions]});
  }
  items.sort((a,b)=>({HIGH:0,MEDIUM:1,LOW:2}[a.risk]-{HIGH:0,MEDIUM:1,LOW:2}[b.risk])||a.token.localeCompare(b.token));
  return {version:1,items,summary:{high:items.filter(x=>x.risk==="HIGH").length,medium:items.filter(x=>x.risk==="MEDIUM").length,low:items.filter(x=>x.risk==="LOW").length}};
}

export function applySafetyPolicy(pack:VersionedKnowledgePack,drift:TemplateDriftReport):KnowledgePack{
  loadVersionedKnowledgePack(pack);const status=new Map(drift.items.map(x=>[x.token,x.status]));
  return {...pack,commandTemplates:(pack.commandTemplates??[]).filter(template=>{const state=status.get(template.token);return state==="STABLE"||state==="WEAKENED";})};
}
