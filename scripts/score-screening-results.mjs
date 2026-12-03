import fs from "node:fs";
const args=Object.fromEntries(process.argv.slice(2).map(arg=>{const i=arg.indexOf("=");return [arg.slice(2,i),arg.slice(i+1)]}));
if(!args.predictions){console.error("Usage: node scripts/score-screening-results.mjs --predictions=predictions.jsonl");process.exit(2)}
const load=file=>fs.readFileSync(file,"utf8").trim().split(/\r?\n/).filter(Boolean).map(JSON.parse);
const gold=load("benchmarks/gold-corpus/samples.jsonl"),predictions=load(args.predictions);
const goldIds=new Set(gold.map(item=>item.id)),predictionIds=new Set();
for(const item of predictions){if(predictionIds.has(item.id))throw new Error(`Duplicate prediction id: ${item.id}`);predictionIds.add(item.id);if(!goldIds.has(item.id))throw new Error(`Unknown prediction id: ${item.id}`);}
for(const id of goldIds)if(!predictionIds.has(id))throw new Error(`Missing prediction id: ${id}`);
const predictionMap=new Map(predictions.map(item=>[item.id,item]));
const clip=(range,start,end)=>({start:Math.max(start,range.start),end:Math.min(end,range.end)});
const merge=ranges=>{const sorted=ranges.filter(r=>r.end>r.start).sort((a,b)=>a.start-b.start||a.end-b.end),result=[];for(const range of sorted){const last=result.at(-1);if(last&&range.start<=last.end)last.end=Math.max(last.end,range.end);else result.push({...range});}return result;};
const length=ranges=>merge(ranges).reduce((sum,range)=>sum+range.end-range.start,0);
let tp=0,fp=0,fn=0,tn=0,ambiguousTotal=0,ambiguousReviewRows=0,totalExpectedChars=0,totalCoveredChars=0,exactRows=0,protectedIntegrityRows=0;const details=[];
for(const row of gold){const prediction=predictionMap.get(row.id),predictedText=prediction?.predicted==="TEXT";
 if(row.expected==="TEXT"){if(predictedText)tp++;else fn++;}
 else if(row.expected==="AMBIGUOUS"){ambiguousTotal++;if(!predictedText&&Boolean(prediction?.reviewRecommended))ambiguousReviewRows++;}
 else if(predictedText)fp++;else tn++;
 let coveredSpanRate=null,protectedIntegrity=null;
 if(row.expected==="TEXT"){const textRanges=merge((prediction?.matchedRanges||[]).map(r=>clip(r,row.start,row.end))),protectedRanges=merge((prediction?.protectedRanges||[]).map(r=>clip(r,row.start,row.end))),combined=merge([...textRanges,...protectedRanges]),expectedLength=Math.max(1,row.end-row.start),covered=length(combined),textCovered=length(textRanges),protectedCovered=length(protectedRanges),uncovered=expectedLength-covered;coveredSpanRate=covered/expectedLength;protectedIntegrity=uncovered===0&&textCovered>0&&textCovered+protectedCovered>=expectedLength;if(prediction?.exactSpan)exactRows++;if(protectedIntegrity)protectedIntegrityRows++;totalExpectedChars+=expectedLength;totalCoveredChars+=covered;}
 let correct;if(row.expected==="AMBIGUOUS")correct=prediction?.predicted!=="TEXT"&&Boolean(prediction?.reviewRecommended);else correct=(row.expected==="TEXT")===predictedText;
 details.push({id:row.id,expected:row.expected,predicted:prediction?.predicted||"MISSING",correct,exactSpan:Boolean(prediction?.exactSpan),coveredSpanRate,protectedIntegrity,reviewRecommended:Boolean(prediction?.reviewRecommended)});}
const precision=tp+fp?tp/(tp+fp):0,recall=tp+fn?tp/(tp+fn):0,f1=precision+recall?2*precision*recall/(precision+recall):0,textRows=gold.filter(row=>row.expected==="TEXT").length,ambiguousReviewRate=ambiguousTotal?ambiguousReviewRows/ambiguousTotal:1;
const report={schema:"stwb.screening-score.v3",tp,fp,fn,tn,ambiguousTotal,ambiguousReviewRows,ambiguousReviewRate,precision,recall,f1,exactSpanRate:textRows?exactRows/textRows:0,coveredSpanRate:totalExpectedChars?totalCoveredChars/totalExpectedChars:0,protectedIntegrityRate:textRows?protectedIntegrityRows/textRows:0,details};
fs.mkdirSync("verify-results",{recursive:true});fs.writeFileSync("verify-results/screening-score.json",JSON.stringify(report,null,2)+"\n");console.log(JSON.stringify(report,null,2));