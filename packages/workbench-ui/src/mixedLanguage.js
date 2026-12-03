const SCRIPT_RULES=[
  ["ja",/[\u3040-\u30ff]/u],["ko",/[\uac00-\ud7af]/u],["ar",/[\u0600-\u06ff]/u],["ru",/[\u0400-\u04ff]/u],["zh",/[\u3400-\u9fff]/u],["latin",/[A-Za-zÀ-ÖØ-öø-ÿ]/u]
];
export const MIXED_LANGUAGE_POLICIES=[
  {code:"translate-all",name:"全部翻译"},
  {code:"preserve-foreign-quotes",name:"保留外语引用原文"},
  {code:"translate-foreign-quotes",name:"外语引用也翻译"},
  {code:"review-foreign-quotes",name:"外语引用转人工复核"}
];
export function detectScriptLanguages(text=""){const counts={};for(const ch of text)for(const [code,re] of SCRIPT_RULES)if(re.test(ch)){counts[code]=(counts[code]||0)+1;break;}return Object.entries(counts).sort((a,b)=>b[1]-a[1]).map(([language,count])=>({language,count}));}
export function findQuotedForeignSpans(text="",sourceLanguage="auto"){const pairs=[["“","”"],["‘","’"],["「","」"],["『","』"],["\"","\""],["'","'"]],spans=[];for(const [open,close] of pairs){let from=0;while(from<text.length){const start=text.indexOf(open,from);if(start<0)break;const end=text.indexOf(close,start+open.length);if(end<0)break;const value=text.slice(start+open.length,end),profile=detectScriptLanguages(value),dominant=profile[0]?.language||null;const expected=sourceLanguage.startsWith("zh")?"zh":sourceLanguage;if(dominant&&sourceLanguage!=="auto"&&dominant!==expected)spans.push({start,end:end+close.length,text:text.slice(start,end+close.length),dominantLanguage:dominant});from=end+close.length;}}return spans.sort((a,b)=>a.start-b.start);}
export function mixedLanguageProfile(text="",sourceLanguage="auto",policy="preserve-foreign-quotes"){const scripts=detectScriptLanguages(text),foreignQuotes=findQuotedForeignSpans(text,sourceLanguage);return {scripts,foreignQuotes,mixed:scripts.length>1,policy,requiresReview:policy==="review-foreign-quotes"&&foreignQuotes.length>0};}
export function mixedLanguageInstruction(policy="preserve-foreign-quotes"){return policy==="translate-all"?"翻译文本中的所有自然语言内容。":policy==="translate-foreign-quotes"?"外语引用也是正文的一部分，翻译为目标语言并保留引号。":policy==="review-foreign-quotes"?"检测到与主源语言不同的引用时不要擅自改写，原样保留并在结果元数据中标记 mixedLanguageReview。":"与主源语言不同且位于引号内的引用、书名、歌词、外语台词默认原样保留；只翻译引用之外的源语言正文，并保持引号与位置不变。";}
export function validateMixedLanguageTranslation(source="",target="",sourceLanguage="auto",policy="preserve-foreign-quotes"){
  const profile=mixedLanguageProfile(source,sourceLanguage,policy),violations=[];
  if(policy==="preserve-foreign-quotes"||policy==="review-foreign-quotes"){
    for(const quote of profile.foreignQuotes)if(!String(target).includes(quote.text))violations.push({code:"FOREIGN_QUOTE_CHANGED",sourceText:quote.text,dominantLanguage:quote.dominantLanguage,message:`外语引用未原样保留: ${quote.text}`});
  }
  return {ok:violations.length===0,violations,profile,requiresReview:profile.requiresReview||violations.length>0};
}

export function mixedLanguageSpanKey(unitId,span){return `${unitId}:${span.start}:${span.end}:${span.dominantLanguage||"unknown"}`;}
export function applyMixedLanguageOverrides(profile,unitId,overrides={}){const foreignQuotes=(profile.foreignQuotes||[]).map(span=>{const key=mixedLanguageSpanKey(unitId,span),decision=overrides[key]?.decision||null;return {...span,key,decision,effectivePolicy:decision==="TRANSLATE"?"translate-foreign-quotes":decision==="PRESERVE"?"preserve-foreign-quotes":decision==="REVIEW"?"review-foreign-quotes":profile.policy};});return {...profile,foreignQuotes,requiresReview:foreignQuotes.some(span=>span.effectivePolicy==="review-foreign-quotes")};}
export function validateMixedLanguageTranslationWithOverrides(source="",target="",sourceLanguage="auto",policy="preserve-foreign-quotes",unitId="",overrides={}){const base=mixedLanguageProfile(source,sourceLanguage,policy),profile=applyMixedLanguageOverrides(base,unitId,overrides),violations=[];for(const quote of profile.foreignQuotes){if(quote.effectivePolicy==="preserve-foreign-quotes"||quote.effectivePolicy==="review-foreign-quotes")if(!String(target).includes(quote.text))violations.push({code:"FOREIGN_QUOTE_CHANGED",spanKey:quote.key,sourceText:quote.text,dominantLanguage:quote.dominantLanguage,message:`外语引用未原样保留: ${quote.text}`});}return {ok:violations.length===0,violations,profile,requiresReview:profile.requiresReview||violations.length>0};}

export function detectPrimarySourceLanguage(text="",declared="auto"){
  const scripts=detectScriptLanguages(text),total=scripts.reduce((sum,item)=>sum+item.count,0),top=scripts[0]||{language:null,count:0};
  const scriptToLanguage={ja:"ja",ko:"ko",ar:"ar",ru:"ru",zh:"zh",latin:"und-Latn"};
  const detected=scriptToLanguage[top.language]||null,confidence=total?top.count/total:0;
  const normalizedDeclared=declared&&declared.startsWith("zh")?"zh":declared;
  const mismatch=declared!=="auto"&&detected&&detected!=="und-Latn"&&normalizedDeclared!==detected;
  return {declaredLanguage:declared,detectedLanguage:detected,confidence,scripts,mismatch,ambiguous:scripts.length>1&&confidence<0.8};
}
export function sourceLanguageValidation(text="",declared="auto",options={}){
  const profile=detectPrimarySourceLanguage(text,declared),minimumConfidence=options.minimumConfidence??0.6,violations=[];
  if(profile.mismatch&&profile.confidence>=minimumConfidence)violations.push({code:"SOURCE_LANGUAGE_MISMATCH",message:`声明源语言 ${declared} 与检测语言 ${profile.detectedLanguage} 不一致`,confidence:profile.confidence});
  if(declared==="auto"&&!profile.detectedLanguage)violations.push({code:"SOURCE_LANGUAGE_UNDETECTED",message:"无法可靠检测源语言",confidence:profile.confidence});
  return {ok:violations.length===0,violations,profile,requiresReview:violations.length>0||profile.ambiguous};
}

export function aggregateSourceLanguageProfile(units=[]){const totals={},unitProfiles=[];for(const unit of units){const profile=detectPrimarySourceLanguage(unit.source||unit.text||"","auto");unitProfiles.push({unitId:unit.id||unit.unitId,profile});if(profile.detectedLanguage)totals[profile.detectedLanguage]=(totals[profile.detectedLanguage]||0)+Math.max(1,(unit.source||unit.text||"").length)*Math.max(.1,profile.confidence);}const ranking=Object.entries(totals).sort((a,b)=>b[1]-a[1]),sum=ranking.reduce((n,[,v])=>n+v,0),primaryLanguage=ranking[0]?.[0]||null,confidence=sum&&ranking[0]?ranking[0][1]/sum:0;return {primaryLanguage,confidence,distribution:Object.fromEntries(ranking.map(([k,v])=>[k,sum?v/sum:0])),mixedProject:ranking.length>1&&confidence<.9,unitProfiles};}
export function recommendProjectSourceLanguage(units=[],declared="auto"){const profile=aggregateSourceLanguageProfile(units),recommendation=declared==="auto"?(profile.mixedProject?"auto":profile.primaryLanguage||"auto"):declared;return {declared,recommendation,profile,warning:declared!=="auto"&&profile.primaryLanguage&&declared!==profile.primaryLanguage&&!(declared.startsWith("zh")&&profile.primaryLanguage==="zh")?`项目声明为 ${declared}，但样本主语言更接近 ${profile.primaryLanguage}`:null};}