import type {AnchorContextAtom,AnchorLearningCandidate,AnchorLearningExample,AnchorLearningReport,AnchorTextEvidenceSource,ManualAnchorEvidence,Segment} from "./types.js";
import { resourceLikeRegex } from "./resource-patterns.js";

const QUOTE_PAIRS:Record<string,string>={"「":"」","『":"』","“":"”","‘":"’","«":"»","„":"“","»":"«","”":"”",'"':'"'};
const COMMAND=/^[ \t　]*([#@*][^\s,;:()[\]{}"'「『“«„»]+)/u;
const PATH=resourceLikeRegex();
const IDENT=/^[\p{L}_$][\p{L}\p{N}_$.-]*$/u;
const NUMBER=/^[-+]?\d+(?:\.\d+)?$/u;

function hash(value:string):string{let h=2166136261;for(const ch of value){h^=ch.codePointAt(0)!;h=Math.imul(h,16777619);}return (h>>>0).toString(16).padStart(8,"0");}
function lineStart(text:string,at:number):number{const x=Math.max(text.lastIndexOf("\n",Math.max(0,at-1)),text.lastIndexOf("\r",Math.max(0,at-1)));return x<0?0:x+1;}
function priorLinesStart(text:string,at:number,count=3):number{let p=lineStart(text,at);for(let i=0;i<count;i++){if(!p)break;p=lineStart(text,Math.max(0,p-1));}return p;}
function nextLinesEnd(text:string,at:number,count=2):number{let p=at;for(let i=0;i<count;i++){const m=/\r\n|\r|\n/u.exec(text.slice(p));if(!m)return text.length;p+=m.index+m[0].length;}return p;}
function lineDistance(text:string,a:number,b:number):number{return (text.slice(Math.min(a,b),Math.max(a,b)).match(/\r\n|\r|\n/gu)??[]).length;}
function atom(kind:AnchorContextAtom["kind"],raw:string,start:number,end:number,anchorStart:number,side:AnchorContextAtom["side"]):AnchorContextAtom{return {kind,raw,normalized:kind==="IDENTIFIER"?"{IDENT}":kind==="NUMBER"?"{NUMBER}":kind==="PATH"?"{PATH}":raw,start,end,side,charDistance:side==="LEFT"?anchorStart-end:side==="RIGHT"?start-anchorStart:0,lineDistance:0};}
function tokenize(raw:string,base:number,anchorStart:number,side:AnchorContextAtom["side"]):AnchorContextAtom[]{
 const out:AnchorContextAtom[]=[];const re=/(\r\n|\r|\n)|([ \t　]+)|([#@*][^\s,;:()[\]{}"'「『“«„»]+)|([-+]?\d+(?:\.\d+)?)|([^\s,;:()[\]{}"'「」『』“”‘’«»„]+)|./gu;
 for(const m of raw.matchAll(re)){const v=m[0],start=base+m.index!,end=start+v.length;let kind:AnchorContextAtom["kind"]="DELIMITER";
  if(/\r|\n/u.test(v))kind="LINE_BREAK";else if(/^\s+$/u.test(v))kind="WHITESPACE";else if(COMMAND.test(v))kind="COMMAND_TOKEN";else if(NUMBER.test(v))kind="NUMBER";else if(PATH.test(v))kind="PATH";else if(QUOTE_PAIRS[v])kind="OPEN_CONTAINER";else if(Object.values(QUOTE_PAIRS).includes(v))kind="CLOSE_CONTAINER";else if(IDENT.test(v))kind="IDENTIFIER";
  const a=atom(kind,v,start,end,anchorStart,side);a.lineDistance=lineDistance(raw,side==="LEFT"?raw.length:0,m.index!);out.push(a);
 }
 return out;
}
function rootSource(segment:Segment):AnchorTextEvidenceSource{
 if(segment.semanticHint==="DIALOGUE"||segment.semanticHint==="TEXT")return "HARD_LANGUAGE_EVIDENCE";
 return "INDEPENDENT_CLASSIFIER";
}
function eligible(segment:Segment):boolean{
 const c=segment.classification;if(!c||c.label!=="TEXT"||segment.hardSpan||!segment.raw.trim())return false;
 const f=segment.features;if(f?.containsPathLike||f?.containsAssignment)return false;
 const raw=segment.raw.trim();const semantic=segment.semanticHint==="DIALOGUE"||segment.semanticHint==="TEXT";return !NUMBER.test(raw)&&((semantic&&c.confidence>=.4)||(c.confidence>=.65&&(!IDENT.test(raw)||c.confidence>=.85)));
}
function commandFrom(atoms:AnchorContextAtom[]):string|undefined{return [...atoms].reverse().find(x=>x.kind==="COMMAND_TOKEN")?.raw.trim();}
function slotRole(raw:string):"TEXT"|"PATH"|"NUMBER"|"IDENTIFIER"{const t=raw.trim();return PATH.test(t)?"PATH":NUMBER.test(t)?"NUMBER":IDENT.test(t)?"IDENTIFIER":"TEXT";}
function fingerprints(left:AnchorContextAtom[],right:AnchorContextAtom[],command:string|undefined){
 const commandAt=left.map(x=>x.kind).lastIndexOf("COMMAND_TOKEN");
 const localLeft=commandAt>=0?left.slice(commandAt):left.slice(-8);
 const closeAt=right.findIndex(x=>x.kind==="CLOSE_CONTAINER");
 const localRight=closeAt>=0?right.slice(0,closeAt+1):right.slice(0,4);
 const compact=(xs:AnchorContextAtom[])=>xs.filter(x=>x.kind!=="WHITESPACE").map(x=>x.normalized).join("|");
 const structural=(xs:AnchorContextAtom[])=>xs.filter(x=>x.kind!=="WHITESPACE").map(x=>x.kind==="OPEN_CONTAINER"?"{OPEN}":x.kind==="CLOSE_CONTAINER"?"{CLOSE}":x.normalized).join("|");
 const strict=`${compact(localLeft)}|{TEXT}|${compact(localRight)}`;const shape=`${structural(localLeft)}|{TEXT}|${structural(localRight)}`;
 return {strict:hash(strict),structural:hash(shape),semantic:hash(`${command??"{NONE}"}|TEXT`),strictPattern:strict,structuralPattern:shape};
}
export function discoverAnchorLearning(text:string,segments:readonly Segment[],documentId="document",manualEvidence:readonly ManualAnchorEvidence[]=[]):AnchorLearningReport{
 const anchors=[] as AnchorLearningReport["anchors"];
 const manualByRange=new Map(manualEvidence.filter(x=>x.documentId===documentId).map(x=>[`${x.start}:${x.end}`,x]));
 for(const segment of segments){const manual=manualByRange.get(`${segment.start}:${segment.end}`);if(manual){if(segment.hardSpan||!segment.raw.trim())continue;}else if(!eligible(segment))continue;const from=priorLinesStart(text,segment.start,3),to=nextLinesEnd(text,segment.end,2);const left=tokenize(text.slice(from,segment.start),from,segment.start,"LEFT").slice(-20);const right=tokenize(text.slice(segment.end,to),segment.end,segment.start,"RIGHT").slice(0,12);const command=commandFrom(left);const fp=fingerprints(left,right,command);const source=manual?"MANUAL_CONFIRMED":rootSource(segment);
  anchors.push({id:`anchor:${documentId}:${segment.start}:${segment.end}`,documentId,start:segment.start,end:segment.end,raw:segment.raw,normalizedText:segment.raw.replace(/\s+/gu," ").trim(),segmentId:segment.id,evidence:{source,strength:segment.classification!.confidence>=.85?"STRONG":"CONTEXTUAL",confidence:manual?.confidence??segment.classification!.confidence,reasons:manual?[`人工确认正文: ${manual.decisionId}`]:segment.classification!.reasons,rootEvidenceIds:manual?[`decision:${manual.decisionId}`]:[`segment:${documentId}:${segment.id}`]},boundary:{lineCount:lineDistance(text,segment.start,segment.end)+1,startsAtLineBoundary:lineStart(text,segment.start)===segment.start},context:{left,right,...(command?{commandToken:command}:{}),lineRelation:lineDistance(text,command?left.find(x=>x.raw.trim()===command)?.start??segment.start:segment.start,segment.start)>0?"NEXT_LINE":"INLINE",fingerprint:fp}});
 }
 const by=new Map<string,typeof anchors>();for(const a of anchors){const key=a.context.fingerprint.structural;const list=by.get(key)??[];list.push(a);by.set(key,list);}
 const candidates:AnchorLearningCandidate[]=[];
 for(const [key,list] of by){const roles=list.map(()=>"TEXT" as const);const positives:AnchorLearningExample[]=[],negatives:AnchorLearningExample[]=[],ambiguous:AnchorLearningExample[]=[];for(let i=0;i<list.length;i++){const a=list[i]!,role=roles[i]!;const e={id:`example:${a.id}`,anchorId:a.id,documentId:a.documentId,raw:a.raw,role,weight:a.evidence.source==="MANUAL_CONFIRMED"?1:a.evidence.source==="HARD_LANGUAGE_EVIDENCE"?1:.8,rootEvidenceIds:a.evidence.rootEvidenceIds} as AnchorLearningExample;(role==="TEXT"?positives:negatives).push(e);}
  const independent=positives.filter(x=>x.rootEvidenceIds.length>0).length;const distinct=new Set(positives.map(x=>x.raw.trim())).size;const command=list.find(x=>x.context.commandToken)?.context.commandToken;const negativePenalty=Math.min(.6,negatives.length*.15);const support=Math.min(.3,independent*.08);const diversity=distinct>=2?.15:0;const score=Math.max(0,Math.min(1,.35+support+diversity-negativePenalty));const blockers:string[]=[];if(independent<2)blockers.push("至少需要 2 个独立正文证据");if(distinct<2)blockers.push("至少需要 2 个不同正文值");if(negatives.length)blockers.push("存在非正文反例");
  candidates.push({id:`anchor-template:${key}`,status:score>=.6&&independent>=2&&distinct>=2?"CANDIDATE":"OBSERVED",...(command?{commandToken:command}:{}),structuralFingerprint:key,strictFingerprints:[...new Set(list.map(x=>x.context.fingerprint.strict))],linePolicies:[...new Set(list.map(x=>x.context.lineRelation))],support:{positiveCount:positives.length,negativeCount:negatives.length,ambiguousCount:ambiguous.length,independentPositiveCount:independent,distinctTextValues:distinct,fileCount:new Set(list.map(x=>x.documentId)).size},examples:{positives,negatives,ambiguous},score:{total:Number(score.toFixed(3)),components:{positiveSupport:support,diversitySupport:diversity,negativePenalty},canSuggest:score>=.6&&!blockers.length,canAutoActivate:false,blockers}});
 }
 enrichCounterexamples(text,candidates,anchors);
 candidates.sort((a,b)=>b.score.total-a.score.total||b.support.positiveCount-a.support.positiveCount||a.id.localeCompare(b.id));
 return {version:1,mode:"READ_ONLY",anchors,candidates,summary:{anchors:anchors.length,candidates:candidates.filter(x=>x.status==="CANDIDATE").length,observed:candidates.filter(x=>x.status==="OBSERVED").length,blocked:candidates.filter(x=>x.score.blockers.length>0).length}};
}

function regexEscape(value:string):string{return value.replace(/[.*+?^${}()|[\]\\]/gu,"\\$&");}
function roleEntropy(counts:Record<string,number>):number{const total=Object.values(counts).reduce((a,b)=>a+b,0);if(!total)return 0;let h=0;for(const n of Object.values(counts)){if(!n)continue;const p=n/total;h-=p*Math.log2(p);}return h;}
function quotedPayloads(text:string,commandToken:string):Array<{start:number;end:number;raw:string;open:string;close:string}>{
 const out:Array<{start:number;end:number;raw:string;open:string;close:string}>=[];
 const command=new RegExp(`^[ \t　]*${regexEscape(commandToken)}[^\r\n]*`,`gmu`);
 for(const match of text.matchAll(command)){const base=match.index!;let blockEnd=base+match[0].length;for(let i=0;i<2;i++){const eol=/\r\n|\r|\n/u.exec(text.slice(blockEnd));if(!eol||eol.index>0)break;blockEnd+=eol[0].length;const next=/^[^\r\n]*/u.exec(text.slice(blockEnd))![0];blockEnd+=next.length;}const block=text.slice(base,blockEnd);
  for(const [open,close] of Object.entries(QUOTE_PAIRS)){const a=block.indexOf(open);if(a<0)continue;const b=block.indexOf(close,a+open.length);if(b<=a)continue;const payloadStart=base+a+open.length,payloadEnd=base+b;out.push({start:payloadStart,end:payloadEnd,raw:text.slice(payloadStart,payloadEnd),open,close});break;}}
 return out;
}

function valueShape(example:AnchorLearningExample):string{
  if(example.role==="PATH")return `{PATH:${example.raw.split(".").pop()?.toLowerCase()??"unknown"}}`;
  if(example.role==="NUMBER")return "{NUMBER}";
  if(example.role==="IDENTIFIER")return /[0-9]/u.test(example.raw)?"{IDENT_ALNUM}":"{IDENT_ALPHA}";
  if(example.role==="TEXT")return "{LANGUAGE_TEXT}";
  return "{AMBIGUOUS}";
}
function discoverOverloadSubclusters(candidate:AnchorLearningCandidate):void{
 if(!candidate.overloaded)return;
 const groups=new Map<string,AnchorLearningExample[]>();
 for(const example of [...candidate.examples.positives,...candidate.examples.negatives,...candidate.examples.ambiguous]){const role=example.rootEvidenceIds.length?example.role:(example.role==="TEXT"?"AMBIGUOUS":example.role);const key=`${role}|${valueShape({...example,role} as AnchorLearningExample)}`;const list=groups.get(key)??[];list.push(example);groups.set(key,list);}
 candidate.subclusters=[...groups.entries()].map(([key,examples],index)=>{const [role,shape]=key.split("|") as ["TEXT"|"PATH"|"NUMBER"|"IDENTIFIER"|"AMBIGUOUS",string];const support=examples.length;const independent=examples.filter(x=>x.rootEvidenceIds.length>0).length;const blockers:string[]=[];if(role==="TEXT"&&independent<2)blockers.push("正文子簇至少需要 2 个独立根证据");if(role==="AMBIGUOUS"&&independent===0)blockers.push("歧义子簇缺少独立根证据，禁止发布");if(role!=="TEXT"&&role!=="AMBIGUOUS"&&support<2)blockers.push("保护子簇至少需要 2 个一致样本");return {id:`${candidate.id}:sub:${index+1}:${hash(key)}`,role,discriminator:{containerPairs:[],linePolicies:candidate.linePolicies,valueShape:shape},examples,support,entropy:0,publishable:!blockers.length,blockers};}).sort((a,b)=>b.support-a.support||a.role.localeCompare(b.role));
}

function enrichCounterexamples(text:string,candidates:AnchorLearningCandidate[],anchors:AnchorLearningReport["anchors"]):void{
 const anchorRanges=anchors.map(x=>({start:x.start,end:x.end,id:x.id,root:x.evidence.rootEvidenceIds}));
 for(const candidate of candidates){if(!candidate.commandToken)continue;const seen=new Set([...candidate.examples.positives,...candidate.examples.negatives,...candidate.examples.ambiguous].map(x=>`${x.documentId}:${x.raw}`));
  const roleCounts:Record<string,number>={TEXT:candidate.examples.positives.length,PATH:0,NUMBER:0,IDENTIFIER:0,AMBIGUOUS:0};
  for(const payload of quotedPayloads(text,candidate.commandToken)){const covered=anchorRanges.find(x=>x.start<=payload.start&&x.end>=payload.end||payload.start<=x.start&&payload.end>=x.end);if(covered)continue;const role=slotRole(payload.raw);const key=`scan:${payload.start}:${payload.end}`;if(seen.has(`document:${payload.raw}`))continue;
   const example:AnchorLearningExample={id:key,documentId:"document",raw:payload.raw,role,weight:role==="TEXT"?.4:1,rootEvidenceIds:[]};
   if(role==="PATH"||role==="NUMBER"||role==="IDENTIFIER"){candidate.examples.negatives.push(example);candidate.support.negativeCount++;roleCounts[role]=(roleCounts[role]??0)+1;}
   else {candidate.examples.ambiguous.push(example);candidate.support.ambiguousCount++;roleCounts.AMBIGUOUS=(roleCounts.AMBIGUOUS??0)+1;}
  }
  const entropy=roleEntropy(roleCounts);const hardNegatives=candidate.examples.negatives.length;const ambiguousRatio=candidate.support.ambiguousCount/Math.max(1,candidate.support.positiveCount+candidate.support.negativeCount+candidate.support.ambiguousCount);
  const negativePenalty=Math.min(.6,hardNegatives*.15);const ambiguityPenalty=Math.min(.25,ambiguousRatio*.3);const overloadPenalty=entropy>.75?.4:0;
  candidate.score.components.negativePenalty=negativePenalty;candidate.score.components.ambiguityPenalty=Number(ambiguityPenalty.toFixed(3));candidate.score.components.overloadPenalty=overloadPenalty;
  candidate.score.total=Number(Math.max(0,candidate.score.total-negativePenalty-ambiguityPenalty-overloadPenalty).toFixed(3));candidate.roleEntropy=Number(entropy.toFixed(3));candidate.overloaded=entropy>.75;
  if(hardNegatives&&!candidate.score.blockers.includes("存在非正文硬反例"))candidate.score.blockers.push("存在非正文硬反例");
  if(candidate.overloaded&&!candidate.score.blockers.includes("命令槽位角色熵过高，需要拆分重载"))candidate.score.blockers.push("命令槽位角色熵过高，需要拆分重载");
  candidate.score.canSuggest=candidate.score.total>=.6&&!candidate.score.blockers.length;candidate.status=candidate.score.canSuggest?"CANDIDATE":"OBSERVED";discoverOverloadSubclusters(candidate);
 }
}
