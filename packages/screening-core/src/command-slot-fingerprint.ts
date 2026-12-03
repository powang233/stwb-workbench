import type { ParsedCommandArgument, ParsedCommandLine } from "./generic-command.js";

export interface CommandSlotFingerprint {
  version:2; key:string; exactKey:string;
  kind:"named"|"positional"|"flag"|"unbound";
  name?:string; absoluteIndex?:number; quotedIndex?:number; indexFromEnd?:number;
  leftType?:string; rightType?:string; structure:string;
  commandFamily:string; argumentCount:number; valueShape:string; contextKey:string;
}
function valueType(argument:ParsedCommandArgument):string{
  const raw=argument.raw.trim();
  if(argument.open)return "QUOTED";
  if(/^[+-]?(?:\d+(?:\.\d+)?|0x[0-9a-f]+)$/iu.test(argument.value??raw))return "NUMBER";
  if(/^[A-Za-z_][\w.-]*$/u.test(argument.value??raw))return "IDENT";
  if(/(?:[\\/]|\.[A-Za-z0-9]{2,5}$)/u.test(argument.value??raw))return "RESOURCE";
  return "VALUE";
}
function family(token:string):string{return token.toLowerCase().replace(/(?:[-_.]?v?\d+)$/u,"")||token.toLowerCase();}
export function buildCommandSlotFingerprint(command:ParsedCommandLine,argument:ParsedCommandArgument|undefined):CommandSlotFingerprint{
  const commandFamily=family(command.token),argumentCount=command.arguments.length;
  if(!argument)return {version:2,key:"unbound",exactKey:"unbound",kind:"unbound",structure:"UNBOUND",commandFamily,argumentCount,valueShape:"UNBOUND",contextKey:`${commandFamily}|UNBOUND|argc:${argumentCount}`};
  const shape=valueType(argument);
  if(argument.kind==="named"){
    const name=(argument.name??"").toLowerCase();
    return {version:2,key:`named:${name}`,exactKey:`named:${name}`,kind:"named",...(argument.name?{name:argument.name}:{}),structure:`${command.token.toLowerCase()} ${name}=<${shape}>`,commandFamily,argumentCount,valueShape:shape,contextKey:`${commandFamily}|named:${name}|${shape}|argc:${argumentCount}`};
  }
  if(argument.kind==="flag"){
    const name=(argument.name??argument.raw).toLowerCase();
    return {version:2,key:`flag:${name}`,exactKey:`flag:${name}`,kind:"flag",name,structure:`${command.token.toLowerCase()} flag:${name}`,commandFamily,argumentCount,valueShape:"FLAG",contextKey:`${commandFamily}|flag:${name}|argc:${argumentCount}`};
  }
  const positionals=command.arguments.filter(item=>item.kind==="positional");
  const absoluteIndex=positionals.indexOf(argument),quoted=positionals.filter(item=>Boolean(item.open));
  const quotedIndex=argument.open?quoted.indexOf(argument):undefined,indexFromEnd=positionals.length-1-absoluteIndex;
  const allIndex=command.arguments.indexOf(argument),left=allIndex>0?command.arguments[allIndex-1]:undefined,right=allIndex>=0&&allIndex<command.arguments.length-1?command.arguments[allIndex+1]:undefined;
  const leftType=left?`${left.kind}:${valueType(left)}`:"BOL",rightType=right?`${right.kind}:${valueType(right)}`:"EOL";
  const key=argument.open?`struct:q${quotedIndex}:end${indexFromEnd}:${leftType}>${shape}>${rightType}`:`struct:end${indexFromEnd}:${leftType}>${shape}>${rightType}`;
  const structure=`${command.token.toLowerCase()} ${command.arguments.map(item=>item===argument?`<${valueType(item)}>`:valueType(item)).join(" ")}`;
  return {version:2,key,exactKey:`positional:${absoluteIndex}`,kind:"positional",absoluteIndex,...(quotedIndex!==undefined?{quotedIndex}:{}),indexFromEnd,leftType,rightType,structure,commandFamily,argumentCount,valueShape:shape,contextKey:`${commandFamily}|${key}|argc:${argumentCount}`};
}
