import type { Segment, Span } from "./types.js";


const dialoguePairs:Record<string,string>={"「":"」","『":"』","“":"”"};
function dialogueContinuationNewlines(text:string):Set<number>{
  const protectedBreaks=new Set<number>();
  const stack:Array<{open:string;close:string;start:number;lineCount:number;newlines:number[]}>=[];
  for(let i=0;i<text.length;i++){
    const ch=text[i]!;
    if(dialoguePairs[ch]){stack.push({open:ch,close:dialoguePairs[ch]!,start:i,lineCount:0,newlines:[]});continue;}
    const top=stack.at(-1);
    if(!top)continue;
    if(ch==="\n"||ch==="\r"){
      if(ch==="\r"&&text[i+1]==="\n")continue;
      top.lineCount++;top.newlines.push(i);
      if(top.lineCount>8||i-top.start>4000)stack.pop();
      continue;
    }
    if(ch===top.close){for(const at of top.newlines)protectedBreaks.add(at);stack.pop();}
  }
  return protectedBreaks;
}

/** Linear span assignment after O(B log B) boundary sorting. */
export function segmentDocument(text:string,hardSpans:Span[],verify=false,additionalBoundaries:number[]=[]):Segment[]{
  const boundaries=new Set<number>([0,text.length,...additionalBoundaries.filter(value=>value>=0&&value<=text.length)]);
  for(const s of hardSpans){
    // Natural-language quote marks are protected syntax but remain inside the
    // surrounding semantic unit. Structural spans still split as before.
    if((s.boundaryPolicy??"SPLIT")==="SPLIT"){boundaries.add(s.start);boundaries.add(s.end);}
  }
  const continuationBreaks=dialogueContinuationNewlines(text);
  for(const m of text.matchAll(/\r\n|\r|\n/g)){const end=m.index!+m[0].length;const logicalBreak=m[0]==="\r\n"?end-1:m.index!;if(continuationBreaks.has(logicalBreak))continue;boundaries.add(m.index!);boundaries.add(end);}
  const points=[...boundaries].sort((a,b)=>a-b);
  const spans=[...hardSpans].sort((a,b)=>a.start-b.start||a.end-b.end);
  const out:Segment[]=[];
  let spanIndex=0;
  for(let i=0;i<points.length-1;i++){
    const start=points[i]!,end=points[i+1]!;
    if(start===end)continue;
    while(spanIndex<spans.length&&spans[spanIndex]!.end<=start)spanIndex++;
    const current=spans[spanIndex];
    const hardSpan=current&&current.start<=start&&current.end>=end?current:undefined;
    out.push({id:`S${out.length+1}`,start,end,raw:text.slice(start,end),...(hardSpan?{hardSpan}:{})});
  }
  if(verify){
    if(out[0]?.start!==0||out.at(-1)?.end!==text.length)throw new Error("Segmenter coverage invariant failed");
    for(let i=1;i<out.length;i++)if(out[i-1]!.end!==out[i]!.start)throw new Error(`Segmenter gap at ${i}`);
  }
  return out;
}
