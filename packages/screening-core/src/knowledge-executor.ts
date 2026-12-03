import type { KnowledgePack, SemanticRange, Span } from "./types.js";
import { executeParameterizedTemplate } from "./generic-command.js";
let seq=0;
const make=(kind:Span["kind"],start:number,end:number,reason:string):Span=>({id:`K${++seq}`,kind,start,end,confidence:1,source:"derived-rule",reason});

export interface KnowledgeExecution { spans:Span[]; semanticRanges:SemanticRange[]; evidence:string[]; }


const NATURAL_DIALOGUE_OPEN=new Set(["「","『","“"]);
function unclosedStructuralDelimiter(text:string):boolean{
  const pairs:Array<[string,string]>=[["(",")"],["[","]"],["{","}"]];
  for(const [open,close] of pairs){let depth=0;for(const ch of text){if(ch===open)depth++;else if(ch===close&&depth>0)depth--;}if(depth>0)return true;}
  for(const quote of ['"',"'",'`']){let escaped=false,count=0;for(const ch of text){if(ch===quote&&!escaped)count++;escaped=ch==='\\'&&!escaped;if(ch!=='\\')escaped=false;}if(count%2===1)return true;}
  return false;
}
function explicitContinuationSignal(line:string):boolean{
  return /(?:[,\\]|[=:+\-*/&|])\s*$/u.test(line)||unclosedStructuralDelimiter(line);
}
function structuralContinuationLine(line:string):boolean{
  if(!line.trim())return true;
  if(/^[ \t　]+\S/u.test(line))return true;
  const first=line.trimStart()[0];
  return first!==undefined&&"([{,.:=+\-*/&|".includes(first)&&!NATURAL_DIALOGUE_OPEN.has(first);
}
function executeScenarioContinuationSpans(text:string,pack:KnowledgePack):{spans:Span[];evidence:string[]}{
  if(pack.family!=="scenario"||!pack.commandPrefixes?.length)return {spans:[],evidence:[]};
  const spans:Span[]=[];const evidence:string[]=[];const lines:Array<{raw:string;start:number;end:number;next:number}>=[];
  const re=/.*(?:\r\n|\r|\n|$)/gu;for(const m of text.matchAll(re)){if(!m[0])continue;const full=m[0],raw=full.replace(/(?:\r\n|\r|\n)$/u,"");const start=m.index!;lines.push({raw,start,end:start+raw.length,next:start+full.length});}
  const speakerTokens=new Set((pack.commandTemplates??[]).filter(x=>x.kind==="speaker-dialogue").map(x=>x.token));
  for(let i=0;i<lines.length;i++){
    const line=lines[i]!;const body=line.raw.trimStart();const prefix=pack.commandPrefixes.find(x=>body.startsWith(x));if(!prefix||!explicitContinuationSignal(body))continue;
    const token=/^\S+/u.exec(body)?.[0]??body;if(speakerTokens.has(token))continue;
    let end=line.next,consumed=0,acc=body;
    for(let j=i+1;j<lines.length&&consumed<8&&end-line.start<=4000;j++){
      const next=lines[j]!;if(!structuralContinuationLine(next.raw))break;
      const trimmed=next.raw.trimStart();if(NATURAL_DIALOGUE_OPEN.has(trimmed[0]??""))break;
      end=next.next;consumed++;acc+=`\n${next.raw}`;
      if(next.raw.trim()&&!explicitContinuationSignal(acc))break;
    }
    if(consumed){spans.push(make("parameter",line.end,end,`${pack.id}:跨行命令续行`));evidence.push(`${pack.id}:${token}:multiline-command:${consumed}`);i+=consumed;}
  }
  return {spans,evidence};
}

/** Executes only closed, declarative template kinds. No regex or code comes from packs. */
export function executeKnowledgePacks(text:string,packs:readonly KnowledgePack[]):KnowledgeExecution{
  const spans:Span[]=[];const semanticRanges:SemanticRange[]=[];const evidence:string[]=[];
  for(const pack of packs){const continuation=executeScenarioContinuationSpans(text,pack);spans.push(...continuation.spans);evidence.push(...continuation.evidence);}
  let lineStart=0;const lines=text.split(/(\r\n|\r|\n)/);
  for(let i=0;i<lines.length;i+=2){
    const raw=lines[i]??"";const leading=/^[ \t]*/u.exec(raw)![0].length;const body=raw.slice(leading);const base=lineStart+leading;
    for(const pack of packs)for(const template of pack.commandTemplates??[]){
      if(template.kind==="protect-rest"){
        if(body===template.token||body.startsWith(template.token+" ")||body.startsWith(template.token+"\t")){
          spans.push(make("operator",base,base+template.token.length,`${pack.id}:命令头`));
          if(body.length>template.token.length)spans.push(make("parameter",base+template.token.length,base+body.length,`${pack.id}:命令参数`));
          evidence.push(`${pack.id}:${template.token}:protect-rest`);
        }
      }else if(template.kind==="parameterized"){
        const result=executeParameterizedTemplate(raw,lineStart,template,pack.id,pack.autoDiscovered?"auto-derived":"derived-rule");if(!result)continue;
        spans.push(...result.spans);if(!pack.autoDiscovered)semanticRanges.push(...result.semanticRanges);
        evidence.push(`${pack.id}:${template.token}:parameterized`);
        for(const name of result.unknownParameters)evidence.push(`${pack.id}:${template.token}:unknown-parameter:${name}`);
      }else if(template.kind==="speaker-dialogue"){
        if(!body.startsWith(template.token))continue;
        const after=body.slice(template.token.length);const ws=/^[ \t]+/u.exec(after);if(!ws)continue;
        const valueStart=template.token.length+ws[0].length;const separator=after.indexOf(template.separator,ws[0].length);
        // Narration variant: no speaker separator, the whole argument is dialogue text.
        if(separator<0){
          const textStart=base+valueStart;const textEnd=base+body.length;
          if(textEnd>textStart){
            spans.push(make("operator",base,base+template.token.length,`${pack.id}:旁白命令头`));
            spans.push(make("delimiter",base+template.token.length,textStart,`${pack.id}:参数前空白`));
            semanticRanges.push({start:textStart,end:textEnd,hint:"DIALOGUE",source:`${pack.id}:${template.token}`});
            evidence.push(`${pack.id}:${template.token}:narration`);
          }
          continue;
        }
        const speakerStart=base+valueStart;const speakerEnd=base+template.token.length+separator;
        const separatorEnd=speakerEnd+template.separator.length;
        // A scenario command may put its quoted dialogue on the same line or on
        // the following non-empty line. Treat both layouts as one semantic
        // command, otherwise one-character speaker names have too little local
        // evidence and are lost while longer names may pass by coincidence.
        //
        // The opening quote only counts when nothing but whitespace/newlines
        // sits between the separator and the quote. A quote that belongs to a
        // later command must not hijack this line, otherwise an unquoted
        // dialogue (text running to the end of the line) is silently dropped
        // and forced into manual review.
        const searchEnd=Math.min(text.length,separatorEnd+4000);
        const tail=text.slice(separatorEnd,searchEnd);
        const openRelative=tail.indexOf(template.open);
        const bridge=openRelative>=0?tail.slice(0,openRelative):"";
        const lineBreaks=(bridge.match(/\r\n|\r|\n/gu)??[]).length;
        let openStart=-1;
        if(openRelative>=0&&/^[ \t　\r\n]*$/u.test(bridge)&&lineBreaks<=2)openStart=separatorEnd+openRelative;
        if(openStart>=0){
          const closeStart=text.indexOf(template.close,openStart+template.open.length);
          if(closeStart>=0&&closeStart-openStart<=4000){
            const dialogueLineBreaks=(text.slice(openStart,closeStart).match(/\r\n|\r|\n/gu)??[]).length;
            if(dialogueLineBreaks<=8){
              spans.push(make("operator",base,base+template.token.length,`${pack.id}:对话命令头`));
              spans.push(make("delimiter",base+template.token.length,speakerStart,`${pack.id}:参数前空白`));
              spans.push(make("delimiter",speakerEnd,separatorEnd,`${pack.id}:说话者分隔符`));
              if(separatorEnd<openStart)spans.push(make("delimiter",separatorEnd,openStart,`${pack.id}:跨行对话连接空白`));
              spans.push(make("delimiter",openStart,openStart+template.open.length,`${pack.id}:对话起始边界`));
              spans.push(make("delimiter",closeStart,closeStart+template.close.length,`${pack.id}:对话结束边界`));
              semanticRanges.push({start:speakerStart,end:speakerEnd,hint:"SPEAKER",source:`${pack.id}:${template.token}`});
              semanticRanges.push({start:openStart+template.open.length,end:closeStart,hint:"DIALOGUE",source:`${pack.id}:${template.token}`});
              evidence.push(`${pack.id}:${template.token}:${lineBreaks?"multiline-":""}speaker-dialogue`);
              continue;
            }
          }
        }
        // Unquoted variant: everything after the separator is dialogue text.
        // When the speaker line ends right at the separator, the dialogue may sit
        // on the following line, e.g. "#say name/," with the spoken text on the
        // next line. Only a genuine text line is consumed; a following command
        // line must not be hijacked as dialogue.
        let dialogueStart=separatorEnd;
        let textEnd=base+body.length;
        if(textEnd<=separatorEnd){
          const rest=text.slice(separatorEnd);
          const m=/^[ \t　]*(?:\r\n|\r|\n)[ \t　]*([^\r\n]+)/u.exec(rest);
          if(m){
            const content=m[1]!;
            if(!/^[*@#$\\]/.test(content.trimStart())){
              dialogueStart=separatorEnd+m[0].length-content.length;
              textEnd=separatorEnd+m[0].length;
            }
          }
        }
        if(textEnd>dialogueStart){
          spans.push(make("operator",base,base+template.token.length,`${pack.id}:对话命令头`));
          spans.push(make("delimiter",base+template.token.length,speakerStart,`${pack.id}:参数前空白`));
          spans.push(make("delimiter",speakerEnd,separatorEnd,`${pack.id}:说话者分隔符`));
          if(dialogueStart>separatorEnd)spans.push(make("delimiter",separatorEnd,dialogueStart,`${pack.id}:跨行对话连接空白`));
          semanticRanges.push({start:speakerStart,end:speakerEnd,hint:"SPEAKER",source:`${pack.id}:${template.token}`});
          semanticRanges.push({start:dialogueStart,end:textEnd,hint:"DIALOGUE",source:`${pack.id}:${template.token}`});
          evidence.push(`${pack.id}:${template.token}:unquoted-speaker-dialogue`);
        }
      }
    }
    lineStart+=raw.length+(lines[i+1]?.length??0);
  }
  return {spans,semanticRanges,evidence};
}

export function inferKnowledgePacks(text:string,packs:readonly KnowledgePack[]):KnowledgePack[]{
  const selected:KnowledgePack[]=[];const lines=text.split(/\r\n|\r|\n/);
  for(const pack of packs){let hits=0;let strongShape=false;
    for(const template of pack.commandTemplates??[]){
      for(const line of lines){const body=line.trimStart();if(!(body===template.token||body.startsWith(template.token+" ")||body.startsWith(template.token+"\t")))continue;hits++;
        if(template.kind==="speaker-dialogue"){
          const separator=body.indexOf(template.separator,template.token.length);const open=body.indexOf(template.open,separator+template.separator.length);const close=body.lastIndexOf(template.close);
          if(separator>template.token.length&&open>separator&&close>open)strongShape=true;
        }
        if(hits>=2||strongShape)break;
      }
      if(hits>=2||strongShape)break;
    }
    if(hits>=2||strongShape)selected.push(pack);
  }
  return selected;
}