const PLACEHOLDER=/\[[^\]]+\]|\{\/?[^{}]+\}|%\([^)]+\)s|\$\{[^{}]+\}|\{\{[^{}]+\}\}/u;
function risk(unit){let score=0;if(PLACEHOLDER.test(unit.source))score+=40;if(unit.source.length>120)score+=25;if(unit.label&&unit.label!=="TEXT")score+=20;if(unit.role)score+=10;return score;}
export function selectTrialUnits(project,limit=10){
  const all=[];for(const file of project?.documents||[]){const pkg=project.analysis?.packages?.[file.id];for(const unit of pkg?.translationUnits||[])all.push({fileId:file.id,fileName:file.name||file.id,unit,risk:risk(unit)});}
  const selected=[];const take=predicate=>{const item=all.find(x=>!selected.includes(x)&&predicate(x));if(item)selected.push(item)};
  for(let i=0;i<2;i++)take(x=>PLACEHOLDER.test(x.unit.source));
  take(x=>x.unit.source.length>120);
  for(let i=0;i<2;i++)take(x=>x.unit.source.length<=20);
  take(x=>x.risk>=20);
  const bySource=new Map();for(const item of all){const prior=bySource.get(item.unit.source);if(prior&&prior.fileId!==item.fileId){if(!selected.includes(prior))selected.push(prior);if(selected.length<limit&&!selected.includes(item))selected.push(item);break;}bySource.set(item.unit.source,item);}
  for(const item of [...all].sort((a,b)=>b.risk-a.risk||b.unit.source.length-a.unit.source.length))if(selected.length<limit&&!selected.includes(item))selected.push(item);
  return selected.slice(0,limit);
}
function stable(value){if(value===null||typeof value!=="object")return JSON.stringify(value);if(Array.isArray(value))return `[${value.map(stable).join(",")}]`;return `{${Object.keys(value).sort().map(key=>`${JSON.stringify(key)}:${stable(value[key])}`).join(",")}}`;}
function hash(value){const text=stable(value);let h=2166136261;for(let i=0;i<text.length;i++){h^=text.charCodeAt(i);h=Math.imul(h,16777619);}return `trial-${(h>>>0).toString(16).padStart(8,"0")}`;}
export function trialConfigurationFingerprint(project,settings={}){return hash({projectHash:project?.projectHash??null,provider:settings.provider??null,endpoint:settings.endpoint??null,modelEndpoint:settings.modelEndpoint??null,model:settings.model??null,sourceLanguage:settings.sourceLanguage??null,targetLanguage:settings.targetLanguage??null,glossaryRevision:project?.entityGlossary?.revision??project?.glossaryRevision??0,promptRevision:settings.promptRevision??1});}
export function createTrialGate(project,limit=10,settings={}){const samples=selectTrialUnits(project,limit);return {version:2,status:"PENDING",forced:false,configurationFingerprint:trialConfigurationFingerprint(project,settings),createdAt:new Date().toISOString(),samples:samples.map(x=>({fileId:x.fileId,fileName:x.fileName,unitId:x.unit.id,source:x.unit.source,risk:x.risk,machineStatus:"PENDING",reviewStatus:"PENDING",translation:"",validation:null,provider:null,reviewNote:""})),approvedAt:null};}
export function trialGateReady(gate,project,settings={}){return Boolean(gate&&gate.configurationFingerprint===trialConfigurationFingerprint(project,settings)&&gate.status==="APPROVED"&&(gate.forced===true||(gate.samples.length>0&&gate.samples.every(x=>x.machineStatus==="VALIDATED"&&x.reviewStatus==="APPROVED"))));}
export function trialGateStale(gate,project,settings={}){return Boolean(gate&&gate.configurationFingerprint!==trialConfigurationFingerprint(project,settings));}
