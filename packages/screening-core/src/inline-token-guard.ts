export interface InlineTokenRecord {token:string;kind:string;count:number;}
const TOKEN_PATTERNS:Array<[string,RegExp]>=[
  ["natural-quote-mark",/[「」『』“”]/gu],
  ["square-expression",/\[[^\[\]\r\n]+\]/gu],
  ["brace-tag",/\{\/?[A-Za-z][^{}\r\n]*\}/gu],
  ["printf",/%(?:\([^)]+\))?[#0 +\-]*\d*(?:\.\d+)?[diouxXeEfFgGcrs%]/gu],
  ["dollar-expression",/\$\{[^{}\r\n]+\}/gu],
  ["double-brace",/\{\{[^{}\r\n]+\}\}/gu],
  ["escape",/\\(?:[nrtbfv0\\"']|x[0-9A-Fa-f]{2}|u[0-9A-Fa-f]{4})/gu]
];
export function extractInlineTokens(text:string):InlineTokenRecord[]{
  const counts=new Map<string,{kind:string;count:number}>();
  for(const [kind,pattern] of TOKEN_PATTERNS){pattern.lastIndex=0;for(const match of text.matchAll(pattern)){const token=match[0]!;const key=`${kind}\u0000${token}`;const current=counts.get(key);counts.set(key,{kind,count:(current?.count??0)+1});}}
  return [...counts.entries()].map(([key,value])=>({token:key.split("\u0000")[1]!,kind:value.kind,count:value.count})).sort((a,b)=>a.kind.localeCompare(b.kind)||a.token.localeCompare(b.token));
}
export function compareInlineTokens(source:string,target:string):string[]{
  const expected=extractInlineTokens(source),actual=extractInlineTokens(target);
  const actualMap=new Map(actual.map(item=>[`${item.kind}\u0000${item.token}`,item.count]));
  const errors:string[]=[];
  for(const item of expected){const count=actualMap.get(`${item.kind}\u0000${item.token}`)??0;if(count!==item.count)errors.push(`${item.kind} ${item.token} 数量 ${count}，预期 ${item.count}`);actualMap.delete(`${item.kind}\u0000${item.token}`);}
  for(const [key,count] of actualMap){const [kind,token]=key.split("\u0000");errors.push(`新增 ${kind} ${token} 数量 ${count}`);}
  return errors;
}
