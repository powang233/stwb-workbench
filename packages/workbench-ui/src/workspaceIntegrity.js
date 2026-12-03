function stable(value){
  if(value===null||typeof value!=="object")return JSON.stringify(value);
  if(Array.isArray(value))return `[${value.map(stable).join(",")}]`;
  return `{${Object.keys(value).sort().map(key=>`${JSON.stringify(key)}:${stable(value[key])}`).join(",")}}`;
}
export function workspaceRecordChecksum(record){
  const payload=stable({projectHash:record.projectHash,name:record.name??null,updatedAt:record.updatedAt??null,raw:record.raw});
  let h1=0x811c9dc5,h2=0x9e3779b9;
  for(let i=0;i<payload.length;i++){const c=payload.charCodeAt(i);h1=Math.imul(h1^c,0x01000193);h2=Math.imul(h2^(c+i),0x85ebca6b);}
  return `fnv64-${(h1>>>0).toString(16).padStart(8,"0")}${(h2>>>0).toString(16).padStart(8,"0")}`;
}
export function verifyWorkspaceRecord(record,checksum){return typeof checksum==="string"&&checksum===workspaceRecordChecksum(record);}
