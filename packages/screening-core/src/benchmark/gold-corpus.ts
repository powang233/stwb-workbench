import { readFile, writeFile, mkdir } from "node:fs/promises";
import { detectMetadata } from "../io/document.js";
import { screenDocument } from "../pipeline.js";

interface GoldRow {id:string;project:string;documentId:string;line:string;expected:string;text:string;start:number;end:number;tags:string[];}
interface Prediction {id:string;predicted:string;matchedText:string;matchedRanges:Array<{start:number;end:number;label:string;source:string}>;protectedRanges:Array<{start:number;end:number;kind:string;source:string}>;}

const file=process.argv[2]||"benchmarks/gold-corpus/samples.jsonl";
const output=process.argv[3]||"verify-results/gold-predictions.jsonl";
const raw=await readFile(file,"utf8");
const rows=raw.trim().split(/\r?\n/u).filter(Boolean).map((line:string)=>JSON.parse(line) as GoldRow);
const predictions:Prediction[]=[];
for(const row of rows){
 const pkg=screenDocument({text:row.line,metadata:detectMetadata(row.line),sourceName:row.documentId},{namespaceSeed:`GOLD:${row.id}`,minAutoConfidence:.68,protectUnknown:true,verifyInvariants:true,outputMode:"translation"});
 const ranges=pkg.translationUnits.map(unit=>({start:unit.start,end:unit.end,label:unit.label,source:unit.source}));
 const expectedText=row.expected==="TEXT";
 const exact=expectedText?ranges.find(range=>range.start===row.start&&range.end===row.end):undefined;
 const overlaps=expectedText?ranges.some(range=>Math.max(range.start,row.start)<Math.min(range.end,row.end)):ranges.length>0;
 const predicted=expectedText?(overlaps?"TEXT":"NON_TEXT"):(ranges.length?"TEXT":"NON_TEXT");
 const protectedRanges=pkg.segments.filter(segment=>segment.hardSpan&&["escape","variable","delimiter"].includes(segment.hardSpan.kind)).map(segment=>({start:segment.start,end:segment.end,kind:segment.hardSpan!.kind,source:segment.raw}));
 const reviewRecommended=pkg.segments.some(segment=>segment.classification?.label==="UNKNOWN"||segment.classification?.reviewRecommended===true);
 predictions.push({id:row.id,predicted,matchedText:exact?.source||"",matchedRanges:ranges,protectedRanges,exactSpan:Boolean(exact),reviewRecommended} as Prediction&{exactSpan:boolean;reviewRecommended:boolean});
}
await mkdir("verify-results",{recursive:true});
await writeFile(output,predictions.map(item=>JSON.stringify(item)).join("\n")+"\n","utf8");
console.log(JSON.stringify({schema:"stwb.gold-predictions.v1",samples:predictions.length,output,textPredictions:predictions.filter(item=>item.predicted.startsWith("TEXT")).length},null,2));