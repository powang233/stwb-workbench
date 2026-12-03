import { resourceLikeRegex } from "./resource-patterns.js";
import { buildCommandLineIndex,type CommandLineIndex } from "./command-line-index.js";
export interface CommandSemanticRange {start:number;end:number;role:"TEXT"|"ENTITY"|"PROTECTED";reason:string;}
const textNames=/^(?:text|message|msg|dialogue|caption|title|description|desc|choice|label_text)$/iu;
const entityNames=/^(?:name|speaker|character|actor|who)$/iu;
const protectedNames=/^(?:voice|audio|sound|music|bgm|image|img|file|path|resource|src|id|label|target|mood|wait|flag|layer|pose)$/iu;
const objectCommands=/^(?:@|#|\$|\\)?(?:item|skill|quest|location|weapon|armor)$/iu;
const language=/[\p{L}\p{M}]/u;
const resource=resourceLikeRegex();
const identifier=/^[A-Za-z_][\w.-]*$/u;
const shortUi=/^(?:OK|NO|YES|ON|OFF|BACK|NEXT|SKIP|START|LOAD|SAVE|EXIT)$/iu;
const identifierLike=(value:string)=>identifier.test(value)&&!shortUi.test(value);
const dialogueWrapper=/^[「『“].*[」』”]$/u;
const compositeMarkers=/[:\[\](){}（）【】=<>]/u;
export function detectCommandSemanticRanges(text:string,index:CommandLineIndex=buildCommandLineIndex(text)):CommandSemanticRange[]{
 const ranges:CommandSemanticRange[]=[];
 for(const record of index.records){const line=record.raw,offset=record.start;
  const parsed=record.parsed;
  if(parsed&&/^[*@#$\\]/u.test(parsed.token)){
   const positional=parsed.arguments.filter(arg=>arg.kind==="positional");
   for(const arg of parsed.arguments){
    if(arg.kind==="flag"){ranges.push({start:arg.start,end:arg.end,role:"PROTECTED",reason:"命令标志参数"});continue;}
    if(arg.valueStart===undefined||arg.valueEnd===undefined||!arg.value)continue;
    const name=arg.name?.toLowerCase(),value=arg.value.trim();let role:"TEXT"|"ENTITY"|"PROTECTED"="PROTECTED",reason="命令参数默认保护";
    if(name&&textNames.test(name)&&language.test(value)&&!resource.test(value)&&!identifierLike(value)){role="TEXT";reason=`命名正文槽 ${name}`;}
    else if(name&&entityNames.test(name)&&objectCommands.test(parsed.token)&&language.test(value)){role="TEXT";reason=`可翻译对象名称槽 ${name}`;}
    else if(name&&entityNames.test(name)){role="ENTITY";reason=`实体/说话人槽 ${name}`;}
    else if(name&&protectedNames.test(name)){role="PROTECTED";reason=`受保护参数槽 ${name}`;}
    else if(arg.kind==="positional"){
      const isLast=positional.indexOf(arg)===positional.length-1;
      const bracketed=arg.valueStart>0&&arg.valueEnd<text.length&&"「『“".includes(text[arg.valueStart-1]!)&&"」』”".includes(text[arg.valueEnd]!);
      if(isLast&&language.test(value)&&!resource.test(value)&&(bracketed||dialogueWrapper.test(value)||/[。！？!?]$/u.test(value)||value.length>=8)){role="TEXT";reason="末尾自然语言位置参数";}
      else if(language.test(value)&&value.length<=24&&!compositeMarkers.test(value)&&!bracketed&&!identifierLike(value)){role="ENTITY";reason="短位置实体参数";}
    }
    ranges.push({start:arg.valueStart,end:arg.valueEnd,role,reason});
   }
  }
  for(const keyMatch of line.matchAll(/\b(?:text|message|msg|dialogue|caption|title|description|desc|choice|label_text)\s*=\s*"/giu)){
    const valueStart=keyMatch.index!+keyMatch[0].length;let cursor=valueStart,escaped=false;
    while(cursor<line.length){const ch=line[cursor];if(escaped){escaped=false;cursor++;continue;}if(ch==="\\"){escaped=true;cursor++;continue;}if(ch==='"')break;cursor++;}
    if(cursor<line.length){const value=line.slice(valueStart,cursor);if(value&&!resource.test(value)&&!identifierLike(value))ranges.push({start:offset+valueStart,end:offset+cursor,role:"TEXT",reason:"转义安全命名正文槽"});}
  }
  for(const match of line.matchAll(/\[\s*[A-Za-z_][\w.-]*[^\]\r\n]*?\b(?:name|speaker|character)\s*=\s*(["'])(.*?)\1[^\]\r\n]*\]/giu)){
    const value=match[2]||"",within=match[0].indexOf(value);if(value&&within>=0)ranges.push({start:offset+match.index!+within,end:offset+match.index!+within+value.length,role:"ENTITY",reason:"标记实体属性"});
  }
 }
 const priority={TEXT:0,ENTITY:1,PROTECTED:2} as const;
 return ranges.filter((range,index,list)=>range.end>range.start&&list.findIndex(other=>other.start===range.start&&other.end===range.end&&other.role===range.role)===index).sort((a,b)=>a.start-b.start||priority[a.role]-priority[b.role]||b.end-a.end);
}