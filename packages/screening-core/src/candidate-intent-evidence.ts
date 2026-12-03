import type { Classification, Segment } from "./types.js";
import { inferParsedCommandIntent, type CommandIntentInference } from "./command-intent-inference.js";
import { type ParsedCommandArgument } from "./generic-command.js";
import {buildCommandLineIndex,type CommandLineIndex} from "./command-line-index.js";
import { resourceLikeRegex } from "./resource-patterns.js";

export interface CandidateIntentEvidence {
  command:string;
  argument?:ParsedCommandArgument;
  inference:CommandIntentInference;
  textDelta:number;
  protectedDelta:number;
  reasons:string[];
}
const RESOURCE=resourceLikeRegex();
const NATURAL=/(?:[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]|[A-Za-z]+(?:\s+[A-Za-z]+)+)/u;

export function candidateIntentEvidence(text:string,segment:Segment,commandIndex?:CommandLineIndex):CandidateIntentEvidence|undefined{
  if(segment.hardSpan||!segment.raw.trim())return undefined;
  const lineStart=text.lastIndexOf("\n",Math.max(0,segment.start-1))+1;
  // Pipeline callers pass the shared index to preserve the one-parse-per-line budget.
  // Direct API callers retain backward compatibility through a local index.
  const index=commandIndex??buildCommandLineIndex(text);
  const parsed=index.byStart.get(lineStart)?.parsed;
  if(!parsed)return undefined;
  const argument=parsed.arguments.find(arg=>segment.start>=arg.start&&segment.end<=arg.end)||parsed.arguments.find(arg=>arg.start>=segment.start&&arg.end<=segment.end);
  if(!argument)return undefined;
  const inference=inferParsedCommandIntent(parsed);
  const value=argument.value??argument.raw;
  let textDelta=0,protectedDelta=0;
  const reasons:string[]=[];
  const parameter=(argument.name??"").toLowerCase();
  if(["text","message","caption","title","tooltip","hint","description","alt","labeltext"].includes(parameter)){textDelta+=38;reasons.push(`参数名 ${parameter} 指向显示文本`);}
  if(["file","path","image","icon","voice","sound","music","resource"].includes(parameter)){protectedDelta+=45;reasons.push(`参数名 ${parameter} 指向资源`);}
  if(RESOURCE.test(value)){protectedDelta+=42;reasons.push("参数内容具有资源路径或扩展名特征");}
  if(NATURAL.test(value)){textDelta+=24;reasons.push("参数内容具有自然语言特征");}
  if(!inference.ambiguous&&inference.margin>=.2){
    if(inference.primary==="TEXT_OUTPUT"||inference.primary==="CHOICE_OUTPUT"){textDelta+=18;reasons.push(`指令 ${parsed.token} 的文本作用证据集中`);}
    else if(inference.primary==="RESOURCE_REFERENCE"||inference.primary==="FLOW_CONTROL"||inference.primary==="DATA_ASSIGNMENT"){protectedDelta+=18;reasons.push(`指令 ${parsed.token} 的非文本作用证据集中`);}
  }
  return {command:parsed.token,argument,inference,textDelta,protectedDelta,reasons};
}

export function applyCandidateIntentEvidence(classification:Classification,evidence:CandidateIntentEvidence|undefined):Classification{
  if(!evidence||(!evidence.textDelta&&!evidence.protectedDelta))return classification;
  const scores={...classification.scores,TEXT:Math.max(0,Math.min(100,classification.scores.TEXT+evidence.textDelta)),PROTECTED:Math.max(0,Math.min(100,classification.scores.PROTECTED+evidence.protectedDelta))};
  const ranked=(Object.entries(scores) as Array<[keyof typeof scores,number]>).sort((a,b)=>b[1]-a[1]);
  const label=ranked[0]![0];const best=ranked[0]![1];
  const margin=Math.max(0,Math.min(1,(best-ranked[1]![1])/100));
  const confidence=Math.max(0,Math.min(1,.55*(best/100)+.45*margin));
  return {...classification,label, scores,confidence,margin,ambiguity:1-Math.min(1,margin),reviewRecommended:classification.reviewRecommended||margin<.2||(evidence.textDelta>0&&evidence.protectedDelta>0),reasons:[...classification.reasons,...evidence.reasons],policy:label==="TEXT"?"TRANSLATE_TEXT":label==="PROTECTED"?"PROTECT":classification.policy};
}