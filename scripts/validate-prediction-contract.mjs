import fs from 'node:fs';
const args=Object.fromEntries(process.argv.slice(2).map(arg=>{const i=arg.indexOf('=');return i>2?[arg.slice(2,i),arg.slice(i+1)]:[arg.slice(2),'true']}));
if(!args.predictions){console.error('Usage: node scripts/validate-prediction-contract.mjs --predictions=file.jsonl');process.exit(2)}
const load=file=>fs.readFileSync(file,'utf8').trim().split(/\r?\n/u).filter(Boolean).map((line,index)=>{try{return JSON.parse(line)}catch(error){throw new Error(`${file}:${index+1}: ${error.message}`)}});
const gold=load('benchmarks/gold-corpus/samples.jsonl'),predictions=load(args.predictions),goldIds=new Set(gold.map(x=>x.id)),seen=new Set(),errors=[];
const allowed=new Set(['TEXT','NON_TEXT']);
for(const [index,row] of predictions.entries()){
 const where=`prediction ${index+1}`;
 if(!row||typeof row!=='object')errors.push(`${where}: must be object`);
 if(typeof row?.id!=='string'||!row.id)errors.push(`${where}: missing id`);else{if(seen.has(row.id))errors.push(`${where}: duplicate id ${row.id}`);seen.add(row.id);if(!goldIds.has(row.id))errors.push(`${where}: unknown id ${row.id}`)}
 if(!allowed.has(row?.predicted))errors.push(`${where}: predicted must be TEXT or NON_TEXT`);
 for(const key of ['matchedRanges','protectedRanges']){
  if(!Array.isArray(row?.[key])){errors.push(`${where}: ${key} must be array`);continue}
  const rangeKeys=new Set();for(const [ri,range] of row[key].entries()){
   if(!Number.isInteger(range?.start)||!Number.isInteger(range?.end)||range.start<0||range.end<=range.start)errors.push(`${where}: invalid ${key}[${ri}]`);
   const sig=`${range?.start}:${range?.end}:${range?.kind||range?.label||''}`;if(rangeKeys.has(sig))errors.push(`${where}: duplicate ${key} ${sig}`);rangeKeys.add(sig);
  }
 }
}
for(const id of goldIds)if(!seen.has(id))errors.push(`missing prediction ${id}`);
const report={schema:'stwb.gold-prediction-contract.v1',ok:errors.length===0,goldSamples:gold.length,predictions:predictions.length,uniquePredictions:seen.size,errors};
fs.mkdirSync('verify-results',{recursive:true});fs.writeFileSync('verify-results/prediction-contract.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));if(errors.length)process.exit(1);
