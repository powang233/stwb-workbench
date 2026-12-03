const decisionClass=action=>action==="CLASSIFY_UNKNOWN"?"TEXT":action==="PROTECT_UNKNOWN"?"NON_TEXT":null;
const occurrenceOf=item=>item?.unknown?.occurrences?.[0]||item?.sourceKey||{};
const spanKey=(documentId,start,end)=>`${documentId||"unknown"}:${Number.isFinite(start)?start:"?"}:${Number.isFinite(end)?end:"?"}`;
export function buildReviewedGoldCorpus(project){
 const rows=[];
 for(const item of project?.reviewQueue?.items||[]){const expected=decisionClass(item?.decision?.action);if(!expected)continue;const occurrence=occurrenceOf(item),raw=String(item?.unknown?.raw||item?.token||"");const start=Number.isFinite(occurrence.start)?occurrence.start:null,end=Number.isFinite(occurrence.end)?occurrence.end:null;rows.push({id:`review:${item.id}`,project:project?.projectHash||project?.id||"project",documentId:occurrence.documentId||"unknown",start,end,expected,text:expected==="TEXT"?raw:"",raw,command:item?.unknown?.commandIntent?.command||null,slot:item?.unknown?.commandIntent?.slot?.key||item?.unknown?.shape||null,decisionId:item.decision?.id||null,reason:item.decision?.reason||"",reviewedAt:item.decision?.createdAt||null,tags:["manual-review",item.kind||"UNKNOWN_ITEM",item.risk||"UNKNOWN"].map(String)});}
 return rows;
}
export function projectScreeningQuality(project){
 const items=project?.reviewQueue?.items||[],reviewed=items.filter(item=>item.decision),gold=buildReviewedGoldCorpus(project),groups=new Map();
 for(const item of items){const o=occurrenceOf(item),key=spanKey(o.documentId,o.start,o.end);groups.set(key,[...(groups.get(key)||[]),item]);}
 const duplicateGroups=[...groups.entries()].filter(([,list])=>list.length>1).map(([key,list])=>({key,count:list.length,itemIds:list.map(x=>x.id),raw:[...new Set(list.map(x=>x.unknown?.raw||x.token||""))]}));
 const counts={text:gold.filter(x=>x.expected==="TEXT").length,nonText:gold.filter(x=>x.expected==="NON_TEXT").length,keepUnknown:reviewed.filter(x=>x.decision?.action==="KEEP_UNKNOWN").length};
 const documents=new Set(gold.map(x=>x.documentId).filter(x=>x!=="unknown"));
 return {total:items.length,reviewed:reviewed.length,pending:items.length-reviewed.length,reviewCoverage:items.length?reviewed.length/items.length:0,goldSamples:gold.length,goldDocuments:documents.size,duplicateGroups,duplicateItems:duplicateGroups.reduce((n,x)=>n+x.count,0),counts,readyForBenchmark:gold.length>=100&&documents.size>=3&&duplicateGroups.length===0};
}
export function reviewedGoldJsonl(project){return buildReviewedGoldCorpus(project).map(JSON.stringify).join("\n")+(buildReviewedGoldCorpus(project).length?"\n":"");}

const predictedClass=item=>item?.status==="TRANSLATABLE"||item?.unknown?.role==="TEXT"?"TEXT":item?.status==="PROTECTED"||["RESOURCE","ENTITY","COMMAND","COMMENT"].includes(item?.unknown?.role)?"NON_TEXT":"UNKNOWN";
export function evaluateReviewedScreening(project){
 const rows=buildReviewedGoldCorpus(project),byId=new Map((project?.reviewQueue?.items||[]).map(item=>[item.id,item]));let tp=0,fp=0,fn=0,tn=0,unresolved=0;const errors=[],byStructure=new Map();
 for(const row of rows){const item=byId.get(row.id.replace(/^review:/,"")),predicted=predictedClass(item);if(predicted==="UNKNOWN")unresolved++;else if(row.expected==="TEXT"&&predicted==="TEXT")tp++;else if(row.expected==="TEXT")fn++;else if(predicted==="TEXT")fp++;else tn++;const key=`${row.command||"unknown"}:${row.slot||"unknown"}`,entry=byStructure.get(key)||{key,command:row.command||"unknown",slot:row.slot||"unknown",samples:0,tp:0,fp:0,fn:0,tn:0,unresolved:0,itemIds:[]};entry.samples++;entry.itemIds.push(item?.id);if(predicted==="UNKNOWN")entry.unresolved++;else if(row.expected==="TEXT"&&predicted==="TEXT")entry.tp++;else if(row.expected==="TEXT")entry.fn++;else if(predicted==="TEXT")entry.fp++;else entry.tn++;byStructure.set(key,entry);if(predicted!==row.expected)errors.push({...row,predicted,errorType:predicted==="UNKNOWN"?"UNRESOLVED":row.expected==="TEXT"?"MISSED_TEXT":"PARAMETER_FALSE_POSITIVE"});}
 const precision=tp+fp?tp/(tp+fp):null,recall=tp+fn?tp/(tp+fn):null,f1=precision!=null&&recall!=null&&precision+recall?2*precision*recall/(precision+recall):null;
 return {samples:rows.length,tp,fp,fn,tn,unresolved,precision,recall,f1,falsePositiveRate:fp+tn?fp/(fp+tn):null,falseNegativeRate:fn+tp?fn/(fn+tp):null,errors,byStructure:[...byStructure.values()].sort((a,b)=>(b.fp+b.fn+b.unresolved)-(a.fp+a.fn+a.unresolved)||b.samples-a.samples)};
}
export function screeningEvaluationCsv(evaluation){const esc=value=>`"${String(value??"").replaceAll('"','""')}"`;return ["errorType,documentId,start,end,command,slot,expected,predicted,raw",...(evaluation?.errors||[]).map(row=>[row.errorType,row.documentId,row.start,row.end,row.command,row.slot,row.expected,row.predicted,row.raw].map(esc).join(","))].join("\n")+"\n";}
