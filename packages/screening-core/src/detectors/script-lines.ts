import type { Span } from "../types.js";
let seq=0;
const make=(kind:Span["kind"],start:number,end:number,reason:string):Span=>({id:`L${++seq}`,kind,start,end,confidence:1,source:"hard-rule",reason});
/** 行首方括号块的长度（含括号）；非行首、跨行或未闭合时返回 -1。 */
function leadingBracketEnd(body:string):number{
  if(body[0]!=="[")return -1;
  let depth=0;
  for(let i=0;i<body.length;i++){const ch=body[i]!;
    if(ch==="\r"||ch==="\n")return -1;
    if(ch==="[")depth++;
    else if(ch==="]"){depth--;if(depth===0)return i+1;}
  }
  return -1;
}
/** Engine-agnostic line syntax only. Command meaning belongs to knowledge packs. */
export function detectScriptLineSyntax(text:string):Span[]{
  const out:Span[]=[];let lineStart=0;const lines=text.split(/(\r\n|\r|\n)/);
  for(let i=0;i<lines.length;i+=2){const raw=lines[i]??"";const leading=/^[ \t]*/u.exec(raw)![0].length;const body=raw.slice(leading);const base=lineStart+leading;
    const combined=/^(\*#[A-Za-z_][\w.-]*)/u.exec(body);if(combined)out.push(make("operator",base,base+combined[1]!.length,"组合前缀命令头"));
    const label=/^(\*[A-Za-z_][\w.-]*\|)/u.exec(body);if(label)out.push(make("operator",base,base+label[1]!.length,"标签形状"));
    // A bare `*` at line start marks a scenario label/annotation: label names,
    // coordinates, textbox configuration and decorative separators. The whole
    // line is engine metadata, never translatable prose, so protect it as one
    // unit. A `*` immediately followed by a `,`/`:` is a punctuation-led
    // positional command (`*,map504b,800` → `*,{IDENT},{NUMBER}`) and must
    // reach UNKNOWN review instead of being swallowed as a label.
    if(/^\*(?!#)(?![,:])/u.test(body))out.push(make("operator",base,base+body.length,"星号标签/标注行"));
    // A whole line that is only a comma-separated list of ASCII code tokens
    // (coordinates, indices, identifiers) is data, not prose.
    if(/^,?[A-Za-z0-9_.+-]+(?:,[A-Za-z0-9_.+-]+)+,?$/u.test(body)&&/[0-9]/u.test(body))out.push(make("operator",base,base+body.length,"逗号分隔参数/坐标行"));
    // A whole line of numeric/coordinate tokens (digits, commas, dots, pipes,
    // signs, separators) is positional data, never prose.
    if(/^[\d.,\s|+-]+$/u.test(body)&&/[0-9]/u.test(body))out.push(make("operator",base,base+body.length,"纯数值/坐标行"));
    // A lowercase ASCII resource identifier ending in digits (voice/portrait/map
    // ids) is engine data.
    if(/^[a-z]{2,8}\d{2,8}$/u.test(body))out.push(make("operator",base,base+body.length,"资源标识符行"));
    // A bare lowercase ASCII word on its own line (no spaces/digits/punctuation) is
    // a resource or state label, not prose. Dialogue and UI text carry quotes, case,
    // or punctuation; an unadorned all-lowercase token is an engine identifier.
    if(/^[a-z]{4,12}$/u.test(body))out.push(make("operator",base,base+body.length,"小写ASCII标识符行"));
    // `identifier <index>` (menu/chapter/layer indices) is navigational metadata,
    // not prose.
    if(/^[a-z][a-z0-9_]{0,14} \d+$/u.test(body))out.push(make("operator",base,base+body.length,"标识符序号索引行"));
    // A lowercase command word followed by a comma-separated ASCII parameter list
    // (an unprefixed engine command) is a command.
    if(/^[a-z][a-z0-9_]{0,15} +[A-Za-z0-9_.+-]+(?:,[A-Za-z0-9_.+-]+)+$/u.test(body)&&/[0-9]/u.test(body))out.push(make("operator",base,base+body.length,"无前缀命令参数行"));
    // `#name,resourceid` — a character/voice registration mapping a display name
    // to an ASCII resource identifier. Structural, not prose.
    if(/^#[^\s,，]+,[A-Za-z0-9_]{2,}$/u.test(body))out.push(make("operator",base,base+body.length,"井号名称资源定义行"));
    // A CJK label followed by a full-width colon and a numeric value is an editor
    // annotation, not displayable prose.
    if(/^\p{Script=Han}+：[\d,.\s-]+$/u.test(body))out.push(make("operator",base,base+body.length,"中文标注行"));
    // `※` followed by alphanumerics only (full/half width) is an annotation tag.
    if(/^※[A-Za-z0-9Ａ-Ｚａ-ｚ０-９_]+$/u.test(body))out.push(make("operator",base,base+body.length,"注记标注行"));
    const bracketEnd=leadingBracketEnd(body);if(bracketEnd>0)out.push(make("markup",base,base+bracketEnd,"方括号指令块"));
    lineStart+=raw.length+(lines[i+1]?.length??0);
  }return out;
}