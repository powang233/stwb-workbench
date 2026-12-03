import type { ProjectProfile, ProjectRule, RuleStatus } from "./types.js";

const kinds=new Set(["command-prefix","speaker-key","text-key","term-key"]);
const states=new Set<RuleStatus>(["DISCOVERED","REVIEWED","ENABLED","DISABLED","REJECTED"]);
const safeToken=(value:string)=>/^[A-Za-z_@#$\\][\w@#$\\.-]{0,63}$/u.test(value);

export function validateProjectProfile(value:unknown):{ok:true;profile:ProjectProfile}|{ok:false;errors:string[]}{
  const errors:string[]=[];
  if(!value||typeof value!=="object")return {ok:false,errors:["项目配置必须是对象"]};
  const v=value as Record<string,unknown>;
  if(v.version!==1)errors.push("仅支持项目配置版本1");
  if(!Array.isArray(v.rules))errors.push("rules必须是数组");
  const rules:ProjectRule[]=[];
  if(Array.isArray(v.rules))for(let i=0;i<v.rules.length;i++){
    const raw=v.rules[i];
    if(!raw||typeof raw!=="object"){errors.push(`rules[${i}]必须是对象`);continue;}
    const r=raw as Record<string,unknown>;
    if(typeof r.kind!=="string"||!kinds.has(r.kind)){errors.push(`rules[${i}].kind无效`);continue;}
    if(typeof r.token!=="string"||!safeToken(r.token)){errors.push(`rules[${i}].token不安全或过长`);continue;}
    const evidenceCount=typeof r.evidenceCount==="number"&&Number.isInteger(r.evidenceCount)&&r.evidenceCount>=0?r.evidenceCount:0;
    const confidence=typeof r.confidence==="number"&&Number.isFinite(r.confidence)?Math.max(0,Math.min(1,r.confidence)):0;
    const status=typeof r.status==="string"&&states.has(r.status as RuleStatus)?r.status as RuleStatus:"DISABLED";
    const samples=Array.isArray(r.samples)?r.samples.filter((x):x is string=>typeof x==="string").slice(0,5).map(x=>x.slice(0,160)):[];
    rules.push({kind:r.kind as ProjectRule["kind"],token:r.token,evidenceCount,confidence,status,samples});
  }
  return errors.length?{ok:false,errors}:{ok:true,profile:{version:1,rules}};
}

export function parseProjectProfile(json:string):ProjectProfile{
  let value:unknown;
  try{value=JSON.parse(json);}catch(error){throw new Error(`项目配置JSON无效: ${error instanceof Error?error.message:String(error)}`);}
  const result=validateProjectProfile(value);
  if(!result.ok)throw new Error(`项目配置验证失败: ${result.errors.join("; ")}`);
  return result.profile;
}

export function serializeProjectProfile(profile:ProjectProfile):string{
  const result=validateProjectProfile(profile);
  if(!result.ok)throw new Error(`项目配置验证失败: ${result.errors.join("; ")}`);
  const rules=[...result.profile.rules].sort((a,b)=>a.kind.localeCompare(b.kind)||a.token.localeCompare(b.token));
  return JSON.stringify({version:1,rules},null,2)+"\n";
}

export function enabledRules(profile?:ProjectProfile):ProjectRule[]{
  return profile?.rules.filter(r=>r.status==="ENABLED"||r.status==="REVIEWED")??[];
}
