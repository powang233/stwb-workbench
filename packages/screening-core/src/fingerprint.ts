import { detectHardSpans } from "./detectors/hard-rules.js";
import { lexLosslessly } from "./lexer.js";
import type { Span, StructureFingerprint, StructureNode } from "./types.js";

const structuralKinds=new Set(["escape","variable","markup","format-code","broken"]);

export function buildStructureFingerprint(text:string,knownSpans?:Span[]):StructureFingerprint{
  const detected=(knownSpans??detectHardSpans(text,lexLosslessly(text)))
    .filter(s=>structuralKinds.has(s.kind));
  const entries:Array<{start:number;end:number;kind:Span["kind"]}>=detected.map(s=>({start:s.start,end:s.end,kind:s.kind}));
  for(const m of text.matchAll(/\[[^\s\[\]<>]+\]/gu)){
    const start=m.index??0;
    entries.push({start,end:start+m[0].length,kind:"markup"});
  }
  const nodes:StructureNode[]=entries
    .sort((a,b)=>a.start-b.start||a.end-b.end)
    .map(s=>({kind:s.kind,raw:text.slice(s.start,s.end)}));
  return {nodes};
}

export function compareFingerprints(before:StructureFingerprint,after:StructureFingerprint):string[]{
  const errors:string[]=[];
  if(before.nodes.length!==after.nodes.length)errors.push(`结构节点数量变化: ${before.nodes.length} -> ${after.nodes.length}`);
  const n=Math.min(before.nodes.length,after.nodes.length);
  for(let i=0;i<n;i++){
    const a=before.nodes[i]!,b=after.nodes[i]!;
    if(a.kind!==b.kind||a.raw!==b.raw)errors.push(`结构节点[${i}]变化: ${a.kind}:${JSON.stringify(a.raw)} -> ${b.kind}:${JSON.stringify(b.raw)}`);
  }
  return errors;
}