export interface ContextBoundarySample{raw:string;leftContext?:string;rightContext?:string;documentId?:string;}
export interface ContextBoundaryRule{kind:"LEFT_TOKEN"|"RIGHT_TOKEN"|"VALUE_SHAPE"|"DOCUMENT_SCOPE";value:string;support:number;counterSupport:number;confidence:number;}
export interface ContextBoundaryAnalysis{positiveCount:number;negativeCount:number;positiveDocuments:number;negativeDocuments:number;rules:ContextBoundaryRule[];bestRule?:ContextBoundaryRule;}

function token(text:string|undefined,side:"left"|"right"):string{
 const value=(text||"").trim();if(!value)return "<EMPTY>";
 const parts=value.split(/\s+/u);return (side==="left"?(parts[parts.length-1]??""):(parts[0]??"")).slice(0,40).toLowerCase();
}
function shape(raw:string):string{
 const value=raw.trim();
 if(/^[+-]?\d+(?:\.\d+)?$/u.test(value))return "NUMBER";
 if(/(?:[\\/]|\.[A-Za-z0-9]{2,5}$)/u.test(value))return "RESOURCE";
 if(/^[A-Za-z_][\w.-]*$/u.test(value))return "IDENT";
 if(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u.test(value))return "NATURAL_LANGUAGE";
 return "MIXED";
}
function counts(samples:ContextBoundarySample[],extract:(sample:ContextBoundarySample)=>string){const map=new Map<string,number>();for(const sample of samples){const key=extract(sample);map.set(key,(map.get(key)||0)+1);}return map;}
export function analyzeContextBoundary(positive:ContextBoundarySample[],negative:ContextBoundarySample[]):ContextBoundaryAnalysis{
 const dimensions:[ContextBoundaryRule["kind"],(s:ContextBoundarySample)=>string][]=[
  ["LEFT_TOKEN",s=>token(s.leftContext,"left")],["RIGHT_TOKEN",s=>token(s.rightContext,"right")],["VALUE_SHAPE",s=>shape(s.raw)],["DOCUMENT_SCOPE",s=>s.documentId||"<UNKNOWN>"]
 ];
 const rules:ContextBoundaryRule[]=[];
 for(const [kind,extract] of dimensions){const pos=counts(positive,extract),neg=counts(negative,extract);for(const [value,support] of pos){const counterSupport=neg.get(value)||0;const confidence=support/(support+counterSupport);if(support>=2&&confidence>=.8)rules.push({kind,value,support,counterSupport,confidence});}}
 rules.sort((a,b)=>b.confidence-a.confidence||b.support-a.support||a.kind.localeCompare(b.kind)||a.value.localeCompare(b.value));
 return {positiveCount:positive.length,negativeCount:negative.length,positiveDocuments:new Set(positive.map(x=>x.documentId).filter(Boolean)).size,negativeDocuments:new Set(negative.map(x=>x.documentId).filter(Boolean)).size,rules,...(rules[0]?{bestRule:rules[0]}:{})};
}

export function contextBoundaryMatches(sample:ContextBoundarySample,rule:ContextBoundaryRule):boolean{
 if(rule.kind==="LEFT_TOKEN")return token(sample.leftContext,"left")===rule.value;
 if(rule.kind==="RIGHT_TOKEN")return token(sample.rightContext,"right")===rule.value;
 if(rule.kind==="VALUE_SHAPE")return shape(sample.raw)===rule.value;
 return (sample.documentId||"<UNKNOWN>")===rule.value;
}

export interface ContextBoundaryPreview{included:number;excluded:number;includedIds:string[];excludedIds:string[];counterexampleHits:number;safe:boolean;documentCount:number;}
export function previewContextBoundary<T extends ContextBoundarySample&{itemId?:string}>(samples:T[],counterexamples:T[],rule:ContextBoundaryRule):ContextBoundaryPreview{
 const includedSamples=samples.filter(sample=>contextBoundaryMatches(sample,rule));
 const excludedSamples=samples.filter(sample=>!contextBoundaryMatches(sample,rule));
 const counterexampleHits=counterexamples.filter(sample=>contextBoundaryMatches(sample,rule)).length;
 return {included:includedSamples.length,excluded:excludedSamples.length,includedIds:includedSamples.map((sample,index)=>sample.itemId||`included:${index}`),excludedIds:excludedSamples.map((sample,index)=>sample.itemId||`excluded:${index}`),counterexampleHits,safe:includedSamples.length>0&&counterexampleHits===0,documentCount:new Set(includedSamples.map(sample=>sample.documentId).filter(Boolean)).size};
}
