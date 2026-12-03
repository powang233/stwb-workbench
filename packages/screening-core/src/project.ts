import { screenDocument } from "./pipeline.js";
import { addTextToProjectDiscovery, createProjectDiscoveryAccumulator, profileFromAccumulator } from "./rules.js";
import type {
  ProjectAnalysis,
  ProjectDocumentInput,
  ProjectProfile,
  ProjectRule,
  RuleConflict,
  ScreeningOptions,
  ScreeningPackage
} from "./types.js";

const key=(rule:ProjectRule)=>`${rule.kind}\u0000${rule.token}`;
const semanticFamily=(kind:ProjectRule["kind"])=>kind==="speaker-key"||kind==="text-key"||kind==="term-key"?"attribute":"command";

export function mergeProjectProfiles(profiles:readonly ProjectProfile[]):{profile:ProjectProfile;conflicts:RuleConflict[]}{
  const grouped=new Map<string,ProjectRule[]>();
  const tokenKinds=new Map<string,Set<ProjectRule["kind"]>>();
  for(const profile of profiles)for(const rule of profile.rules){
    const list=grouped.get(key(rule))??[]; list.push(rule); grouped.set(key(rule),list);
    const kinds=tokenKinds.get(rule.token)??new Set<ProjectRule["kind"]>();kinds.add(rule.kind);tokenKinds.set(rule.token,kinds);
  }
  const conflicts:RuleConflict[]=[];
  for(const [token,kinds] of tokenKinds){
    const semantic=[...kinds].filter(k=>semanticFamily(k)==="attribute");
    if(semantic.length>1)conflicts.push({token,kinds:semantic,reason:"同一属性键具有互斥语义"});
  }
  const conflicted=new Set(conflicts.map(x=>x.token));
  const rules:ProjectRule[]=[];
  for(const list of grouped.values()){
    const first=list[0]!;
    const evidenceCount=list.reduce((n,r)=>n+r.evidenceCount,0);
    const weighted=list.reduce((n,r)=>n+r.confidence*Math.max(1,r.evidenceCount),0)/list.reduce((n,r)=>n+Math.max(1,r.evidenceCount),0);
    const samples=[...new Set(list.flatMap(r=>r.samples))].slice(0,5);
    const statuses=new Set(list.map(r=>r.status));
    const status=conflicted.has(first.token)?"DISABLED":statuses.has("ENABLED")?"ENABLED":statuses.has("REVIEWED")?"REVIEWED":"DISCOVERED";
    rules.push({...first,evidenceCount,confidence:Number(weighted.toFixed(4)),status,samples});
  }
  rules.sort((a,b)=>b.confidence-a.confidence||b.evidenceCount-a.evidenceCount||a.token.localeCompare(b.token));
  return {profile:{version:1,rules},conflicts};
}

function packageMetrics(pkg:ScreeningPackage){return {segments:pkg.stats.segments,translationUnits:pkg.stats.translationUnits,unknown:pkg.stats.labelCounts.UNKNOWN};}

export function analyzeProject(documents:readonly ProjectDocumentInput[],options:Partial<ScreeningOptions>={}):ProjectAnalysis{
  if(!documents.length)throw new Error("项目至少需要一个文档");
  const {projectProfile: _ignoredProfile, ...baselineOptions}=options;
  const discovery=createProjectDiscoveryAccumulator();const files=[];const packages:Record<string,ScreeningPackage>={};
  const activeProfile=options.projectProfile;
  for(const item of documents){
    addTextToProjectDiscovery(discovery,item.document.text);
    // 仅当指定 projectProfile 时才需要“无档案基线”与“应用档案后”的 before/after 对比。
    // 未指定 profile 时，baselineOptions 与 after 扫描参数一致，stats 与 discoveredProfile
    // 均不随 outputMode 变化，before 恒等于 after，无需为 before 额外执行一次 summary 扫描。
    const afterPkg=(activeProfile||options.retainProjectPackages)
      ?screenDocument(item.document,{...(activeProfile?options:baselineOptions),outputMode:options.retainProjectPackages?(options.outputMode??"translation"):"summary"})
      :screenDocument(item.document,{...baselineOptions,outputMode:"summary"});
    const after=packageMetrics(afterPkg);
    const beforePkg=activeProfile?screenDocument(item.document,{...baselineOptions,outputMode:"summary"}):afterPkg;
    const before=activeProfile?packageMetrics(beforePkg):after;
    files.push({id:item.id,before,after,delta:{translationUnits:after.translationUnits-before.translationUnits,unknown:after.unknown-before.unknown},discoveredRules:beforePkg.discoveredProfile.rules.length});
    if(options.retainProjectPackages)packages[item.id]=afterPkg;
  }
  const discovered=mergeProjectProfiles([profileFromAccumulator(discovery)]);
  const totals=files.reduce((acc,f)=>({files:acc.files+1,segments:acc.segments+f.after.segments,translationUnits:acc.translationUnits+f.after.translationUnits,unknown:acc.unknown+f.after.unknown}),{files:0,segments:0,translationUnits:0,unknown:0});
  return {version:1,files,totals,mergedProfile:discovered.profile,conflicts:discovered.conflicts,packages};
}