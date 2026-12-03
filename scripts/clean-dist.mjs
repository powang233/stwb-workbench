import {rm,readdir} from "node:fs/promises";
import {join} from "node:path";
const root=new URL("../packages/",import.meta.url);
for(const entry of await readdir(root,{withFileTypes:true})){
  if(!entry.isDirectory())continue;
  await rm(join(root.pathname,entry.name,"dist"),{recursive:true,force:true});
}
console.log("Removed workspace dist directories");
