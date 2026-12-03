import {readFile,writeFile,mkdir} from "node:fs/promises";
import {detectMetadata} from "../io/document.js";
import {screenDocument} from "../pipeline.js";
import {applyTranslations} from "../validator.js";
interface GoldRow{id:string;documentId:string;line:string;expected:string;}
const file=process.argv[2]||"benchmarks/gold-corpus/samples.jsonl",output=process.argv[3]||"verify-results/gold-roundtrip.json";
const rows=(await readFile(file,"utf8")).trim().split(/\r?\n/u).filter(Boolean).map((line:string)=>JSON.parse(line) as GoldRow),details=[];
for(const row of rows){const pkg=screenDocument({text:row.line,metadata:detectMetadata(row.line),sourceName:row.documentId},{namespaceSeed:`ROUNDTRIP:${row.id}`,minAutoConfidence:.68,protectUnknown:true,verifyInvariants:true,outputMode:"translation"});
 const identity=applyTranslations(pkg,pkg.translationUnits.map(unit=>({unitId:unit.id,text:unit.source})));
 const pseudo=applyTranslations(pkg,pkg.translationUnits.map(unit=>({unitId:unit.id,text:unit.source.replace(/[\p{L}\p{M}\p{N}]+/gu,"译文")})));
 const identityOk=identity.ok&&identity.restoredText===row.line,pseudoOk=pseudo.ok&&Boolean(pseudo.restoredText);
 const protectedPreserved=pseudoOk&&Object.values(pkg.placeholders).every(record=>pseudo.restoredText!.includes(record.raw));
 details.push({id:row.id,units:pkg.translationUnits.length,protectedItems:Object.keys(pkg.placeholders).length,identityOk,pseudoOk,protectedPreserved,identityErrors:identity.errors,pseudoErrors:pseudo.errors});}
const report={schema:"stwb.gold-roundtrip.v1",ok:details.every(item=>item.identityOk&&item.pseudoOk&&item.protectedPreserved),samples:details.length,identityFailures:details.filter(item=>!item.identityOk).length,pseudoFailures:details.filter(item=>!item.pseudoOk).length,protectedFailures:details.filter(item=>!item.protectedPreserved).length,details};
await mkdir("verify-results",{recursive:true});await writeFile(output,JSON.stringify(report,null,2)+"\n");console.log(JSON.stringify(report,null,2));if(!report.ok)process.exit(1);
