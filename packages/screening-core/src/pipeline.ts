import { DEFAULT_OPTIONS } from "./config.js";
import { detectHardSpans } from "./detectors/hard-rules.js";
import { detectPairBoundaries } from "./detectors/pairs.js";
import { extractFeatures } from "./features.js";
import { lexLosslessly } from "./lexer.js";
import { buildProtection, checksum } from "./protection.js";
import { classifySegment } from "./scorer.js";
import { applyCandidateIntentEvidence, candidateIntentEvidence } from "./candidate-intent-evidence.js";
import { segmentDocument } from "./segmenter.js";
import {buildCommandLineIndex} from "./command-line-index.js";
import { discoverAutoCommandTemplates } from "./generic-command.js";
import { buildGlobalStats } from "./stats.js";
import { refineNarrationContinuations, refineSpeakerSlots } from "./sequence.js";
import { buildStructureFingerprint } from "./fingerprint.js";
import { discoverProjectProfile, semanticHintFromProjectRules } from "./rules.js";
import { enabledRules } from "./profile.js";
import { BUILTIN_KNOWLEDGE_CATALOG, selectKnowledgePacks } from "./knowledge.js";
import { executeKnowledgePacks, inferKnowledgePacks } from "./knowledge-executor.js";
import { discoverCommandTemplates } from "./template-discovery.js";
import { discoverAnchorLearning } from "./anchor-learning.js";
import { buildAnchorReviewQueue } from "./anchor-review.js";
import { previewAnchorKnowledgeShadow } from "./anchor-shadow.js";
import { assessAnchorKnowledgeTransfer,canRunTransferredShadow } from "./anchor-transfer.js";
import { applyUnknownOverrides, buildUnknownReviewReport } from "./unknown-review.js";
import type { KnowledgePack, Label, PackageStats, ScreeningOptions, ScreeningPackage, SourceDocument } from "./types.js";

const abort=(options:ScreeningOptions,stage:string)=>{
  if(options.signal?.aborted)throw new Error(`筛查已取消: ${stage}`);
  options.onProgress?.({stage,completed:0,total:1});
};

function collectStats(segments:ScreeningPackage["segments"],translationUnits:number,protectedItems:number):PackageStats{
  const labelCounts:Record<Label,number>={PROTECTED:0,ENTITY:0,TEXT:0,UNKNOWN:0};
  const unknownSamples:string[]=[];const reasonCounts:Record<string,number>={};
  for(const segment of segments){const label=segment.classification?.label??"UNKNOWN";labelCounts[label]++;if(label==="UNKNOWN"&&segment.raw.trim()&&unknownSamples.length<20)unknownSamples.push(segment.raw.slice(0,160));for(const r of segment.classification?.reasons??[])reasonCounts[r]=(reasonCounts[r]??0)+1;}
  return {segments:segments.length,translationUnits,protectedItems,labelCounts,unknownSamples,reasonCounts};
}

export function screenDocument(doc:SourceDocument,partial:Partial<ScreeningOptions>={}):ScreeningPackage{
 const options={...DEFAULT_OPTIONS,...partial};
 const automaticSelection=selectKnowledgePacks(doc.sourceName,options.knowledgeCatalog??BUILTIN_KNOWLEDGE_CATALOG);
 const enabledIds=options.enabledKnowledgePackIds;
 const catalog=options.knowledgeCatalog??BUILTIN_KNOWLEDGE_CATALOG;
 const inferred=automaticSelection.packs.length?[]:inferKnowledgePacks(doc.text,catalog.packs);
 const knowledgeSelection=enabledIds?{extension:automaticSelection.extension,selectedPackIds:enabledIds,packs:catalog.packs.filter(pack=>enabledIds.includes(pack.id))}:automaticSelection.packs.length?automaticSelection:{extension:automaticSelection.extension,selectedPackIds:inferred.map(x=>x.id),packs:inferred};
 const builtinCommandTokens=new Set(knowledgeSelection.packs.flatMap(pack=>(pack.commandTemplates??[]).map(template=>template.token)));
 const autoCommandTemplates=discoverAutoCommandTemplates(doc.text).templates.filter(template=>!builtinCommandTokens.has(template.token));
 const autoPack:KnowledgePack={id:"auto-command-templates",family:"scenario",extensions:[],notes:"自动发现的参数化指令模板（基于结构与自然语言特征推断参数角色）",autoDiscovered:true,commandTemplates:autoCommandTemplates};
 const knowledgeExecution=executeKnowledgePacks(doc.text,[...knowledgeSelection.packs,autoPack]);
 if(doc.text.length>options.maxFileChars)throw new Error(`文件字符数超过预算: ${doc.text.length} > ${options.maxFileChars}`);
 abort(options,"lex");const tokens=lexLosslessly(doc.text,options.verifyInvariants);
 abort(options,"hard-rules");const projectRules=enabledRules(options.projectProfile);const hard=detectHardSpans(doc.text,tokens,projectRules,knowledgeExecution.spans);
 if(hard.length>options.maxHardSpans)throw new Error(`硬保护区段超过预算: ${hard.length} > ${options.maxHardSpans}`);
 const pairs=detectPairBoundaries(doc.text,tokens);const diagnostics=pairs.filter(x=>x.kind==="broken").map(x=>`${x.reason}: ${x.start}-${x.end}`);
 abort(options,"statistics");const globalStats=buildGlobalStats(doc.text);
 const commandLineIndex=buildCommandLineIndex(doc.text);
 const segments=segmentDocument(doc.text,hard,options.verifyInvariants);if(segments.length>options.maxSegments)throw new Error(`分段数超过预算: ${segments.length} > ${options.maxSegments}`);
 abort(options,"classification");
 let knowledgeIndex=0;
 const knowledgeRanges=knowledgeExecution.semanticRanges,candidateIntentCache=new Map<string,ReturnType<typeof candidateIntentEvidence>>();
 const intentFor=(segment:(typeof segments)[number])=>{if(candidateIntentCache.has(segment.id))return candidateIntentCache.get(segment.id);const evidence=candidateIntentEvidence(doc.text,segment,commandLineIndex);candidateIntentCache.set(segment.id,evidence);return evidence;};
 for(let index=0;index<segments.length;index++){
   if((index&4095)===0&&options.signal?.aborted)throw new Error("筛查已取消: classification");
   const s=segments[index]!;
   if(!s.hardSpan&&s.raw.trim()){
     const left=doc.text.slice(Math.max(0,s.start-48),s.start);const right=doc.text.slice(s.end,Math.min(doc.text.length,s.end+2));const projectHint=semanticHintFromProjectRules(left,projectRules);
     while(knowledgeIndex<knowledgeRanges.length&&knowledgeRanges[knowledgeIndex]!.end<=s.start)knowledgeIndex++;
     // Match a knowledge range by intersection, not containment. Segmenters can fold a
     // trailing/leading separator into a value segment (e.g. a space after an unquoted
     // parameter), which makes the segment extend past the exact value span; a strict
     // containment test then drops the hint and forces the value into manual review.
     let knowledgeRange;for(let k=knowledgeIndex;k<knowledgeRanges.length;k++){const candidate=knowledgeRanges[k]!;if(candidate.start>=s.end)break;if(candidate.end>s.start){knowledgeRange=candidate;break;}}
     if(projectHint)s.semanticHint=projectHint;
     else if(knowledgeRange)s.semanticHint=knowledgeRange.hint;
     else if(/(?:name|speaker|character|chara)\s*=\s*["']$/iu.test(left)||(/【$/u.test(left)&&/^】/u.test(right)))s.semanticHint="SPEAKER";
     else if(/(?:text|message|dialogue|say)\s*=\s*["']$/iu.test(left)||(/[「『“]$/u.test(left)&&/^[」』”]/u.test(right)))s.semanticHint="DIALOGUE";
     else if(/(?:title|alt|label|caption|tooltip|placeholder)\s*=\s*["']$/iu.test(left))s.semanticHint="TEXT";
     else if(/(?:item|term|place|skill)\s*=\s*["']$/iu.test(left))s.semanticHint="TERM";
   }
   s.features=extractFeatures(s,globalStats);s.classification=applyCandidateIntentEvidence(classifySegment(s,s.features),intentFor(s));
 }
 const refined=refineSpeakerSlots(doc.text,segments);const narrationRefined=refineNarrationContinuations(doc.text,segments);refined.push(...narrationRefined);const byId=new Map(segments.map(s=>[s.id,s]));
 for(const id of refined){const s=byId.get(id)!;s.features=extractFeatures(s,globalStats);s.classification=applyCandidateIntentEvidence(classifySegment(s,s.features),intentFor(s));}
 if(refined.length)diagnostics.push(`人物槽二轮修正/序列修正: ${refined.length} 个区段`);
 const appliedUnknownRuleIds:string[]=[];const appliedUnknownSegments=applyUnknownOverrides(segments,options.unknownOverrideRules??[],doc.sourceName??"unknown-document",checksum(doc.text));
 for(const segmentId of appliedUnknownSegments){const segment=byId.get(segmentId);const reason=segment?.classification?.reasons[0];if(reason?.startsWith("人工未知项规则: "))appliedUnknownRuleIds.push(reason.slice("人工未知项规则: ".length));}
 if(appliedUnknownSegments.length)diagnostics.push(`人工未知项修正: ${appliedUnknownSegments.length} 个区段`);
 const unknownReview=buildUnknownReviewReport(doc.text,segments,options.contextChars);
 abort(options,"protection");const protection=buildProtection(doc.text,segments,options);
 const sourceFingerprint=buildStructureFingerprint(doc.text);const discoveredProfile=discoverProjectProfile(doc.text);const templateDiscovery=discoverCommandTemplates(doc.text);const anchorLearning=discoverAnchorLearning(doc.text,segments,doc.sourceName??"document",options.manualAnchorEvidence??[]);const anchorReviewQueue=buildAnchorReviewQueue(anchorLearning.candidates);const anchorTransferAssessment=options.anchorKnowledgePack&&options.targetProjectSignature?assessAnchorKnowledgeTransfer(options.anchorKnowledgePack,options.targetProjectSignature):undefined;const anchorShadow=options.anchorKnowledgePack&&(!anchorTransferAssessment||canRunTransferredShadow(anchorTransferAssessment))?previewAnchorKnowledgeShadow(doc.text,segments,options.anchorKnowledgePack):undefined;
 if(discoveredProfile.rules.length)diagnostics.push(`发现项目规则候选: ${discoveredProfile.rules.length} 条`);
 const stats=collectStats(segments,protection.translationUnits.length,Object.keys(protection.placeholders).length);
 // Executable packages must retain the source and classified segments. Both
 // applyTranslations() and the review/entity pipelines depend on these fields.
 // Only summary mode is intentionally non-executable and strips them.
 const keepExecutableData=options.outputMode!=="summary";
 const pkg:ScreeningPackage={version:1,sourceText:keepExecutableData?doc.text:"",metadata:doc.metadata,segments:keepExecutableData?segments:[],diagnostics,sourceFingerprint,discoveredProfile,stats,outputMode:options.outputMode,knowledgeSelection,knowledgeEvidence:knowledgeExecution.evidence,templateDiscovery,anchorLearning,anchorReviewQueue,...(anchorShadow?{anchorShadow}:{}),...(anchorTransferAssessment?{anchorTransferAssessment}:{}),unknownReview,appliedUnknownRuleIds:[...new Set(appliedUnknownRuleIds)],...protection};
 if(options.outputMode==="summary"){pkg.protectedText="";pkg.placeholders={};pkg.translationUnits=[];pkg.namespace="";}
 options.onProgress?.({stage:"complete",completed:1,total:1});return pkg;
}