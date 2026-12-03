import fs from "node:fs";
import {execFileSync} from "node:child_process";
const run=(cmd,args=[])=>{try{return {ok:true,out:execFileSync(cmd,args,{encoding:"utf8",timeout:30000,stdio:["ignore","pipe","pipe"]}).trim()}}catch(error){return {ok:false,out:String(error.stderr||error.message).trim()}}};
const registry=run("npm",["config","get","registry"]);
const cache=run("npm",["config","get","cache"]);
const ping=run("npm",["ping","--fetch-timeout=10000","--fetch-retries=0"]);
const lock=JSON.parse(fs.readFileSync("package-lock.json","utf8"));
const external=new Set();
for(const [key,entry] of Object.entries(lock.packages||{})){
 if(!key.startsWith("node_modules/"))continue;
 if(entry.link)continue;
 external.add(key.replace(/^node_modules\//,""));
}
const report={node:process.version,npm:run("npm",["--version"]).out,registry:registry.out,cache:cache.out,ping,lockedExternalPackages:external.size,workspacePackages:Object.keys(lock.packages||{}).filter(key=>key.startsWith("packages/")).length};
console.log(JSON.stringify(report,null,2));
if(!ping.ok)process.exitCode=2;
