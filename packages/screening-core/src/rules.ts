import type { ProjectProfile, ProjectRule, Span } from "./types.js";
let seq=0;
const make=(kind:Span["kind"],start:number,end:number,reason:string):Span=>({id:`R${++seq}`,kind,start,end,confidence:1,source:"hard-rule",reason});
const safeToken=(value:string)=>/^[A-Za-z_@#$\\][\w@#$\\.-]{0,63}$/u.test(value);

export interface ProjectDiscoveryAccumulator { evidence:Map<string,{count:number;samples:string[];parameterized:number}>; }
export const createProjectDiscoveryAccumulator=():ProjectDiscoveryAccumulator=>({evidence:new Map()});
export function addTextToProjectDiscovery(acc:ProjectDiscoveryAccumulator,text:string):void{
  for(const raw of text.split(/\r\n|\r|\n/)){
    const m=/^\s*((?:\*#|[@#$\\])?[A-Za-z_][\w.-]*)\b(.*)$/u.exec(raw); if(!m)continue;
    const token=m[1]!;const hasSymbol=/^(?:\*#|[@#$\\])/u.test(token);const bareAllowed=!hasSymbol&&/^[a-z_][\w.-]*$/u.test(token)&&m[2]!.trim().length>0;if(!hasSymbol&&!bareAllowed)continue;
    const e=acc.evidence.get(token)??{count:0,samples:[],parameterized:0};
    e.count++;if(m[2]!.trim())e.parameterized++;if(e.samples.length<5)e.samples.push(raw.slice(0,160));acc.evidence.set(token,e);
  }
}
export function profileFromAccumulator(acc:ProjectDiscoveryAccumulator):ProjectProfile{
  const rules:ProjectRule[]=[];
  for(const [token,e] of acc.evidence){if(e.count<2)continue;const consistency=e.parameterized/e.count;const confidence=Math.min(.99,.58+Math.min(e.count,10)*.025+consistency*.15);rules.push({kind:"command-prefix",token,evidenceCount:e.count,confidence,status:"DISCOVERED",samples:e.samples});}
  return {version:1,rules:rules.sort((a,b)=>b.confidence-a.confidence||b.evidenceCount-a.evidenceCount||a.token.localeCompare(b.token))};
}
export function discoverProjectProfile(text:string):ProjectProfile{const acc=createProjectDiscoveryAccumulator();addTextToProjectDiscovery(acc,text);return profileFromAccumulator(acc);}

export function applyProjectRules(text:string,rules:readonly ProjectRule[]):Span[]{
  const out:Span[]=[];
  for(const rule of rules){
    if(!safeToken(rule.token)||!(rule.status==="ENABLED"||rule.status==="REVIEWED"))continue;
    if(rule.kind==="command-prefix")for(const m of text.matchAll(/^\s*(\S+)([^\r\n]*)/gmu)){if(m[1]===rule.token){const start=m.index!+m[0].indexOf(m[1]);out.push(make("operator",start,start+m[1].length,`项目命令规则: ${rule.token}`));if(m[2]!.length)out.push(make("parameter",start+m[1].length,start+m[1].length+m[2]!.length,"项目命令参数"));}}
    else{const escaped=rule.token.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");const re=new RegExp(`\\b(${escaped})(\\s*)(=)(?=\\s*["'])`,"gu");for(const m of text.matchAll(re)){const start=m.index!;out.push(make("attribute-key",start,start+m[1]!.length,`项目属性规则: ${rule.kind}`));const eq=start+m[1]!.length+m[2]!.length;out.push(make("operator",eq,eq+1,"项目属性赋值符"));}}
  }
  return out;
}
export function semanticHintFromProjectRules(left:string,rules:readonly ProjectRule[]):"SPEAKER"|"DIALOGUE"|"TERM"|undefined{
  for(const r of rules){if(r.kind==="command-prefix"||!(r.status==="ENABLED"||r.status==="REVIEWED"))continue;const escaped=r.token.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");if(new RegExp(`${escaped}\\s*=\\s*["']$`,`iu`).test(left))return r.kind==="speaker-key"?"SPEAKER":r.kind==="text-key"?"DIALOGUE":"TERM";}
  return undefined;
}
