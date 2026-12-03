import { OPEN_TO_CLOSE } from "./config.js";
import type { Token, TokenKind } from "./types.js";
const closing=new Set(Object.values(OPEN_TO_CLOSE));
const quotes=new Set(['"',"'","`","“","”","‘","’","「","」","『","』"]);
const operators=["===","!==","=>","==","!=","<=",">=","+=","-=","*=","/=","&&","||","::","->","=",":",";",",","."];
const idStart=/[\p{L}_$]/u,idContinue=/[\p{L}\p{N}\p{M}_$-]/u,languageChar=/[\p{L}\p{M}]/u;
export const tokenText=(text:string,token:Token)=>text.slice(token.start,token.end);
export function lexLosslessly(text:string,verify=false):Token[]{
  const out:Token[]=[];let i=0;const push=(kind:TokenKind,start:number,end:number)=>out.push({kind,start,end});
  while(i<text.length){const s=i,ch=text[i]!;
    if(ch==="\r"||ch==="\n"){if(ch==="\r"&&text[i+1]==="\n")i+=2;else i++;push("newline",s,i);continue;}
    if(/\s/u.test(ch)){i++;while(i<text.length&&/\s/u.test(text[i]!)&&text[i]!=="\r"&&text[i]!=="\n")i++;push("whitespace",s,i);continue;}
    if(ch==="\\"){i++;if(i<text.length){const n=text[i]!;i++;if(n==="u")while(i<Math.min(text.length,s+6)&&/[0-9a-f]/i.test(text[i]!))i++;else if(n==="x")while(i<Math.min(text.length,s+4)&&/[0-9a-f]/i.test(text[i]!))i++;}push("escape",s,i);continue;}
    if(quotes.has(ch)){i++;push("quote",s,i);continue;}
    if(Object.hasOwn(OPEN_TO_CLOSE,ch)){i++;push("open-bracket",s,i);continue;}
    if(closing.has(ch)){i++;push("close-bracket",s,i);continue;}
    const op=operators.find(x=>text.startsWith(x,i));if(op){i+=op.length;push("operator",s,i);continue;}
    if(/\d/u.test(ch)){i++;while(i<text.length&&/[\dA-Fa-f_xX.]/u.test(text[i]!))i++;push("number",s,i);continue;}
    if(idStart.test(ch)){i++;while(i<text.length&&idContinue.test(text[i]!))i++;push("identifier",s,i);continue;}
    if(languageChar.test(ch)){i++;while(i<text.length&&languageChar.test(text[i]!))i++;push("language-text",s,i);continue;}
    i++;push("symbol",s,i);
  }
  if(verify){if(out[0]?.start!==0||out.at(-1)?.end!==text.length)throw new Error("Lexer coverage invariant failed");for(let n=1;n<out.length;n++)if(out[n-1]!.end!==out[n]!.start)throw new Error(`Lexer gap at ${n}`);}
  return out;
}
