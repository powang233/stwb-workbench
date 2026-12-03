export function buildReviewContext(project,item,{radius=2}={}){
 const occurrence=item?.unknown?.occurrences?.[0]||item?.sourceKey||{};
 const documentId=occurrence.documentId||item?.sourceKey?.documentId;
 const documentItem=(project?.documents||[]).find(doc=>doc.id===documentId||doc.path===documentId);
 const text=String(documentItem?.document?.text||documentItem?.text||"");
 const matchText=String(item?.unknown?.raw||item?.token||"");
 if(!text)return {documentId,line:null,lines:[],raw:matchText};
 const start=Number.isFinite(occurrence.start)?occurrence.start:Number.isFinite(item?.sourceKey?.start)?item.sourceKey.start:Math.max(0,text.indexOf(matchText));
 const end=Number.isFinite(occurrence.end)?occurrence.end:Number.isFinite(item?.sourceKey?.end)?item.sourceKey.end:start+matchText.length;
 const rows=[];let offset=0;let number=1;for(const chunk of text.split("\n")){const content=chunk.endsWith("\r")?chunk.slice(0,-1):chunk;const lineStart=offset,lineEnd=offset+content.length;rows.push({number:number++,content,start:lineStart,end:lineEnd,active:start<=lineEnd&&end>=lineStart});offset=lineStart+chunk.length+1;}
 const activeIndex=Math.max(0,rows.findIndex(row=>row.active));
 return {documentId:documentId||documentItem?.id||"",path:documentItem?.path||documentItem?.name||documentId||"",line:rows[activeIndex]?.number||null,start,end,raw:text.slice(start,end),lines:rows.slice(Math.max(0,activeIndex-radius),Math.min(rows.length,activeIndex+radius+1))};
}
export function learningImpactSummary(item){return {sameStructure:item?.projectImpact?.executableMatches||item?.unknown?.count||1,documents:new Set((item?.unknown?.occurrences||[]).map(x=>x.documentId).filter(Boolean)).size,samples:(item?.unknown?.samples||[]).slice(0,5),shape:item?.unknown?.shape||item?.sourceKey?.normalizedShape||""};}