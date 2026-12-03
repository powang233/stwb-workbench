import type { Span } from "../types.js";
let seq=0;
const make=(kind:Span["kind"],start:number,end:number,reason:string):Span=>({id:`M${++seq}`,kind,start,end,confidence:1,source:"hard-rule",reason});

/**
 * Protects markup syntax but deliberately leaves quoted attribute values exposed.
 * It is conservative: malformed tags become one BROKEN protected span.
 */
export function detectMarkupSyntax(text:string):Span[]{
  const out:Span[]=[];
  let i=0;
  while(i<text.length){
    if(text.startsWith("<!--",i)){
      const end=text.indexOf("-->",i+4);
      out.push(make(end<0?"broken":"comment",i,end<0?text.length:end+3,end<0?"未闭合标记注释":"标记注释"));
      i=end<0?text.length:end+3; continue;
    }
    if(text[i]!=="<"||!/[/!A-Za-z]/u.test(text[i+1]??"")){i++;continue;}
    const start=i; let quote:string|undefined; i++;
    while(i<text.length){
      const ch=text[i]!;
      if(quote){
        if(ch==="\\"){i+=Math.min(2,text.length-i);continue;}
        if(ch===quote)quote=undefined;
      }else if(ch==='"'||ch==="'")quote=ch;
      else if(ch===">")break;
      if(ch==="\r"||ch==="\n")break;
      i++;
    }
    if(i>=text.length||text[i]!==">"){out.push(make("broken",start,i,"未闭合标记"));continue;}
    const end=i+1; const raw=text.slice(start,end);
    // Closing/declaration tags contain no user-facing attribute values in V1.
    if(/^<\s*[!/]/u.test(raw)){out.push(make("markup",start,end,"闭合或声明标记"));i=end;continue;}
    out.push(make("markup",start,start+1,"标记起始符"));
    const name=/^<\s*([A-Za-z][\w:.-]*)/u.exec(raw);
    if(!name){out.push(make("broken",start,end,"无法识别标记名"));i=end;continue;}
    const nameAt=start+raw.indexOf(name[1]!);
    out.push(make("markup",nameAt,nameAt+name[1]!.length,"标记名"));
    const tailStart=nameAt+name[1]!.length;
    const tail=text.slice(tailStart,end-1);
    const attr=/([A-Za-z_:][\w:.-]*)(\s*)(=)(\s*)(["'])/gu;
    for(const m of tail.matchAll(attr)){
      const base=tailStart+m.index!;
      out.push(make("attribute-key",base,base+m[1]!.length,"标记属性键"));
      const eq=base+m[1]!.length+m[2]!.length;
      out.push(make("operator",eq,eq+1,"标记属性赋值符"));
      const q=eq+1+m[4]!.length;
      out.push(make("delimiter",q,q+1,"属性值起始引号"));
      let close=q+1;
      while(close<end-1){
        if(text[close]===m[5]&&text[close-1]!=="\\")break;
        close++;
      }
      if(close<end-1)out.push(make("delimiter",close,close+1,"属性值结束引号"));
    }
    const closeStart=text[end-2]==="/"?end-2:end-1;
    out.push(make("markup",closeStart,end,"标记结束符"));
    i=end;
  }
  return out;
}
