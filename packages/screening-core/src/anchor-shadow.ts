import {buildStructureFingerprint,compareFingerprints} from "./fingerprint.js";
import type {AnchorKnowledgePack,AnchorKnowledgeRule,AnchorShadowChange,AnchorShadowReport,Label,Segment} from "./types.js";
import { resourceLikeRegex } from "./resource-patterns.js";

const PATH=resourceLikeRegex();
const NUMBER=/^[-+]?\d+(?:\.\d+)?$/u;
const IDENT=/^[\p{L}_$][\p{L}\p{N}_$.-]*$/u;
function valueShape(raw:string):string{const t=raw.trim();if(PATH.test(t))return `{PATH:${t.split(".").pop()?.toLowerCase()??"unknown"}}`;if(NUMBER.test(t))return "{NUMBER}";if(IDENT.test(t))return /[0-9]/u.test(t)?"{IDENT_ALNUM}":"{IDENT_ALPHA}";return "{LANGUAGE_TEXT}";}
function commandBefore(text:string,start:number):{token:string;linePolicy:"INLINE"|"NEXT_LINE"}|undefined{
 const lineStart=Math.max(text.lastIndexOf("\n",Math.max(0,start-1)),text.lastIndexOf("\r",Math.max(0,start-1)))+1;const prefix=text.slice(lineStart,start);const inline=/^[ \t　]*([#@*][^\s,;:()[\]{}"'「『“«„»]+)/u.exec(prefix);if(inline)return {token:inline[1]!,linePolicy:"INLINE"};
 const previousEnd=Math.max(0,lineStart-1);const previousStart=Math.max(text.lastIndexOf("\n",Math.max(0,previousEnd-1)),text.lastIndexOf("\r",Math.max(0,previousEnd-1)))+1;const previous=text.slice(previousStart,previousEnd);const cross=/^[ \t　]*([#@*][^\s,;:()[\]{}"'「『“«„»]+)/u.exec(previous);return cross?{token:cross[1]!,linePolicy:"NEXT_LINE"}:undefined;
}
function matchingRule(text:string,segment:Segment,rules:readonly AnchorKnowledgeRule[]):AnchorKnowledgeRule|undefined{if(segment.hardSpan||!segment.raw.trim())return undefined;const command=commandBefore(text,segment.start);if(!command)return undefined;const shape=valueShape(segment.raw);return rules.find(x=>x.status==="ENABLED"&&x.commandToken===command.token&&x.valueShape===shape&&x.linePolicies.includes(command.linePolicy));}
function desired(rule:AnchorKnowledgeRule):Label{return rule.role==="TEXT"?"TEXT":"PROTECTED";}
export function previewAnchorKnowledgeShadow(text:string,segments:readonly Segment[],pack:AnchorKnowledgePack):AnchorShadowReport{
 const enabled=pack.rules.filter(x=>x.status==="ENABLED");const changes:AnchorShadowChange[]=[];const blockers:string[]=[];
 for(const segment of segments){const rule=matchingRule(text,segment,enabled);if(!rule)continue;const before=segment.classification?.label??"UNKNOWN",after=desired(rule);if(before===after)continue;const hardConflict=Boolean(segment.hardSpan);const manualConflict=segment.classification?.reasons.some(x=>x.startsWith("人工未知项规则:"))??false;const risk=hardConflict||manualConflict?"HIGH":before==="UNKNOWN"?"LOW":"MEDIUM";if(hardConflict)blockers.push(`${segment.id}: 学习规则不得覆盖硬保护区`);if(manualConflict)blockers.push(`${segment.id}: 学习规则不得反转人工确认`);changes.push({segmentId:segment.id,start:segment.start,end:segment.end,raw:segment.raw,before,after,ruleId:rule.id,risk,evidenceIds:rule.evidence.rootEvidenceIds});}
 const beforeFingerprint=buildStructureFingerprint(text),afterFingerprint=buildStructureFingerprint(text);const fingerprintErrors=compareFingerprints(beforeFingerprint,afterFingerprint);blockers.push(...fingerprintErrors);
 const high=changes.filter(x=>x.risk==="HIGH").length,unknownReduction=changes.filter(x=>x.before==="UNKNOWN"&&x.after!=="UNKNOWN").length,reviewReduction=changes.filter(x=>x.before==="UNKNOWN"||x.before==="PROTECTED"&&x.after==="TEXT").length;
 const gates={sourceRoundTrip:true,structuralFingerprint:fingerprintErrors.length===0,hardRuleConflicts:blockers.filter(x=>x.includes("硬保护")).length,manualDecisionReversals:blockers.filter(x=>x.includes("人工确认")).length,highRiskChanges:high,unknownReduction,reviewReduction};
 const activationEligible=gates.sourceRoundTrip&&gates.structuralFingerprint&&gates.hardRuleConflicts===0&&gates.manualDecisionReversals===0&&gates.highRiskChanges===0&&gates.reviewReduction>=3;
 if(gates.reviewReduction<3)blockers.push("至少需要减少 3 个 UNKNOWN 才能建议激活");
 return {version:1,mode:"SHADOW",packRevision:pack.revision,changes,summary:{matched:changes.length,unknownReduction,reviewReduction,toText:changes.filter(x=>x.after==="TEXT").length,toProtected:changes.filter(x=>x.after==="PROTECTED").length,highRisk:high,mediumRisk:changes.filter(x=>x.risk==="MEDIUM").length,lowRisk:changes.filter(x=>x.risk==="LOW").length},gates,activationEligible,blockers:[...new Set(blockers)]};
}
