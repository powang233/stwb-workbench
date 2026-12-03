import type { ScreeningPackage } from "./types.js";

export interface ScreeningSnapshot {
  translationUnitCount:number;
  protectedPlaceholderCount:number;
  unknownSegmentCount:number;
  sourceKeys:string[];
  labels:Record<string,number>;
}
export interface ScreeningDiff {
  translationUnitDelta:number;
  protectedPlaceholderDelta:number;
  unknownSegmentDelta:number;
  addedSourceKeys:string[];
  removedSourceKeys:string[];
  changedLabels:Record<string,number>;
  hasSourceKeyDrift:boolean;
}
export function createScreeningSnapshot(pkg:ScreeningPackage):ScreeningSnapshot{
  const labels:Record<string,number>={};
  for(const segment of pkg.segments){const label=segment.classification?.label||"UNCLASSIFIED";labels[label]=(labels[label]||0)+1;}
  return {translationUnitCount:pkg.translationUnits.length,protectedPlaceholderCount:Object.keys(pkg.placeholders).length,unknownSegmentCount:pkg.segments.filter(x=>x.classification?.label==="UNKNOWN").length,sourceKeys:pkg.translationUnits.map(x=>x.id).sort(),labels};
}
export function diffScreeningSnapshots(before:ScreeningSnapshot,after:ScreeningSnapshot):ScreeningDiff{
  const oldKeys=new Set(before.sourceKeys),newKeys=new Set(after.sourceKeys);
  const allLabels=new Set([...Object.keys(before.labels),...Object.keys(after.labels)]);
  const changedLabels:Record<string,number>={};
  for(const label of allLabels){const delta=(after.labels[label]||0)-(before.labels[label]||0);if(delta)changedLabels[label]=delta;}
  const addedSourceKeys=after.sourceKeys.filter(x=>!oldKeys.has(x));
  const removedSourceKeys=before.sourceKeys.filter(x=>!newKeys.has(x));
  return {translationUnitDelta:after.translationUnitCount-before.translationUnitCount,protectedPlaceholderDelta:after.protectedPlaceholderCount-before.protectedPlaceholderCount,unknownSegmentDelta:after.unknownSegmentCount-before.unknownSegmentCount,addedSourceKeys,removedSourceKeys,changedLabels,hasSourceKeyDrift:addedSourceKeys.length>0||removedSourceKeys.length>0};
}
export function assertNoSourceKeyDrift(diff:ScreeningDiff):void{
  if(diff.hasSourceKeyDrift)throw new Error(`sourceKey drift: +${diff.addedSourceKeys.length} -${diff.removedSourceKeys.length}`);
}
