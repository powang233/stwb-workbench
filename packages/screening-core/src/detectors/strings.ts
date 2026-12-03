import type { Span } from "../types.js";
let seq=0;
const span=(kind:Span["kind"],start:number,end:number,reason:string):Span=>({id:`Q${++seq}`,kind,start,end,confidence:1,source:"hard-rule",reason});

/**
 * Finds ASCII string delimiters without treating their content as protected.
 * Backslash parity is respected, and doubled quotes inside a quoted string are skipped.
 */
export function detectStringSyntax(text:string):Span[]{
  const out:Span[]=[];
  let quote:string|undefined; let open=-1; let i=0;
  while(i<text.length){
    const ch=text[i]!;
    if(!quote){
      if(ch==='"'||ch==="'"||ch==='`'){quote=ch;open=i;out.push(span("delimiter",i,i+1,"字符串起始定界符"));}
      i++; continue;
    }
    if(ch==='\\'){
      let count=1; while(text[i+count]==='\\')count++;
      i+=count;
      if(count%2===1&&i<text.length)i++;
      continue;
    }
    if(ch===quote){
      if(text[i+1]===quote){out.push(span("escape",i,i+2,"双写引号转义"));i+=2;continue;}
      out.push(span("delimiter",i,i+1,"字符串结束定界符"));quote=undefined;open=-1;i++;continue;
    }
    i++;
  }
  if(quote&&open>=0)out.push({id:`Q${++seq}`,kind:"broken",start:open,end:text.length,confidence:1,source:"hard-rule",reason:"未闭合字符串"});
  return out;
}

/** Protects command heads, attribute keys and assignment operators while exposing values. */
export function detectCommandSyntax(text:string):Span[]{
  const out:Span[]=[];
  const line=/^([ \t]*)([*@#$\\][A-Za-z_][\w.-]*)/gmu;
  for(const m of text.matchAll(line)){const start=m.index!+m[1]!.length;out.push(span("operator",start,start+m[2]!.length,"行首命令头"));}
  const attr=/\b([A-Za-z_][\w.-]*)(\s*)(=)(?=\s*["'`])/gu;
  for(const m of text.matchAll(attr)){const base=m.index!;out.push(span("attribute-key",base,base+m[1]!.length,"属性键"));const eq=base+m[1]!.length+m[2]!.length;out.push(span("operator",eq,eq+1,"赋值运算符"));}
  return out;
}