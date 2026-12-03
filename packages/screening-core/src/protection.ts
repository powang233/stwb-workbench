import type { PlaceholderRecord, ScreeningOptions, Segment, TranslationUnit } from "./types.js";

/** Browser-safe deterministic 64-bit FNV-1a checksum. Integrity guard, not cryptography. */
export function checksum(value:string):string{
  const bytes=new TextEncoder().encode(value);
  let h=0xcbf29ce484222325n;
  for(const b of bytes){h^=BigInt(b);h=BigInt.asUintN(64,h*0x100000001b3n);}
  return h.toString(16).padStart(16,"0");
}

function randomHex(bytes=8):string{
  const data=new Uint8Array(bytes);
  const cryptoApi=globalThis.crypto;
  if(cryptoApi?.getRandomValues)cryptoApi.getRandomValues(data);
  else {
    // Collision resistance is also enforced against the complete source text.
    let x=(Date.now()^Math.floor(Math.random()*0x7fffffff))>>>0;
    for(let i=0;i<data.length;i++){x^=x<<13;x^=x>>>17;x^=x<<5;data[i]=x&255;}
  }
  return [...data].map(x=>x.toString(16).padStart(2,"0")).join("");
}

export function collisionFreeNamespace(text:string,seed?:string):string{
  let nonce=seed?.replace(/\W/g,"").slice(0,16)||randomHex(6);
  let prefix=`__STWB_${nonce}_`;
  while(text.includes(prefix)){nonce=randomHex(8);prefix=`__STWB_${nonce}_`;}
  return prefix;
}

export function buildProtection(text:string,segments:Segment[],options:ScreeningOptions){
  const namespace=collisionFreeNamespace(text,options.namespaceSeed);
  const placeholders:Record<string,PlaceholderRecord>={};
  const units:TranslationUnit[]=[];
  let protectedText=""; let p=0;
  for(const s of segments){
    const c=s.classification;
    const translatable=c&&(c.policy==="TRANSLATE_ENTITY"||c.policy==="TRANSLATE_TEXT")&&c.confidence>=options.minAutoConfidence;
    if(translatable){
      const id=`T${units.length+1}`;
      const placeholder=`${namespace}T${String(units.length+1).padStart(6,"0")}__`;
      protectedText+=placeholder;
      units.push({id,segmentId:s.id,source:s.raw,start:s.start,end:s.end,sourceChecksum:checksum(s.raw),label:c.label as "ENTITY"|"TEXT",...(c.entityRole||c.textRole?{role:c.entityRole??c.textRole}:{}),leftContext:text.slice(Math.max(0,s.start-options.contextChars),s.start),rightContext:text.slice(s.end,s.end+options.contextChars)});
      continue;
    }
    const shouldProtect=c?.policy==="PROTECT"||(options.protectUnknown&&c?.label==="UNKNOWN");
    if(shouldProtect){
      const placeholder=`${namespace}P${String(++p).padStart(6,"0")}__`;
      protectedText+=placeholder;
      placeholders[placeholder]={placeholder,raw:s.raw,start:s.start,end:s.end,kind:s.hardSpan?.kind??c?.label??"unknown",checksum:checksum(s.raw),movable:false};
    }else protectedText+=s.raw;
  }
  return {namespace,protectedText,placeholders,translationUnits:units};
}
