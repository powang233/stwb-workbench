import type {
  Classification, Segment, UnknownCluster, UnknownImpactReport, UnknownOverrideRule,
  UnknownReviewReport
} from "./types.js";
import { inferParsedCommandIntent } from "./command-intent-inference.js";
import { parseCommandLine } from "./generic-command.js";
import { buildCommandSlotFingerprint } from "./command-slot-fingerprint.js";
import {isPunctuationOnly} from "./punctuation-policy.js";

export interface UnknownStructureFingerprint {
  version:1;
  shape:string;
  prefix:string;
  argumentCount:number;
  quotePattern:string;
  bracketPattern:string;
  assignmentCount:number;
}


function positionalAtomShape(value:string):string{
  const token=value.trim();
  if(!token)return "{EMPTY}";
  if(/^[-+]?\d+(?:\.\d+)?$/u.test(token))return "{NUMBER}";
  if(/^(?:0x)?[0-9A-Fa-f]{2,}$/u.test(token))return "{NUMBER}";
  if(/^(?:[A-Za-z]:)?(?:[./\\][^\s]+)+$/u.test(token)||/\.[A-Za-z0-9]{2,5}$/u.test(token))return "{PATH}";
  if(/^[A-Za-z_][A-Za-z0-9_.-]*$/u.test(token))return "{IDENT}";
  if(/^[\p{L}_][\p{L}\p{N}_.-]*$/u.test(token))return "{IDENT}";
  return token;
}

/**
 * Canonicalizes punctuation-led positional commands. Their comma-separated
 * fields are parameters, so literal identifiers such as map010/map504b must
 * not split review clusters. Delimiter layout and parameter types remain part
 * of the signature to avoid merging structurally different commands.
 */
function positionalCommandShape(trimmed:string):string|undefined{
  const match=/^([@#$*;])\s*([,:])\s*(.*)$/u.exec(trimmed);
  if(!match)return undefined;
  const separator=match[2]!;const body=match[3]!;
  const parts=body.split(separator).map(positionalAtomShape);
  return `${match[1]}${separator}${parts.join(separator)}`;
}

export function buildUnknownStructureFingerprint(raw:string):UnknownStructureFingerprint{
  const trimmed=raw.trim();
  const parsed=parseCommandLine(trimmed);
  const commandLike=/^[@#$\*;]/u.test(trimmed)||Boolean(parsed&&/\s/u.test(trimmed));
  const prefix=commandLike?(trimmed.match(/^([@#$\*;]?[_\p{L}][\p{L}\p{N}_.-]*)/u)?.[1]??""):"";
  const quotePattern=[...trimmed].filter(ch=>'"\'「」『』'.includes(ch)).join("");
  const bracketPattern=[...trimmed].filter(ch=>'[](){}<>（）【】'.includes(ch)).join("");
  const assignmentCount=(trimmed.match(/(?:^|\s)[_\p{L}][\p{L}\p{N}_.-]*\s*=/gu)??[]).length;
  const positionalShape=positionalCommandShape(trimmed);
  let shape=(positionalShape??trimmed)
    .replace(/\d{4}[年/-]\d{1,2}[月/-]\d{1,2}日?/gu,"{DATE}")
    .replace(/\d{1,2}月\d{1,2}日/gu,"{DATE}")
    .replace(/（[日月火水木金土]）/gu,"（{WEEKDAY}）")
    .replace(/(["'])(?:\\.|(?!\1)[\s\S])*\1/g,(value)=>/[/\\][^ ]+\.[A-Za-z0-9]{2,5}/u.test(value)?'{PATH}':'{STRING}')
    .replace(/(?:[A-Za-z]:)?(?:[./\\][^\s"']+)+/gu,"{PATH}")
    .replace(/\b(?:0x)?[0-9A-Fa-f]{2,}\b/gu,"{NUMBER}")
    .replace(/\d+(?:\.\d+)?/gu,"{NUMBER}")
    .replace(/[ \t]+/gu," ");
  if(prefix)shape=shape.replace(prefix,"{PREFIX}");
  else if(/^\p{Script=Latin}+$/u.test(trimmed))shape=`{BARE_LATIN}:${trimmed.toLocaleLowerCase()}`;
  else if(/^[\p{Script=Hiragana}\p{Script=Katakana}]+$/u.test(trimmed))shape=`{BARE_KANA}:${trimmed}`;
  else if(/^\p{Script=Han}+$/u.test(trimmed))shape=`{BARE_HAN}:${trimmed}`;
  const argumentCount=(shape.match(/(?:^|\s)[_\p{L}][\p{L}\p{N}_.-]*(?:\s*=|\s+|$)/gu)??[]).length;
  return {version:1,shape,prefix,argumentCount,quotePattern,bracketPattern,assignmentCount};
}

export function normalizeUnknownShape(raw:string):string{
  return buildUnknownStructureFingerprint(raw).shape;
}

function classification(action:UnknownOverrideRule["action"],reason:string):Classification{
  const base={scores:{PROTECTED:0,ENTITY:0,TEXT:0,UNKNOWN:0},confidence:1,reasons:[reason]};
  if(action==="PROTECT")return {...base,label:"PROTECTED",scores:{...base.scores,PROTECTED:100},policy:"PROTECT"};
  if(action==="KEEP_UNKNOWN")return {...base,label:"UNKNOWN",scores:{...base.scores,UNKNOWN:100},policy:"KEEP"};
  if(action==="ENTITY_SPEAKER")return {...base,label:"ENTITY",entityRole:"SPEAKER",scores:{...base.scores,ENTITY:100},policy:"TRANSLATE_ENTITY"};
  if(action==="ENTITY_TERM")return {...base,label:"ENTITY",entityRole:"TERM",scores:{...base.scores,ENTITY:100},policy:"TRANSLATE_ENTITY"};
  const role=action==="TRANSLATE_DIALOGUE"?"DIALOGUE":action==="TRANSLATE_UI"?"UI":action==="TRANSLATE_FREE"?"FREE":"NARRATION";
  return {...base,label:"TEXT",textRole:role,scores:{...base.scores,TEXT:100},policy:"TRANSLATE_TEXT"};
}

export function validateUnknownOverrideRules(rules:readonly UnknownOverrideRule[]):string[]{
  const errors:string[]=[];const ids=new Set<string>();
  for(const rule of rules){
    if(!/^[a-z0-9][a-z0-9-]{1,63}$/u.test(rule.id))errors.push(`未知项规则ID无效: ${rule.id}`);
    if(ids.has(rule.id))errors.push(`未知项规则ID重复: ${rule.id}`);ids.add(rule.id);
    if(!rule.actor.trim()||!rule.reason.trim())errors.push(`未知项规则缺少审核信息: ${rule.id}`);
    if(rule.scope==="SEGMENT"&&(!rule.documentId||!rule.sourceTextHash||!Number.isInteger(rule.start)||!Number.isInteger(rule.end)||rule.start!<0||rule.end!<=rule.start!))errors.push(`区段范围或来源身份无效: ${rule.id}`);
    if(rule.scope==="EXACT_TEXT"&&!rule.exactText)errors.push(`精确文本为空: ${rule.id}`);
    if(rule.scope==="NORMALIZED_SHAPE"&&!rule.shape)errors.push(`归一形状为空: ${rule.id}`);
  }
  return errors;
}

export function matchingUnknownOverride(segment:Segment,rules:readonly UnknownOverrideRule[],documentId?:string,sourceTextHash?:string):UnknownOverrideRule|undefined{
  return rules.find(rule=>{
    if(rule.status!=="ENABLED")return false;
    if(rule.scope==="SEGMENT")return Boolean(rule.documentId&&rule.sourceTextHash&&documentId===rule.documentId&&sourceTextHash===rule.sourceTextHash&&segment.start===rule.start&&segment.end===rule.end);
    if(rule.scope==="EXACT_TEXT")return segment.raw===rule.exactText;
    return normalizeUnknownShape(segment.raw)===rule.shape;
  });
}

export function applyUnknownOverrides(segments:Segment[],rules:readonly UnknownOverrideRule[],documentId?:string,sourceTextHash?:string):string[]{
  const errors=validateUnknownOverrideRules(rules);if(errors.length)throw new Error(errors.join("; "));
  const changed:string[]=[];
  for(const segment of segments){if(segment.hardSpan||segment.classification?.label!=="UNKNOWN"||!segment.raw.trim())continue;const rule=matchingUnknownOverride(segment,rules,documentId,sourceTextHash);if(!rule)continue;segment.classification=classification(rule.action,`人工未知项规则: ${rule.id}`);changed.push(segment.id);}
  return changed;
}

export function buildUnknownReviewReport(text:string,segments:readonly Segment[],contextChars=80):UnknownReviewReport{
  const items=segments.filter(x=>x.classification?.label==="UNKNOWN"&&x.raw.trim()&&!isPunctuationOnly(x.raw)).map(segment=>{
    const lineStart=text.lastIndexOf("\n",Math.max(0,segment.start-1))+1;
    const lineEndCandidate=text.indexOf("\n",segment.end);
    const lineEnd=lineEndCandidate<0?text.length:lineEndCandidate;
    const line=text.slice(lineStart,lineEnd);
    const parsed=parseCommandLine(line,lineStart);
    const inference=parsed?inferParsedCommandIntent(parsed):undefined;
    const matchedArgument=parsed?.arguments.find(argument=>segment.start>=argument.start&&segment.end<=argument.end);
    const fingerprint=parsed?buildCommandSlotFingerprint(parsed,matchedArgument):buildCommandSlotFingerprint({token:"",tokenStart:0,tokenEnd:0,arguments:[],raw:""},undefined);
    const slot={version:fingerprint.version,key:fingerprint.key,exactKey:fingerprint.exactKey,structure:fingerprint.structure,kind:fingerprint.kind,contextKey:fingerprint.contextKey,commandFamily:fingerprint.commandFamily,argumentCount:fingerprint.argumentCount,valueShape:fingerprint.valueShape,...(fingerprint.name?{name:fingerprint.name}:{}),...(fingerprint.absoluteIndex!==undefined?{index:fingerprint.absoluteIndex}:{}),...(fingerprint.quotedIndex!==undefined?{quotedIndex:fingerprint.quotedIndex}:{}),...(fingerprint.indexFromEnd!==undefined?{indexFromEnd:fingerprint.indexFromEnd}:{}),...(fingerprint.leftType?{leftType:fingerprint.leftType}:{}),...(fingerprint.rightType?{rightType:fingerprint.rightType}:{}),...(matchedArgument?.value?{value:matchedArgument.value}:{})};
    const commandIntent=inference?{command:inference.command,slot,primary:inference.primary,confidence:inference.confidence,margin:inference.margin,ambiguous:inference.ambiguous,hypotheses:inference.hypotheses.slice(0,3).map(h=>({intent:h.intent,score:h.score,evidence:h.evidence.map(e=>e.note)}))}:undefined;
    return {segmentId:segment.id,start:segment.start,end:segment.end,raw:segment.raw,leftContext:text.slice(Math.max(0,segment.start-contextChars),segment.start),rightContext:text.slice(segment.end,segment.end+contextChars),normalizedShape:normalizeUnknownShape(segment.raw),suggestedActions:["TRANSLATE_NARRATION","TRANSLATE_DIALOGUE","TRANSLATE_UI","TRANSLATE_FREE","ENTITY_SPEAKER","ENTITY_TERM","PROTECT","KEEP_UNKNOWN"] as const,...(commandIntent?{commandIntent}:{})};
  });
  const grouped=new Map<string,{prefix:string;members:typeof items}>();for(const item of items){const prefix=buildUnknownStructureFingerprint(item.raw).prefix;const key=JSON.stringify([prefix,item.normalizedShape]);const bucket=grouped.get(key)??{prefix:prefix,members:[]};bucket.members.push(item);grouped.set(key,bucket);}
  const clusters:UnknownCluster[]=[...grouped.values()].map(({prefix,members})=>{const first=members[0]!;const fp=buildUnknownStructureFingerprint(first.raw);return {id:`unknown-shape:${prefix?`${prefix}:`:""}${first.normalizedShape}`,shape:first.normalizedShape,count:members.length,segmentIds:members.map(x=>x.segmentId),samples:members.slice(0,8).map(x=>x.raw),fingerprint:{version:1 as const,prefix:prefix,argumentCount:fp.argumentCount,quotePattern:fp.quotePattern,bracketPattern:fp.bracketPattern,assignmentCount:fp.assignmentCount}}}).sort((a,b)=>b.count-a.count||a.shape.localeCompare(b.shape)||a.id.localeCompare(b.id));
  return {version:1,items,clusters};
}

export function previewUnknownOverrides(text:string,segments:readonly Segment[],rules:readonly UnknownOverrideRule[],documentId?:string,sourceTextHash?:string):UnknownImpactReport{
  const clone:Segment[]=segments.map(segment=>segment.classification?{...segment,classification:{...segment.classification,scores:{...segment.classification.scores},reasons:[...segment.classification.reasons]}}:{...segment});
  const before=clone.filter(x=>x.classification?.label==="UNKNOWN"&&x.raw.trim()).length;const changedIds=applyUnknownOverrides(clone,rules,documentId,sourceTextHash);const changed=clone.filter(x=>changedIds.includes(x.id)).map(x=>{const role=x.classification!.entityRole??x.classification!.textRole;return {segmentId:x.id,raw:x.raw,start:x.start,end:x.end,after:x.classification!.label,...(role?{role}:{})};});
  const after=clone.filter(x=>x.classification?.label==="UNKNOWN"&&x.raw.trim()).length;return {version:1,beforeUnknown:before,afterUnknown:after,deltaUnknown:after-before,changed};
}
