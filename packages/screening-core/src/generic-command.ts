import type { ParameterizedCommandTemplate, ParameterTemplate, ParameterValueRole, SemanticRange, Span } from "./types.js";

export interface ParsedCommandArgument {
  kind:"named"|"positional"|"flag";
  name?:string;
  value?:string;
  raw:string;
  start:number;
  end:number;
  valueStart?:number;
  valueEnd?:number;
  open?:string;
  close?:string;
}
export interface ParsedCommandLine {token:string;tokenStart:number;tokenEnd:number;arguments:ParsedCommandArgument[];raw:string;}
export interface ParameterizedTemplateDiscovery {version:1;templates:ParameterizedCommandTemplate[];}
export interface ParameterConstraintViolation {code:"MISSING_REQUIRED"|"DUPLICATE_SINGLE";token:string;parameter:string;cardinality:ParameterTemplate["cardinality"];count:number;start:number;end:number;message:string;}

const head=/^\s*((?:\*#|[*@#$\\])?[A-Za-z_][\w.-]*)/u;
const lang=/[\p{L}\p{M}]/u;
const naturalValue=/[^\x00-\x7F]|\s/u;
const identifier=/^[A-Za-z_][\w.-]*$/u;
const pairs:Record<string,string>={"\"":"\"","'":"'","「":"」","『":"』","“":"”"};

function unwrap(raw:string){
  const open=raw[0];const close=open?pairs[open]:undefined;
  if(close&&raw.endsWith(close)&&raw.length>=2)return {value:raw.slice(1,-1),open,close};
  return {value:raw};
}
function tokenize(rest:string,base:number):Array<{raw:string;start:number;end:number}>{
  const out:Array<{raw:string;start:number;end:number}>=[];let start=-1,quote="",depth=0;
  const push=(end:number)=>{if(start<0)return;let a=start,b=end;while(a<b&&/[\s,]/u.test(rest[a]!))a++;while(b>a&&/[\s,]/u.test(rest[b-1]!))b--;if(b>a)out.push({raw:rest.slice(a,b),start:base+a,end:base+b});start=-1;};
  for(let i=0;i<rest.length;i++){
    const ch=rest[i]!;
    if(start<0&&!/[\s,]/u.test(ch))start=i;
    if(start<0)continue;
    if(quote){if(ch===quote&&rest[i-1]!=="\\")quote="";continue;}
    if(pairs[ch]){quote=pairs[ch]!;continue;}
    if(ch==="("||ch==="["||ch==="{")depth++;
    else if(ch===")"||ch==="]"||ch==="}")depth=Math.max(0,depth-1);
    else if(depth===0&&(ch===","||/\s/u.test(ch)))push(i);
  }
  push(rest.length);return out;
}
function assignmentAt(raw:string):number{
  let quote="",depth=0;
  for(let i=0;i<raw.length;i++){const ch=raw[i]!;if(quote){if(ch===quote&&raw[i-1]!=="\\")quote="";continue;}if(pairs[ch]){quote=pairs[ch]!;continue;}if(ch==="("||ch==="["||ch==="{")depth++;else if(ch===")"||ch==="]"||ch==="}")depth=Math.max(0,depth-1);else if(ch==="="&&depth===0)return i;}return -1;
}
export function parseCommandLine(raw:string,absoluteStart=0):ParsedCommandLine|null{
  const m=head.exec(raw);if(!m)return null;const token=m[1]!;const tokenStart=absoluteStart+(m.index??0)+m[0]!.lastIndexOf(token);const tokenEnd=tokenStart+token.length;const restStart=(m.index??0)+m[0]!.length;const args:ParsedCommandArgument[]=[];
  for(const item of tokenize(raw.slice(restStart),absoluteStart+restStart)){
    const eq=assignmentAt(item.raw);
    if(eq>0&&identifier.test(item.raw.slice(0,eq))){const name=item.raw.slice(0,eq);const valueRaw=item.raw.slice(eq+1);const leading=valueRaw.length-valueRaw.trimStart().length;const clean=valueRaw.trim();const u=unwrap(clean);const vs=item.start+eq+1+leading+(u.open?1:0);args.push({kind:"named",name,value:u.value,raw:item.raw,start:item.start,end:item.end,valueStart:vs,valueEnd:vs+u.value.length,...(u.open?{open:u.open,close:u.close}:{})});}
    else {const u=unwrap(item.raw);const isFlag=identifier.test(item.raw)&&!/[0-9]/u.test(item.raw)&&!lang.test(item.raw.replace(/[A-Za-z_][\w.-]*/gu,""));const vs=item.start+(u.open?1:0);args.push({kind:isFlag?"flag":"positional",...(isFlag?{name:item.raw}:{value:u.value}),raw:item.raw,start:item.start,end:item.end,...(!isFlag?{valueStart:vs,valueEnd:vs+u.value.length}:{}) ,...(u.open?{open:u.open,close:u.close}:{})});}
  }
  return {token,tokenStart,tokenEnd,arguments:args,raw};
}
export function inferRole(name:string|undefined,values:string[]):ParameterValueRole{
  const n=(name??"").toLowerCase();if(/^(?:text|message|msg|dialogue|caption|title|description|desc|choice|label_text)$/u.test(n))return "TEXT";if(/^(?:name|speaker|character|actor|who)$/u.test(n))return "SPEAKER";if(/^(?:voice|audio|sound|music|bgm|image|img|file|path|resource|src|id|label|target|mood|wait|flag)$/u.test(n))return "PROTECTED";
  const clean=values.filter(Boolean);
  // A bare keyword with no observed value (e.g. a lone switch whose name is not a
  // recognized flag keyword) is ambiguous: it may be a menu choice or a label. Leave
  // it for review instead of silently protecting it.
  if(!clean.length)return "UNKNOWN";
  // A slot whose values split across natural-language and pure-ASCII payloads is
  // overloaded (e.g. a menu label versus an image path under the same command). A
  // single confident role would mistranslate the paths or drop the labels, so defer
  // to per-value classification instead of forcing one role for the whole slot.
  const natural=clean.filter(v=>naturalValue.test(v));
  // Pure-ASCII payloads are only confidently structural when they carry numeric or
  // path-like evidence (ids, coordinates, extensions). A bare alphabetic word
  // ("Start"/"Exit") is a candidate label and must not be auto-protected.
  const resource=clean.filter(v=>!naturalValue.test(v)&&/[0-9]/u.test(v));
  const alpha=clean.filter(v=>!naturalValue.test(v)&&!/[0-9]/u.test(v));
  if(natural.length&&resource.length)return "MIXED";
  if(alpha.length)return "UNKNOWN";
  if(resource.length===clean.length)return "PROTECTED";
  if(clean.some(v=>lang.test(v)))return clean.every(v=>[...v].length<=24)?"TERM":"TEXT";
  return "PROTECTED";
}
const commandLike=/^[*@#$\\]/u;

function collectCommandLines(text:string,predicate?:(token:string)=>boolean):Map<string,ParsedCommandLine[]>{
  const groups=new Map<string,ParsedCommandLine[]>();let offset=0;
  for(const line of text.split(/\r\n|\r|\n/)){const parsed=parseCommandLine(line,offset);if(parsed&&parsed.arguments.length&&(!predicate||predicate(parsed.token))){const list=groups.get(parsed.token)??[];list.push(parsed);groups.set(parsed.token,list);}offset+=line.length+1;}
  return groups;
}
function buildParameterizedTemplate(token:string,lines:ParsedCommandLine[]):ParameterizedCommandTemplate{
  const named=new Map<string,ParsedCommandArgument[]>();const positional=new Map<number,ParsedCommandArgument[]>();let namedLines=0;
  for(const line of lines){if(line.arguments.some(a=>a.kind==="named"||a.kind==="flag"))namedLines++;let pi=0;for(const arg of line.arguments){if(arg.kind==="named"||arg.kind==="flag"){const list=named.get(arg.name!)??[];list.push(arg);named.set(arg.name!,list);}else{const list=positional.get(pi)??[];list.push(arg);positional.set(pi,list);pi++;}}}
  const parameters:ParameterTemplate[]=[];for(const [name,args] of named){const values=args.map(a=>a.value??"");parameters.push({key:name,mode:args.every(a=>a.kind==="flag")?"flag":"named",cardinality:args.length===lines.length?"1":"0..1",role:inferRole(name,values),presence:Number((args.length/lines.length).toFixed(3)),samples:[...new Set(values.filter(Boolean))].slice(0,5)});}for(const [index,args] of positional){const values=args.map(a=>a.value??"");parameters.push({key:String(index),mode:"positional",index,cardinality:args.length===lines.length?"1":"0..1",role:inferRole(undefined,values),presence:Number((args.length/lines.length).toFixed(3)),samples:[...new Set(values.filter(Boolean))].slice(0,5)});}
  return {kind:"parameterized",token,argumentMode:namedLines===lines.length?"NAMED":namedLines===0?"POSITIONAL":"MIXED",orderSensitive:namedLines===0,evidenceCount:lines.length,confidence:Number(Math.min(.99,.58+Math.min(lines.length,12)*.025).toFixed(3)),parameters:parameters.sort((a,b)=>(a.mode==="positional"?1:0)-(b.mode==="positional"?1:0)||(a.index??0)-(b.index??0)||a.key.localeCompare(b.key))};
}
function sortTemplates(templates:ParameterizedCommandTemplate[]):ParameterizedCommandTemplate[]{
  return templates.sort((a,b)=>b.confidence-a.confidence||b.evidenceCount-a.evidenceCount);
}
export function discoverParameterizedTemplates(text:string):ParameterizedTemplateDiscovery{
  const templates:ParameterizedCommandTemplate[]=[];
  for(const [token,lines] of collectCommandLines(text)){if(lines.length>=2)templates.push(buildParameterizedTemplate(token,lines));}
  return {version:1,templates:sortTemplates(templates)};
}
export function discoverAutoCommandTemplates(text:string):ParameterizedTemplateDiscovery{
  const templates:ParameterizedCommandTemplate[]=[];
  for(const [token,lines] of collectCommandLines(text,token=>commandLike.test(token)))templates.push(buildParameterizedTemplate(token,lines));
  return {version:1,templates:sortTemplates(templates)};
}
export function executeParameterizedTemplate(raw:string,lineStart:number,template:ParameterizedCommandTemplate,source:string,spanSource:Span["source"]="derived-rule"):{spans:Span[];semanticRanges:SemanticRange[];unknownParameters:string[];violations:ParameterConstraintViolation[]}|null{
  const parsed=parseCommandLine(raw,lineStart);if(!parsed||parsed.token!==template.token)return null;const spans:Span[]=[{id:`GC:${lineStart}:head`,kind:"operator",start:parsed.tokenStart,end:parsed.tokenEnd,confidence:1,source:spanSource,reason:`${source}:参数化命令头`}];const semanticRanges:SemanticRange[]=[];const unknownParameters:string[]=[];const violations:ParameterConstraintViolation[]=[];const counts=new Map<string,number>();let pi=0;
  for(const arg of parsed.arguments){const key=arg.kind==="positional"?String(pi++):arg.name!;counts.set(`${arg.kind}:${key}`,(counts.get(`${arg.kind}:${key}`)??0)+1);const spec=template.parameters.find(p=>p.mode===arg.kind&&p.key===key)||template.parameters.find(p=>p.mode==="named"&&arg.kind==="flag"&&p.key===key);if(!spec){unknownParameters.push(key);spans.push({id:`GC:${arg.start}:unknown`,kind:"parameter",start:arg.start,end:arg.end,confidence:.5,source:spanSource,reason:`${source}:未知参数 ${key}`});continue;}if(spec.role==="UNKNOWN")continue;if(spec.role==="MIXED"){const value=arg.value??"";if(naturalValue.test(value)&&arg.valueStart!==undefined&&arg.valueEnd!==undefined){semanticRanges.push({start:arg.valueStart,end:arg.valueEnd,hint:"TEXT",source:`${source}:${template.token}:${key}`});if(arg.start<arg.valueStart)spans.push({id:`GC:${arg.start}:prefix`,kind:"delimiter",start:arg.start,end:arg.valueStart,confidence:1,source:spanSource,reason:`${source}:${key}:参数结构`});if(arg.valueEnd<arg.end)spans.push({id:`GC:${arg.valueEnd}:suffix`,kind:"delimiter",start:arg.valueEnd,end:arg.end,confidence:1,source:spanSource,reason:`${source}:${key}:参数结构`});}else{spans.push({id:`GC:${arg.start}:protected`,kind:"parameter",start:arg.start,end:arg.end,confidence:1,source:spanSource,reason:`${source}:${key}:保护参数`});}continue;}
if(spec.role==="PROTECTED"||arg.valueStart===undefined||arg.valueEnd===undefined){spans.push({id:`GC:${arg.start}:protected`,kind:"parameter",start:arg.start,end:arg.end,confidence:1,source:spanSource,reason:`${source}:${key}:保护参数`});continue;}const hint=spec.role==="SPEAKER"?"SPEAKER":spec.role==="TERM"?"TERM":"TEXT";semanticRanges.push({start:arg.valueStart,end:arg.valueEnd,hint,source:`${source}:${template.token}:${key}`});if(arg.start<arg.valueStart)spans.push({id:`GC:${arg.start}:prefix`,kind:"delimiter",start:arg.start,end:arg.valueStart,confidence:1,source:spanSource,reason:`${source}:${key}:参数结构`});if(arg.valueEnd<arg.end)spans.push({id:`GC:${arg.valueEnd}:suffix`,kind:"delimiter",start:arg.valueEnd,end:arg.end,confidence:1,source:spanSource,reason:`${source}:${key}:参数结构`});
  }
  for(const spec of template.parameters){const count=counts.get(`${spec.mode}:${spec.key}`)??(spec.mode==="named"?counts.get(`flag:${spec.key}`)??0:0);if((spec.cardinality==="1"||spec.cardinality==="1..N")&&count===0)violations.push({code:"MISSING_REQUIRED",token:template.token,parameter:spec.key,cardinality:spec.cardinality,count,start:parsed.tokenStart,end:parsed.tokenEnd,message:`${template.token} 缺少必选参数 ${spec.key}`});if((spec.cardinality==="1"||spec.cardinality==="0..1")&&count>1)violations.push({code:"DUPLICATE_SINGLE",token:template.token,parameter:spec.key,cardinality:spec.cardinality,count,start:parsed.tokenStart,end:parsed.tokenEnd,message:`${template.token} 参数 ${spec.key} 出现 ${count} 次，但基数为 ${spec.cardinality}`});}
  return {spans,semanticRanges,unknownParameters,violations};
}