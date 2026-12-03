import { DIALOGUE_PAIRS } from "./config.js";
import { normalizeTemplate } from "./stats.js";
import { hasCommandContext as detectCommandContext } from "./command-context.js";
import { resourceLikeRegex } from "./resource-patterns.js";
import type { FeatureVector, GlobalStats, Segment } from "./types.js";
export function extractFeatures(segment:Segment,stats:GlobalStats):FeatureVector{
  const raw=segment.raw;const trimmed=raw.trim();const fullChars=[...trimmed];
  const first=fullChars[0]??"",last=fullChars.at(-1)??"";
  const hasDialogueWrapper=DIALOGUE_PAIRS.has(first+last)||(/^['"].*['"]$/s.test(trimmed)&&trimmed.length>2);
  const semanticRaw=(hasDialogueWrapper?trimmed.slice(first.length,trimmed.length-last.length):trimmed).replace(/\r?\n[ \t　]*/g," ").trim();
  const chars=[...semanticRaw];const n=Math.max(chars.length,1);const count=(r:RegExp)=>chars.filter(c=>r.test(c)).length;
  const freq=stats.rawFrequency.get(trimmed)??0;
  const hasCommandContext=detectCommandContext(trimmed);
  const letterRatio=count(/[\p{L}\p{M}]/u)/n;
  const cjkRatio=count(/\p{Script=Han}/u)/n;
  const kanaRatio=count(/[\p{Script=Hiragana}\p{Script=Katakana}]/u)/n;
  const hasInlineNaturalQuote=/[「『“][^「」『』“”\r\n]+[」』”]/u.test(trimmed)&&!hasDialogueWrapper;
  const sentenceStripped=trimmed.replace(/[」』”'"]$/,"");
  const hasSentenceEnd=/[。！？!?…]$/u.test(sentenceStripped)||/[A-Za-z][.!?]$/u.test(sentenceStripped);
  // 完整自然语句：CJK/日文需满足 CJK+假名占比门槛，纯拉丁/欧洲语言以字母结尾标点识别。
  const hasCompleteNaturalSentence=chars.length>=8&&letterRatio>=.55&&((cjkRatio+kanaRatio)>=.45&&/[。！？!?…](?:[」』”'"])?$/u.test(trimmed)||/[A-Za-z][.!?](?:[」』”'"])?$/u.test(trimmed))&&!hasCommandContext;
  return {length:raw.length,nonSpaceLength:chars.length,asciiRatio:count(/[\x00-\x7F]/u)/n,cjkRatio,kanaRatio,letterRatio,digitRatio:count(/\p{N}/u)/n,punctuationRatio:count(/\p{P}/u)/n,hasSentenceEnd,hasDialogueWrapper,hasInlineNaturalQuote,hasCompleteNaturalSentence,hasCommandContext,isShort:chars.length>0&&chars.length<=12,isStandaloneLine:!/[\r\n]/.test(trimmed),containsPathLike:resourceLikeRegex().test(semanticRaw),containsAssignment:/(?:^|\s)[\p{L}_$][\w$.-]*\s*=\s*/u.test(semanticRaw.replace(/\[[^\[\]\r\n]*\]/gu," ")),templateFrequency:stats.templateFrequency.get(normalizeTemplate(trimmed))??0,nextNaturalLanguageRate:stats.nextNaturalLanguageRate.get(trimmed)??0,closedSetStrength:freq>=2?Math.min(1,freq/10):0};
}