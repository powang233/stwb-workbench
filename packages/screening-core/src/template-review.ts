import { screenDocument } from "./pipeline.js";
import type {
  CommandTemplate, DiscoveredTemplate, KnowledgeCatalog, KnowledgePack,
  ScreeningOptions, SourceDocument, TemplateDecision, TemplateImpactReport,
  TemplateReviewResult
} from "./types.js";

const safeToken=(value:string)=>/^[A-Za-z_@#$\\*][\w@#$\\*.-]{0,63}$/u.test(value);

function toCommandTemplate(template:DiscoveredTemplate):CommandTemplate{
  const speaker=template.slots.find(x=>x.suggestedRole==="SPEAKER");
  const text=template.slots.find(x=>x.suggestedRole==="TEXT"&&x.open&&x.close);
  if(speaker&&text&&speaker.index===0&&text.index===1){
    return {kind:"speaker-dialogue",token:template.token,separator:",",open:text.open!,close:text.close!};
  }
  return {kind:"protect-rest",token:template.token};
}

export function reviewDiscoveredTemplates(
  templates:readonly DiscoveredTemplate[],decisions:readonly TemplateDecision[],packId:string,
  extensions:string[]=[]
):TemplateReviewResult{
  if(!/^[a-z0-9][a-z0-9-]{1,63}$/u.test(packId))throw new Error(`项目知识包ID无效: ${packId}`);
  const byToken=new Map(decisions.map(x=>[x.token,x]));const accepted:CommandTemplate[]=[];const rejected:string[]=[];const disabled:string[]=[];
  for(const template of templates){
    const decision=byToken.get(template.token);if(!decision||decision.status==="DISABLED"){disabled.push(template.token);continue;}
    if(decision.status==="REJECTED"){rejected.push(template.token);continue;}
    if(!safeToken(template.token))throw new Error(`模板词元不安全: ${template.token}`);
    const revised:DiscoveredTemplate={...template,slots:template.slots.map(slot=>({...slot,suggestedRole:decision.slotRoles?.[slot.index]??slot.suggestedRole}))};
    accepted.push(toCommandTemplate(revised));
  }
  const pack:KnowledgePack={id:packId,family:"scenario",extensions:[...new Set(extensions.map(x=>x.toLowerCase().replace(/^\./,"")))],notes:"Project-reviewed templates exported by STWB.",commandTemplates:accepted};
  return {version:1,pack,accepted:accepted.map(x=>x.token),rejected,disabled};
}

export function findTemplateConflicts(pack:KnowledgePack,catalog:KnowledgeCatalog):string[]{
  const conflicts:string[]=[];const local=new Map((pack.commandTemplates??[]).map(x=>[x.token,x]));
  for(const existing of catalog.packs)for(const template of existing.commandTemplates??[]){
    const current=local.get(template.token);if(!current)continue;
    if(JSON.stringify(current)!==JSON.stringify(template))conflicts.push(`${pack.id}:${template.token} 与 ${existing.id} 冲突`);
  }
  return conflicts;
}

export function previewTemplateImpact(document:SourceDocument,pack:KnowledgePack,options:Partial<ScreeningOptions>={}):TemplateImpactReport{
  const baseCatalog:KnowledgeCatalog={version:1,packs:[]};const activeCatalog:KnowledgeCatalog={version:1,packs:[pack]};
  const before=screenDocument(document,{...options,outputMode:"diagnostic",knowledgeCatalog:baseCatalog,enabledKnowledgePackIds:[]});
  const after=screenDocument(document,{...options,outputMode:"diagnostic",knowledgeCatalog:activeCatalog,enabledKnowledgePackIds:[pack.id]});
  const changed=after.segments.filter((segment,index)=>{
    const previous=before.segments[index];return previous?.classification?.label!==segment.classification?.label||previous?.classification?.entityRole!==segment.classification?.entityRole||previous?.classification?.textRole!==segment.classification?.textRole;
  }).slice(0,100).map(segment=>{const role=segment.classification?.entityRole??segment.classification?.textRole;return {start:segment.start,end:segment.end,raw:segment.raw,before:before.segments.find(x=>x.start===segment.start&&x.end===segment.end)?.classification?.label??"UNKNOWN",after:segment.classification?.label??"UNKNOWN",...(role?{role}:{})};});
  return {version:1,before:before.stats,after:after.stats,delta:{translationUnits:after.stats.translationUnits-before.stats.translationUnits,unknown:after.stats.labelCounts.UNKNOWN-before.stats.labelCounts.UNKNOWN,protectedItems:after.stats.protectedItems-before.stats.protectedItems},changed};
}
