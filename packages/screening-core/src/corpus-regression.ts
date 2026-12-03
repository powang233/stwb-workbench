import type { ScreeningPackage } from "./types.js";
import { applyTranslations } from "./validator.js";

export interface CorpusCase {id:string;source:string;mustTranslate:string[];mustProtect:string[];requiredTokens?:string[];}
export interface CorpusCaseResult {id:string;truePositive:number;falseNegative:number;falsePositive:number;protectedMiss:number;roundTripOk:boolean;tokenFailures:string[];validationErrors:string[];}
export interface CorpusMetrics {cases:number;expectedText:number;truePositive:number;falseNegative:number;falsePositive:number;protectedMiss:number;recall:number;precision:number;roundTripFailures:number;tokenFailures:number;results:CorpusCaseResult[];}

function appearsInUnits(pkg:ScreeningPackage,value:string):boolean{return pkg.translationUnits.some(unit=>unit.source.includes(value));}
function nonTextStrings(test:CorpusCase):string[]{return test.mustProtect;}
export function evaluateCorpusCase(test:CorpusCase,pkg:ScreeningPackage):CorpusCaseResult{
  const translated=test.mustTranslate.filter(value=>appearsInUnits(pkg,value));
  const falseNegatives=test.mustTranslate.filter(value=>!appearsInUnits(pkg,value));
  const falsePositives=nonTextStrings(test).filter(value=>appearsInUnits(pkg,value));
  const protectedMiss=falsePositives.length;
  const identity=applyTranslations(pkg,pkg.translationUnits.map(unit=>({unitId:unit.id,text:unit.source})));
  const roundTripOk=identity.ok&&identity.restoredText===test.source;
  const tokenFailures=(test.requiredTokens??[]).filter(token=>!pkg.translationUnits.some(unit=>unit.source.includes(token))||!identity.restoredText?.includes(token));
  return {id:test.id,truePositive:translated.length,falseNegative:falseNegatives.length,falsePositive:falsePositives.length,protectedMiss,roundTripOk,tokenFailures,validationErrors:identity.errors};
}
export function summarizeCorpus(results:CorpusCaseResult[]):CorpusMetrics{
  const truePositive=results.reduce((n,x)=>n+x.truePositive,0),falseNegative=results.reduce((n,x)=>n+x.falseNegative,0),falsePositive=results.reduce((n,x)=>n+x.falsePositive,0),protectedMiss=results.reduce((n,x)=>n+x.protectedMiss,0);
  return {cases:results.length,expectedText:truePositive+falseNegative,truePositive,falseNegative,falsePositive,protectedMiss,recall:truePositive+falseNegative?truePositive/(truePositive+falseNegative):1,precision:truePositive+falsePositive?truePositive/(truePositive+falsePositive):1,roundTripFailures:results.filter(x=>!x.roundTripOk).length,tokenFailures:results.reduce((n,x)=>n+x.tokenFailures.length,0),results};
}
export function assertCorpusThresholds(metrics:CorpusMetrics,thresholds={recall:.95,precision:.99,roundTripFailures:0,tokenFailures:0}):void{
  const failures:string[]=[];
  if(metrics.recall<thresholds.recall)failures.push(`recall ${metrics.recall.toFixed(4)} < ${thresholds.recall}`);
  if(metrics.precision<thresholds.precision)failures.push(`precision ${metrics.precision.toFixed(4)} < ${thresholds.precision}`);
  if(metrics.roundTripFailures>thresholds.roundTripFailures)failures.push(`roundTripFailures ${metrics.roundTripFailures} > ${thresholds.roundTripFailures}`);
  if(metrics.tokenFailures>thresholds.tokenFailures)failures.push(`tokenFailures ${metrics.tokenFailures} > ${thresholds.tokenFailures}`);
  if(failures.length)throw new Error(`Corpus regression failed: ${failures.join(", ")}`);
}
