import {readFile,readdir,writeFile} from "node:fs/promises";
import {join,relative} from "node:path";
import {detectMetadata,screenDocument,createScreeningSnapshot} from "../packages/screening-core/dist/index.js";
const root=new URL("../packages/screening-core/fixtures/",import.meta.url);
for(const group of await readdir(root,{withFileTypes:true})){
  if(!group.isDirectory())continue;
  const dir=new URL(`${group.name}/`,root);
  for(const entry of await readdir(dir,{withFileTypes:true})){
    if(!entry.isFile()||entry.name.endsWith(".snapshot.json"))continue;
    const file=new URL(entry.name,dir);const text=await readFile(file,"utf8");
    const pkg=screenDocument({text,metadata:detectMetadata(text)},{outputMode:"diagnostic"});
    const snapshot=createScreeningSnapshot(pkg);
    await writeFile(new URL(`${entry.name}.snapshot.json`,dir),JSON.stringify(snapshot,null,2)+"\n");
  }
}
