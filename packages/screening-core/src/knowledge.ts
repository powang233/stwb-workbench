import type { KnowledgeCatalog, KnowledgePack, KnowledgeSelection } from "./types.js";

const PACKS:KnowledgePack[]=[
  {id:"vn-generic",family:"scenario",extensions:["txt","scr","scenario"],lineComments:[";"],commandPrefixes:["#","@","*#"],labelShapes:["*name|","*name"],notes:"Generic VN scenario structure.",commandTemplates:[{kind:"speaker-dialogue",token:"#say",separator:",",open:"「",close:"」"},{kind:"protect-rest",token:"#vo"},{kind:"protect-rest",token:"#bg"},{kind:"protect-rest",token:"#bgm"},{kind:"protect-rest",token:"#se"},{kind:"protect-rest",token:"#date"},{kind:"protect-rest",token:"#set"},{kind:"protect-rest",token:"#fade_in"},{kind:"protect-rest",token:"@endtrans"},{kind:"protect-rest",token:"*#chara"},{kind:"protect-rest",token:"*#chara_scroll"},{kind:"protect-rest",token:"textbox"}]},
  {id:"renpy",family:"scenario",extensions:["rpy"],lineComments:["#"],blockOpeners:["label","menu","screen","translate","python","init"],statementTokens:["scene","show","hide","with","play","stop","voice","jump","call","return","pause"],dialogueShapes:["speaker quoted-text","quoted-text"],notes:"Ren'Py declarative structure hints."},
  {id:"kirikiri-kag",family:"scenario",extensions:["ks"],lineComments:[";"],commandPrefixes:["@"],tagPairs:[["[","]"]],labelShapes:["*name|caption"],notes:"KAG scenario structure hints."},
  {id:"python",family:"programming",extensions:["py"],lineComments:["#"],stringDelimiters:["'","\"","'''","\"\"\""],blockOpeners:["if","elif","else","for","while","try","except","finally","with","def","class","match","case"],keywords:["return","yield","raise","import","from","pass","break","continue","global","nonlocal","assert","del","lambda","async","await"],notes:"Python lexical and statement hints."},
  {id:"javascript-typescript",family:"programming",extensions:["js","jsx","ts","tsx","mjs","cjs"],lineComments:["//"],blockComments:[["/*","*/"]],stringDelimiters:["'","\"","`"],blockOpeners:["if","else","for","while","switch","try","catch","finally","function","class"],keywords:["return","throw","import","export","const","let","var","async","await","yield","break","continue","new","typeof","instanceof"],notes:"ECMAScript/TypeScript lexical hints."},
  {id:"json-like",family:"data",extensions:["json","json5"],stringDelimiters:["\""],containerPairs:[["{","}"],["[","]"]],keyValueSeparator:":",notes:"JSON-like data structure hints."},
  {id:"markup-generic",family:"markup",extensions:["xml","html","htm","xhtml"],blockComments:[["<!--","-->"]],tagPairs:[["<",">"]],translatableAttributes:["title","alt","label","caption","tooltip","placeholder"],notes:"Generic markup hints."}
];
export const BUILTIN_KNOWLEDGE_CATALOG:KnowledgeCatalog={version:1,packs:PACKS};

export function selectKnowledgePacks(sourceName:string|undefined,catalog:KnowledgeCatalog=BUILTIN_KNOWLEDGE_CATALOG):KnowledgeSelection{
  const extension=(sourceName?.split(".").pop()??"").toLowerCase();
  const selected=catalog.packs.filter(pack=>pack.extensions.includes(extension));
  return {extension,selectedPackIds:selected.map(x=>x.id),packs:selected};
}

export function validateKnowledgeCatalog(value:unknown):KnowledgeCatalog{
  if(!value||typeof value!=="object"||!Array.isArray((value as KnowledgeCatalog).packs))throw new Error("知识包目录无效");
  const catalog=value as KnowledgeCatalog;
  const ids=new Set<string>();
  for(const pack of catalog.packs){if(!/^[a-z0-9][a-z0-9-]{1,63}$/u.test(pack.id))throw new Error(`知识包ID无效: ${pack.id}`);if(ids.has(pack.id))throw new Error(`知识包ID重复: ${pack.id}`);ids.add(pack.id);if(!Array.isArray(pack.extensions))throw new Error(`知识包扩展名无效: ${pack.id}`);}
  return catalog;
}
