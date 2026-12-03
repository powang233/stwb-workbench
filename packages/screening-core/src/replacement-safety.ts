import type { TranslationUnit } from "./types.js";

export interface ReplacementSafetyIssue {code:string;message:string;}
const SCRIPT_QUOTES=new Set(['"',"'",'`']);
function hasUnescaped(text:string,quote:string):boolean{
  for(let i=0;i<text.length;i++)if(text[i]===quote){let slashes=0;for(let j=i-1;j>=0&&text[j]==='\\';j--)slashes++;if(slashes%2===0)return true;}
  return false;
}
export function inferContainerQuote(unit:TranslationUnit):string|undefined{
  const left=unit.leftContext.slice(-1),right=unit.rightContext.slice(0,1);
  return left===right&&SCRIPT_QUOTES.has(left)?left:undefined;
}
export function validateReplacementSafety(unit:TranslationUnit,target:string):ReplacementSafetyIssue[]{
  const issues:ReplacementSafetyIssue[]=[];
  const quote=inferContainerQuote(unit);
  if(quote&&hasUnescaped(target,quote))issues.push({code:"UNESCAPED_CONTAINER_QUOTE",message:`译文包含未转义的外层引号 ${quote}`});
  const sourceHasLineBreak=/[\r\n]/u.test(unit.source),targetHasLineBreak=/[\r\n]/u.test(target);
  if(!sourceHasLineBreak&&targetHasLineBreak)issues.push({code:"NEWLINE_IN_SINGLE_LINE_UNIT",message:"单行翻译单元中新增了真实换行"});
  if(/\u0000/u.test(target))issues.push({code:"NUL_CHARACTER",message:"译文包含 NUL 字符"});
  return issues;
}
