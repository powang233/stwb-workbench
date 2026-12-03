import type { GlobalStats } from "./types.js";
export function normalizeTemplate(line:string):string{
  return line.trim().replace(/(?:[A-Za-z]:[\\/]|\.\.?[\\/])[^\s"']+/g,"{PATH}").replace(/\b(?:0x)?[0-9A-Fa-f]{2,}\b/g,"{NUMBER}").replace(/\s+/g," ");
}
const natural=(s:string)=>{const chars=[...s.trim()];if(!chars.length)return false;const letters=chars.filter(c=>/[\p{L}\p{M}]/u.test(c)).length;return letters/chars.length>.45&&!/^[#@$\\][\w.-]+(?:\s+\S+)*$/.test(s.trim());};
export function buildGlobalStats(text:string):GlobalStats{
  const lines=text.split(/\r\n|\r|\n/);const templateFrequency=new Map<string,number>();const rawFrequency=new Map<string,number>();const follow=new Map<string,{yes:number,total:number}>();
  for(let i=0;i<lines.length;i++){const raw=lines[i]!.trim();if(!raw)continue;const tpl=normalizeTemplate(raw);templateFrequency.set(tpl,(templateFrequency.get(tpl)??0)+1);rawFrequency.set(raw,(rawFrequency.get(raw)??0)+1);let j=i+1;while(j<lines.length&&!lines[j]!.trim())j++;const f=follow.get(raw)??{yes:0,total:0};f.total++;if(j<lines.length&&natural(lines[j]!))f.yes++;follow.set(raw,f);}
  return {templateFrequency,rawFrequency,nextNaturalLanguageRate:new Map([...follow].map(([k,v])=>[k,v.yes/v.total]))};
}
export { natural as looksNaturalLanguage };
