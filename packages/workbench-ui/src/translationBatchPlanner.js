function positive(value,fallback){const number=Number(value);return Number.isFinite(number)&&number>0?Math.floor(number):fallback;}
function groupKey(unit){return unit.contextGroup||unit.sceneId||unit.fileId||unit.documentId||"default";}
export function estimateUnitCharacters(unit){return String(unit.source||unit.text||"").length+String(unit.leftContext||"").length+String(unit.rightContext||"").length;}
export function planTranslationBatches(units,{maxItems=32,maxCharacters=8000,maxSingleCharacters=6000,preserveContextGroups=true}={}){
 const itemLimit=positive(maxItems,32),characterLimit=positive(maxCharacters,8000),singleLimit=positive(maxSingleCharacters,6000),batches=[];let current=null;
 const flush=()=>{if(current?.units.length)batches.push(current);current=null;};
 for(const unit of units){const characters=estimateUnitCharacters(unit),key=preserveContextGroups?groupKey(unit):"all";
  if(characters>singleLimit){flush();batches.push({id:`batch-${batches.length+1}`,groupKey:key,units:[unit],characters,oversized:true,splitDepth:0});continue;}
  if(!current||current.groupKey!==key||current.units.length>=itemLimit||current.characters+characters>characterLimit){flush();current={id:`batch-${batches.length+1}`,groupKey:key,units:[],characters:0,oversized:false,splitDepth:0};}
  current.units.push(unit);current.characters+=characters;
 }
 flush();return batches;
}
export function splitBatch(batch){if(batch.units.length<2)return [batch];const middle=Math.ceil(batch.units.length/2),depth=(batch.splitDepth||0)+1;return [batch.units.slice(0,middle),batch.units.slice(middle)].map((units,index)=>({...batch,id:`${batch.id}.${index+1}`,units,characters:units.reduce((sum,unit)=>sum+estimateUnitCharacters(unit),0),splitDepth:depth,oversized:false}));}
export async function executeAdaptiveBatches(batches,{translateBatch,onEvent,maxSplitDepth=8}={}){
 if(typeof translateBatch!=="function")throw new Error("缺少批次翻译执行器");const queue=[...batches],results=[];
 while(queue.length){const batch=queue.shift();onEvent?.({type:"batch-started",batchId:batch.id,itemCount:batch.units.length,characters:batch.characters,splitDepth:batch.splitDepth});
  try{const result=await translateBatch(batch);results.push({batch,...result});onEvent?.({type:"batch-completed",batchId:batch.id,itemCount:batch.units.length});}
  catch(error){const status=Number(error?.status||error?.response?.status);if(status===413&&batch.units.length>1&&(batch.splitDepth||0)<maxSplitDepth){const children=splitBatch(batch);queue.unshift(...children);onEvent?.({type:"batch-split",batchId:batch.id,childIds:children.map(x=>x.id),reason:"HTTP_413",splitDepth:children[0].splitDepth});continue;}onEvent?.({type:"batch-failed",batchId:batch.id,status,error:error?.message||String(error)});throw error;}
 }
 return results;
}
export function summarizeBatchPlan(batches){return {batches:batches.length,units:batches.reduce((sum,batch)=>sum+batch.units.length,0),characters:batches.reduce((sum,batch)=>sum+batch.characters,0),oversized:batches.filter(batch=>batch.oversized).length,maxItems:Math.max(0,...batches.map(batch=>batch.units.length)),maxCharacters:Math.max(0,...batches.map(batch=>batch.characters))};}
