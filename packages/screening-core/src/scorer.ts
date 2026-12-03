import type { Classification, EntityRole, FeatureVector, Segment, TextRole } from "./types.js";
import {isPunctuationOnly} from "./punctuation-policy.js";
const clamp=(x:number)=>Math.max(0,Math.min(100,x));

export function classifySegment(segment:Segment,f:FeatureVector):Classification{
  if(segment.hardSpan){
    return {label:"PROTECTED",scores:{PROTECTED:100,ENTITY:0,TEXT:0,UNKNOWN:0},confidence:1,margin:1,ambiguity:0,reviewRecommended:false,reasons:[segment.hardSpan.reason],policy:"PROTECT"};
  }
  const s={PROTECTED:0,ENTITY:0,TEXT:0,UNKNOWN:10};
  const reasons:string[]=[];
  const t=segment.raw.trim();
  if(!t)return {label:"PROTECTED",scores:{PROTECTED:100,ENTITY:0,TEXT:0,UNKNOWN:0},confidence:1,margin:1,ambiguity:0,reviewRecommended:false,reasons:["空白或换行必须原样保留"],policy:"PROTECT"};
  if(isPunctuationOnly(t))return {label:"PROTECTED",scores:{PROTECTED:100,ENTITY:0,TEXT:0,UNKNOWN:0},confidence:1,margin:1,ambiguity:0,reviewRecommended:false,reasons:["纯标点或符号必须原样保留"],policy:"PROTECT"};
  if(/^;(?!※■[0-9])/u.test(t))return {label:"PROTECTED",scores:{PROTECTED:100,ENTITY:0,TEXT:0,UNKNOWN:0},confidence:1,margin:1,ambiguity:0,reviewRecommended:false,reasons:["分号行属于脚本注释或场景标记"],policy:"PROTECT"};

  const isNumericOnly=/^[\d.,\s|+-]+$/u.test(t)&&/[0-9]/u.test(t);
  const entitySlot=segment.semanticHint==="SPEAKER"||segment.semanticHint==="TERM";
  const textSlot=segment.semanticHint==="DIALOGUE"||segment.semanticHint==="TEXT";
  // A segment that is nothing but digits/separators is a positional parameter, never
  // a speaker name or a term, even when a command template tagged the slot as such.
  if(segment.semanticHint==="SPEAKER"&&!isNumericOnly){s.ENTITY+=70;reasons.push("人物属性或人物包裹槽");}
  if(segment.semanticHint==="TERM"&&!isNumericOnly){s.ENTITY+=55;reasons.push("术语属性槽");}
  if(segment.semanticHint==="DIALOGUE"){s.TEXT+=70;reasons.push("对话属性或对话包裹槽");}
  if(segment.semanticHint==="TEXT"){s.TEXT+=50;reasons.push("明确文本属性槽");}
  if(f.containsAssignment){s.PROTECTED+=40;reasons.push("包含键值/赋值结构");}
  if(f.containsPathLike){s.PROTECTED+=40;reasons.push("包含路径或资源特征");}
  if(/^[@#$\\][A-Za-z_][\w.-]*(?:\s+\S+)*$/.test(t)){s.PROTECTED+=45;reasons.push("行首固定命令前缀");}
  if(f.templateFrequency>=3&&f.asciiRatio>.75){s.PROTECTED+=25;reasons.push("高频ASCII模板");}
  if(f.hasDialogueWrapper){s.TEXT+=55;reasons.push("对话引号包裹");}
  // Generic speaker-prefix dialogue evidence. Engine-specific forms belong in KnowledgePack.
  if(/^[^\r\n「『“]{1,32}[「『“].+[」』”](?:\s*\[[A-Za-z][^\]\r\n]*\])*$/u.test(t)){s.TEXT+=35;reasons.push("人物前缀自然引号对话行");}
  // Free-prose signals are suppressed inside entity slots: a name/term slot holds
  // an entity even when it carries sentence-looking punctuation (e.g. "エレオノーラ/？？？").
  const freeProse=!entitySlot;
  if(freeProse&&f.hasCompleteNaturalSentence){s.TEXT+=28;s.UNKNOWN=Math.max(0,s.UNKNOWN-4);reasons.push("完整日文/CJK自然语言句");}
  if(freeProse&&f.hasInlineNaturalQuote&&!f.hasCommandContext){s.TEXT+=18;reasons.push("自然语言内部引用与上下文连续");}
  const japaneseContinuation=freeProse&&(f.cjkRatio+f.kanaRatio)>=.55&&f.nonSpaceLength>=10&&/[ぁ-んァ-ヶ一-龯ー](?:が|を|に|へ|と|で|は|も|の|や|か|から|まで|ので|のに|けど|なら|ものが|ものを)$/u.test(t.replace(/[、，]$/u,""));
  // A short fragment is only prose when it shows grammatical structure: terminal
  // punctuation, quotes, a dash/parenthetical continuation, a clause-ending particle,
  // or kana mixed with ideographs (Japanese particles and inflections are kana). A bare
  // ideograph compound or a lone kana particle is a label/term and must stay uncertain.
  const hasKana=/[\p{Script=Hiragana}\p{Script=Katakana}]/u.test(t);
  const hasHan=/[\p{Script=Han}]/u.test(t);
  const proseStructured=f.nonSpaceLength>=14||f.hasSentenceEnd||f.hasDialogueWrapper||f.hasInlineNaturalQuote||!!japaneseContinuation||/\[――\]/u.test(t)||/^（[^（）\r\n]*）$/u.test(t)||(hasKana&&hasHan);
  if(freeProse&&f.letterRatio>.55&&proseStructured){s.TEXT+=22;reasons.push("自然语言字符占比较高");}
  if(freeProse&&(f.cjkRatio+f.kanaRatio)>=.4&&f.letterRatio>=.5&&!f.containsAssignment&&!f.containsPathLike&&proseStructured){s.TEXT+=12;reasons.push("CJK/日文内容片段");}
  const commandLead=["@","#","$",String.fromCharCode(92)].includes(t[0]??"");
  const naturalLongLine=freeProse&&!f.isShort&&f.nonSpaceLength>=14&&f.letterRatio>=.55&&(f.cjkRatio+f.kanaRatio)>=.45&&!f.containsAssignment&&!f.containsPathLike&&!commandLead;
  if(naturalLongLine){s.TEXT+=24;reasons.push("较长的自然语言片段");}
  if(japaneseContinuation){s.TEXT+=18;reasons.push("日文句中续行或从句结尾");}
  if(freeProse&&f.hasSentenceEnd){s.TEXT+=25;reasons.push("具有句末标点");}
  if(freeProse&&f.isShort&&f.hasSentenceEnd&&(f.cjkRatio+f.kanaRatio)>=.2&&f.letterRatio>=.2){s.TEXT+=22;reasons.push("短句末自然语句");}
  if(freeProse&&/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(t)&&/\[――\]/u.test(t)){s.TEXT+=30;reasons.push("叙述破折号续行");}
  // A full-width parenthetical holding kana/CJK is an inner-monologue fragment (e.g.
  // "（だが、天使……か）"), not an entity or a structural label.
  if(freeProse&&/^（[^（）\r\n]*）$/u.test(t)&&/[\p{Script=Hiragana}\p{Script=Katakana}]/u.test(t)){s.TEXT+=30;reasons.push("括号内心独白");}
  // A fragment made only of digits and numeric separators (commas/dots/signs) with no
  // letters is positional data left over from a command parameter list, never prose.
  if(isNumericOnly){s.PROTECTED+=40;reasons.push("纯数值片段/坐标");}
  // Short-value entity heuristics never apply to dialogue-wrapped text, explicit text
  // slots, Japanese clause continuations, or narration dash continuations.
  const shortEntityCandidate=f.isShort&&!f.hasSentenceEnd&&!f.hasDialogueWrapper&&!textSlot&&!japaneseContinuation&&!/\[――\]/u.test(t);
  if(shortEntityCandidate&&f.nextNaturalLanguageRate>=.7){s.ENTITY+=45;reasons.push("高概率位于自然语言之前");}
  if(shortEntityCandidate&&f.closedSetStrength>=.2){s.ENTITY+=20;reasons.push("高频短值/封闭集合候选");}
  if(f.digitRatio>.45){s.PROTECTED+=20;s.TEXT-=10;reasons.push("数字参数比例高");}

  for(const k of Object.keys(s) as (keyof typeof s)[])s[k]=clamp(s[k]);
  const ranked=(Object.entries(s) as Array<[keyof typeof s,number]>).sort((a,b)=>b[1]-a[1]);
  const best=ranked[0]; const second=ranked[1];
  if(!best||!second)throw new Error("score invariant");
  const margin=Math.max(0,Math.min(1,(best[1]-second[1])/100));
  const ambiguity=Number((1-margin).toFixed(3));
  const confidence=Math.max(0,Math.min(1,.55*(best[1]/100)+.45*margin));
  let label=best[0];
  if(best[1]<28||best[1]-second[1]<8)label="UNKNOWN";
  const policy=label==="PROTECTED"?"PROTECT":label==="ENTITY"?"TRANSLATE_ENTITY":label==="TEXT"?"TRANSLATE_TEXT":"KEEP";
  const entityRole:EntityRole=segment.semanticHint==="SPEAKER"||(!f.hasSentenceEnd&&f.nextNaturalLanguageRate>=.7)?"SPEAKER":"TERM";
  const textRole:TextRole=segment.semanticHint==="DIALOGUE"||f.hasDialogueWrapper?"DIALOGUE":"FREE";
  const reviewRecommended=label==="UNKNOWN"||confidence<.65||margin<.15;
  if(reviewRecommended&&label!=="UNKNOWN")reasons.push("分类分差较小，建议人工复核");
  return {label,scores:s,confidence,margin:Number(margin.toFixed(3)),ambiguity,reviewRecommended,reasons,policy,...(label==="ENTITY"?{entityRole}:{}),...(label==="TEXT"?{textRole}:{})};
}