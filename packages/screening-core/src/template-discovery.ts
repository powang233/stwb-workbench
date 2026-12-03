import type { DiscoveredTemplate, DiscoveredTemplateSlot, TemplateDiscoveryReport } from "./types.js";
import { resourceLikeRegex } from "./resource-patterns.js";

const command=/^\s*((?:\*#|[@#$\\])?[A-Za-z_][\w.-]*)\s*(.*)$/u;
const language=/[\p{L}\p{M}]/u;
const asciiIdentifier=/^[A-Za-z_][\w.-]*$/u;
const number=/^[+-]?(?:\d+(?:\.\d+)?|0x[0-9A-Fa-f]+)$/u;
const pathLike=resourceLikeRegex();

function classify(value:string):DiscoveredTemplateSlot["shape"]{
  const v=value.trim();
  if(!v)return "EMPTY";
  if(number.test(v))return "NUMBER";
  if(pathLike.test(v))return "PATH";
  if(asciiIdentifier.test(v))return "IDENTIFIER";
  if(language.test(v))return [...v].length<=16?"SHORT_LANGUAGE":"LANGUAGE_TEXT";
  return "MIXED";
}
function splitArgs(raw:string):string[]{
  const out:string[]=[];let current="";let quote="";let depth=0;
  for(const ch of raw){
    if(quote){current+=ch;if(ch===quote)quote="";continue;}
    if(ch==='"'||ch==="'"||ch==='「'||ch==='『'||ch==='“'){quote=ch==='「'?'」':ch==='『'?'』':ch==='“'?'”':ch;current+=ch;continue;}
    if(ch==='('||ch==='['||ch==='{')depth++;else if(ch===')'||ch===']'||ch==='}')depth=Math.max(0,depth-1);
    if(ch===','&&depth===0){out.push(current.trim());current="";}else current+=ch;
  }
  if(current.trim()||raw.endsWith(','))out.push(current.trim());return out;
}
function unwrap(value:string):{inner:string;open?:string;close?:string}{
  const pairs:[string,string][]=[["「","」"],["『","』"],["“","”"],["\"","\""],["'","'"]];
  for(const [open,close] of pairs)if(value.startsWith(open)&&value.endsWith(close)&&value.length>=open.length+close.length)return {inner:value.slice(open.length,-close.length),open,close};
  return {inner:value};
}

export function discoverCommandTemplates(text:string):TemplateDiscoveryReport{
  const groups=new Map<string,{lines:string[];args:string[][]}>();
  for(const raw of text.split(/\r\n|\r|\n/)){
    const m=command.exec(raw);if(!m||!m[2]!.trim())continue;
    const token=m[1]!;if(!/^(?:\*#|[@#$\\])/u.test(token)&&!/^[a-z_]/u.test(token))continue;
    const args=splitArgs(m[2]!.trim());const key=`${token}\u0000${args.length}`;const g=groups.get(key)??{lines:[],args:[]};
    if(g.lines.length<5)g.lines.push(raw.slice(0,180));g.args.push(args);groups.set(key,g);
  }
  const templates:DiscoveredTemplate[]=[];
  for(const [key,g] of groups){if(g.args.length<2)continue;const [token]=key.split("\u0000");const slots:DiscoveredTemplateSlot[]=[];
    for(let i=0;i<g.args[0]!.length;i++){
      const values=g.args.map(a=>a[i]??"");const unwrapped=values.map(unwrap);const wrappers=new Set(unwrapped.map(x=>`${x.open??""}\u0000${x.close??""}`));const shapes=unwrapped.map(x=>classify(x.inner));const shapeCounts=new Map<string,number>();for(const shape of shapes)shapeCounts.set(shape,(shapeCounts.get(shape)??0)+1);const shape=[...shapeCounts].sort((a,b)=>b[1]-a[1])[0]![0] as DiscoveredTemplateSlot["shape"];
      const distinct=new Set(unwrapped.map(x=>x.inner)).size;const open=unwrapped[0]!.open;const close=unwrapped[0]!.close;const consistency=shapes.filter(x=>x===shape).length/shapes.length;
      const suggestedRole=open&&close&&shape.includes("LANGUAGE")?"TEXT":shape==="SHORT_LANGUAGE"&&distinct<=Math.max(8,Math.ceil(values.length*.5))?"SPEAKER":"PROTECTED";
      slots.push({index:i,shape,distinctValues:distinct,consistency:Number(consistency.toFixed(3)),suggestedRole,...(wrappers.size===1&&open&&close?{open,close}:{})});
    }
    const confidence=Math.min(.99,.55+Math.min(g.args.length,10)*.03+slots.reduce((n,s)=>n+s.consistency,0)/Math.max(1,slots.length)*.12);
    templates.push({token:token!,evidenceCount:g.args.length,confidence:Number(confidence.toFixed(3)),status:"DISCOVERED",slots,samples:g.lines});
  }
  templates.sort((a,b)=>b.confidence-a.confidence||b.evidenceCount-a.evidenceCount||a.token.localeCompare(b.token));
  return {version:1,templates};
}
