import { DIALOGUE_PAIRS, OPEN_TO_CLOSE } from "../config.js";
import { tokenText } from "../lexer.js";
import type { Span, Token } from "../types.js";
export function detectPairBoundaries(text:string,tokens:Token[]):Span[]{
  const out:Span[]=[];const stack:Array<{token:Token;index:number}>=[];let n=0;
  for(let i=0;i<tokens.length;i++){const t=tokens[i]!;
    if(t.kind==="open-bracket")stack.push({token:t,index:i});
    else if(t.kind==="close-bracket"){
      const close=tokenText(text,t);let j=stack.length-1;while(j>=0&&OPEN_TO_CLOSE[tokenText(text,stack[j]!.token)]!==close)j--;
      if(j<0){out.push({id:`B${++n}`,kind:"broken",start:t.start,end:t.end,confidence:1,source:"hard-rule",reason:"未匹配的闭合符号"});continue;}
      const open=stack[j]!.token;stack.splice(j,1);const pair=tokenText(text,open)+close;const kind=DIALOGUE_PAIRS.has(pair)?"quoted-region":"delimiter";
      out.push({id:`P${++n}`,kind,start:open.start,end:t.end,confidence:.9,source:"derived-rule",reason:`成对符号 ${pair}`});
    }
  }
  for(const x of stack)out.push({id:`B${++n}`,kind:"broken",start:x.token.start,end:x.token.end,confidence:1,source:"hard-rule",reason:"未闭合的起始符号"});
  return out;
}
