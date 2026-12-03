import type { Span, Token } from "../types.js";
import { detectCommandSyntax, detectStringSyntax } from "./strings.js";
import { detectMarkupSyntax } from "./markup.js";
import { detectScriptLineSyntax } from "./script-lines.js";
import { applyProjectRules } from "../rules.js";
import type { ProjectRule, Span as KnowledgeSpan } from "../types.js";
import { pathOrResourceNameRegex } from "../resource-patterns.js";
let seq = 0;
const make=(kind:Span["kind"],start:number,end:number,reason:string,confidence=1,boundaryPolicy?:Span["boundaryPolicy"]):Span=>({id:`H${++seq}`,kind,start,end,reason,confidence,source:"hard-rule",...(boundaryPolicy?{boundaryPolicy}:{})});

const NATURAL_QUOTES:Readonly<Record<string,string>>={"「":"」","『":"』","“":"”"};
function naturalQuoteBoundaryPolicy(text:string,start:number):Span["boundaryPolicy"]{
  const lineStart=Math.max(text.lastIndexOf("\n",start-1),text.lastIndexOf("\r",start-1))+1;
  const nl=text.indexOf("\n",start);const cr=text.indexOf("\r",start);
  const candidates=[nl,cr].filter(x=>x>=0);const lineEnd=candidates.length?Math.min(...candidates):text.length;
  const line=text.slice(lineStart,lineEnd);const relative=start-lineStart;const before=line.slice(0,relative);
  const trimmed=line.trim();
  const structural=/^[@#$\\][A-Za-z_]/u.test(trimmed)||/(?:^|\s)[\p{L}_$][\w$.-]*\s*=\s*$/u.test(before);
  if(structural)return "SPLIT";
  const first=[...trimmed][0]||"";const close=NATURAL_QUOTES[first];
  if(close&&trimmed.endsWith(close))return "WRAP_SEMANTIC_UNIT";
  return "PRESERVE_INLINE";
}

const INLINE_COMMENT_QUOTES:Readonly<Record<string,string>>={"\"":"\"","'":"'","`":"`","「":"」","『":"』","“":"”"};
/** 定位一行内“命令/赋值结构之后”的行内分号注释起点；行首分号由既有 pattern 单独处理。 */
function findInlineCommentStart(line:string):number{
  const structural=/^[@#$\\]/.test(line.trimStart())||/[\p{L}_$][\w$.-]*\s*=\s*/u.test(line);
  if(!structural)return -1;
  let close="";
  for(let i=0;i<line.length;i++){
    const ch=line[i]!;
    if(close){if(ch==="\\"){i++;continue;}if(ch===close)close="";continue;}
    if(INLINE_COMMENT_QUOTES[ch]){close=INLINE_COMMENT_QUOTES[ch]!;continue;}
    if(ch===";"&&i>0&&/[ \t　]/.test(line[i-1]!))return i;
  }
  return -1;
}
/** 行内分号注释会使整行失去可翻译性，因此按整行输出 comment 硬保护区段。 */
function detectInlineCommentSpans(text:string):Span[]{
  const spans:Span[]=[];const re=/\r\n|\r|\n/g;let lineStart=0;let m:RegExpExecArray|null;
  while((m=re.exec(text))){
    if(findInlineCommentStart(text.slice(lineStart,m.index))>=0)spans.push(make("comment",lineStart,m.index,"行内分号注释（整行视为注释）"));
    lineStart=m.index+m[0].length;
  }
  if(findInlineCommentStart(text.slice(lineStart))>=0)spans.push(make("comment",lineStart,text.length,"行内分号注释（整行视为注释）"));
  return spans;
}

export function detectHardSpans(text:string,tokens:Token[],projectRules:readonly ProjectRule[]=[],knowledgeSpans:readonly KnowledgeSpan[]=[]):Span[]{
  const spans:Span[]=[...detectStringSyntax(text), ...detectCommandSyntax(text), ...detectMarkupSyntax(text), ...detectScriptLineSyntax(text), ...detectInlineCommentSpans(text), ...knowledgeSpans, ...applyProjectRules(text,projectRules)];
  for(const t of tokens) {
    if(t.kind==="escape") spans.push(make("escape",t.start,t.end,"反斜杠转义候选"));
    const raw=text.slice(t.start,t.end);
    if(/[「」『』“”]/u.test(raw)) spans.push(make("delimiter",t.start,t.end,"自然语言引号（保留字符，不默认切断语义）",1,naturalQuoteBoundaryPolicy(text,t.start)));
    else if(/[【】]/u.test(raw)) spans.push(make("delimiter",t.start,t.end,"结构包装定界符",1,"SPLIT"));
  }
  const patterns: Array<[Span["kind"],RegExp,string]> = [
    ["variable",/\$\{[^{}\r\n]+\}|%[A-Za-z_][\w.-]*%|\{[A-Za-z_][\w.-]*(?::[^{}]+)?\}/gu,"变量/占位符"],
    ["format-code",/\\[nrtbfv0]|\\x[0-9A-Fa-f]{2}|\\u[0-9A-Fa-f]{4}|#[0-9A-Fa-f]{6,8}\b/gu,"格式或转义代码"],
    ["path",pathOrResourceNameRegex(),"路径或资源名"],
    ["comment",/^[ \t　]*;(?!※■[0-9])[^\r\n]*/gmu,"分号行注释/场景标记"],
    ["comment",/\/\/[^\r\n]*|\/\*[\s\S]*?\*\//gu,"注释"],
  ];
  for(const [kind,re,reason] of patterns){ re.lastIndex=0; for(const m of text.matchAll(re)){const start=m.index!;spans.push(make(kind,start,start+m[0].length,reason));} }
  return resolveHardSpanOverlaps(spans);
}

export function resolveHardSpanOverlaps(spans:Span[]):Span[]{
  const priority:Record<Span["kind"],number>={comment:100,markup:90,variable:80,"format-code":75,escape:70,path:60,delimiter:30,"attribute-key":30,operator:20,parameter:65,"quoted-region":10,broken:110};
  // Explicit knowledge/project rules are more specific than generic lexical
  // matches (for example [dialogue] must not be swallowed as generic markup).
  // Auto-discovered parameterized templates are the reverse: they are inferred
  // from local structure and must never override the explicit structural spans
  // (attribute keys, operators, label heads) already recognised by hard rules.
  const rank=(span:Span)=>priority[span.kind]+(span.source==="derived-rule"?120:span.source==="auto-derived"?-1000:0);
  const sorted=[...spans].sort((a,b)=>rank(b)-rank(a)||a.start-b.start||b.end-a.end);
  const accepted:Span[]=[];
  for(const s of sorted){
    let pieces:Array<[number,number]>=[[s.start,s.end]];
    // Auto-discovered templates only fill gaps: carve them around authoritative
    // spans instead of letting them erase structure. Authoritative spans that lose
    // a priority conflict are dropped whole so no meaningless fragments survive.
    for(const a of accepted){
      if(Math.max(a.start,s.start)>=Math.min(a.end,s.end))continue;
      if(s.source!=="auto-derived"){pieces=[];break;}
      const next:Array<[number,number]>=[];
      for(const [ps,pe] of pieces){
        const os=Math.max(ps,a.start),oe=Math.min(pe,a.end);
        if(os>=oe){next.push([ps,pe]);continue;}
        if(ps<os)next.push([ps,os]);
        if(oe<pe)next.push([oe,pe]);
      }
      pieces=next;
      if(!pieces.length)break;
    }
    for(const [ps,pe] of pieces)if(pe>ps)accepted.push({...s,id:pieces.length>1?`${s.id}#${ps}`:s.id,start:ps,end:pe});
  }
  return accepted.sort((a,b)=>a.start-b.start||a.end-b.end);
}