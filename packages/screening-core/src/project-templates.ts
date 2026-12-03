import { discoverCommandTemplates } from "./template-discovery.js";
import { discoverParameterizedTemplates } from "./generic-command.js";
import type {
  CommandTemplate, DiscoveredTemplate, DiscoveredTemplateSlot, KnowledgePack, ProjectDocumentInput,
  ProjectTemplateDiscovery, TemplateDriftItem, TemplateDriftReport, VersionedKnowledgePack
} from "./types.js";
import { checksum } from "./protection.js";

const key=(template:DiscoveredTemplate)=>`${template.token}\u0000${template.slots.length}`;

export function discoverProjectTemplates(documents:readonly ProjectDocumentInput[]):ProjectTemplateDiscovery{
  const groups=new Map<string,{templates:DiscoveredTemplate[];fileIds:Set<string>}>();
  for(const item of documents){
    const report=discoverCommandTemplates(item.document.text);
    for(const template of report.templates){const k=key(template);const group=groups.get(k)??{templates:[],fileIds:new Set<string>()};group.templates.push(template);group.fileIds.add(item.id);groups.set(k,group);}
  }
  const templates=[];
  for(const group of groups.values()){
    const first=group.templates[0]!;const files=group.fileIds.size;const cappedEvidence=group.templates.reduce((n,t)=>n+Math.min(t.evidenceCount,20),0);
    const slots:DiscoveredTemplateSlot[]=first.slots.map((slot,index)=>{
      const peers=group.templates.map(t=>t.slots[index]).filter((x):x is DiscoveredTemplateSlot=>Boolean(x));
      const roleCounts=new Map<string,number>();const shapeCounts=new Map<string,number>();
      for(const peer of peers){roleCounts.set(peer.suggestedRole,(roleCounts.get(peer.suggestedRole)??0)+1);shapeCounts.set(peer.shape,(shapeCounts.get(peer.shape)??0)+1);}
      const role=[...roleCounts].sort((a,b)=>b[1]-a[1])[0]?.[0] as DiscoveredTemplateSlot["suggestedRole"]??slot.suggestedRole;
      const shape=[...shapeCounts].sort((a,b)=>b[1]-a[1])[0]?.[0] as DiscoveredTemplateSlot["shape"]??slot.shape;
      const wrappers=new Set(peers.map(x=>`${x.open??""}\u0000${x.close??""}`));
      return {index,shape,distinctValues:Math.max(...peers.map(x=>x.distinctValues),0),consistency:Number((peers.reduce((n,x)=>n+x.consistency,0)/Math.max(1,peers.length)).toFixed(3)),suggestedRole:role,...(wrappers.size===1&&slot.open&&slot.close?{open:slot.open,close:slot.close}:{})};
    });
    const fileCoverage=files/documents.length;const confidence=Math.min(.99,.5+Math.min(files,5)*.06+Math.min(cappedEvidence,30)*.008+slots.reduce((n,s)=>n+s.consistency,0)/Math.max(1,slots.length)*.08);
    templates.push({...first,evidenceCount:group.templates.reduce((n,t)=>n+t.evidenceCount,0),confidence:Number(confidence.toFixed(3)),slots,fileCount:files,fileCoverage:Number(fileCoverage.toFixed(3)),samples:group.templates.flatMap(x=>x.samples).slice(0,8)});
  }
  templates.sort((a,b)=>b.fileCoverage-a.fileCoverage||b.confidence-a.confidence||a.token.localeCompare(b.token));
  const parameterizedTemplates=discoverParameterizedTemplates(documents.map(item=>item.document.text).join("\n")).templates;
  return {version:1,fileCount:documents.length,templates,parameterizedTemplates};
}

function canonical(value:unknown):string{
  if(Array.isArray(value))return `[${value.map(canonical).join(",")}]`;
  if(value&&typeof value==="object")return `{${Object.entries(value as Record<string,unknown>).sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>`${JSON.stringify(k)}:${canonical(v)}`).join(",")}}`;
  return JSON.stringify(value);
}

export function versionKnowledgePack(pack:KnowledgePack,revision:number,sourceSummary:string,createdAt=new Date().toISOString()):VersionedKnowledgePack{
  if(!Number.isInteger(revision)||revision<1)throw new Error("知识包修订号必须为正整数");
  const base={...pack,revision,createdAt,sourceSummary};const contentHash=checksum(canonical(base));return {...base,contentHash};
}

export function verifyVersionedKnowledgePack(pack:VersionedKnowledgePack):boolean{
  const {contentHash,...base}=pack;return checksum(canonical(base))===contentHash;
}

export function evaluateTemplateDrift(previous:VersionedKnowledgePack,current:ProjectTemplateDiscovery):TemplateDriftReport{
  const discovered=new Map(current.templates.map(x=>[x.token,x]));const items:TemplateDriftItem[]=[];
  for(const template of previous.commandTemplates??[]){const now=discovered.get(template.token);
    if(!now){items.push({token:template.token,status:"MISSING",reason:"当前项目未发现足够证据"});continue;}
    const expected=template.kind==="speaker-dialogue"?["SPEAKER","TEXT"]:["PROTECTED"];
    const actual=now.slots.map(x=>x.suggestedRole);const same=expected.every((role,index)=>actual[index]===role);
    if(!same)items.push({token:template.token,status:"DRIFTED",reason:`槽位角色变化: ${expected.join(",")} -> ${actual.join(",")}`});
    else if(now.fileCoverage<.5||now.confidence<.65)items.push({token:template.token,status:"WEAKENED",reason:`证据减弱: 文件覆盖率 ${now.fileCoverage}, 置信度 ${now.confidence}`});
    else items.push({token:template.token,status:"STABLE",reason:`结构稳定: ${now.fileCount}/${current.fileCount} 文件`});
  }
  return {version:1,packId:previous.id,packRevision:previous.revision,items,summary:{stable:items.filter(x=>x.status==="STABLE").length,weakened:items.filter(x=>x.status==="WEAKENED").length,drifted:items.filter(x=>x.status==="DRIFTED").length,missing:items.filter(x=>x.status==="MISSING").length}};
}

/** Promote discovered project templates into a versioned, data-only knowledge pack.
 * This keeps execution declarative: no regex or executable code is emitted.
 */
export function promoteProjectTemplates(
  discovery:ProjectTemplateDiscovery,packId:string,revision:number,
  _schemaVersion="1.0.0",createdAt=new Date().toISOString()
):VersionedKnowledgePack{
  const parameterized=new Map((discovery.parameterizedTemplates??[])
    .filter(template=>template.argumentMode!=="POSITIONAL")
    .map(template=>[template.token,template]));
  const commandTemplates:CommandTemplate[]=[...parameterized.values()];
  for(const template of discovery.templates){
    if(parameterized.has(template.token))continue;
    const speaker=template.slots.find(slot=>slot.suggestedRole==="SPEAKER");
    const text=template.slots.find(slot=>slot.suggestedRole==="TEXT"&&slot.open&&slot.close);
    if(speaker?.index===0&&text?.index===1)commandTemplates.push({kind:"speaker-dialogue" as const,token:template.token,separator:",",open:text.open!,close:text.close!});
    else commandTemplates.push({kind:"protect-rest" as const,token:template.token});
  }
  const pack:KnowledgePack={id:packId,family:"scenario",extensions:[],notes:"Project templates promoted by STWB.",commandTemplates};
  return versionKnowledgePack(pack,revision,`${discovery.fileCount} files`,createdAt);
}
