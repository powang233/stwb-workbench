import {spawnSync} from "node:child_process";
const steps=[
 ["workspace","npm",["run","check:workspace-deps"]],
 ["protocol","npm",["run","test:protocol"]],
 ["compiler","npm",["run","test:compiler"]],
 ["screening","npm",["run","test:core"]],
 ["translation","npm",["run","test:translation"]],
 ["ui","npm",["run","test:ui"]],
 ["build","npm",["run","build"]]
];
const result=[];
for(const [name,cmd,args] of steps){const started=Date.now();const child=spawnSync(cmd,args,{encoding:"utf8",stdio:["ignore","pipe","pipe"]});result.push({name,ok:child.status===0,status:child.status,durationMs:Date.now()-started,stdout:(child.stdout||"").slice(-4000),stderr:(child.stderr||"").slice(-4000)});if(child.status!==0)break;}
console.log(JSON.stringify({ok:result.every(x=>x.ok),steps:result},null,2));
if(!result.every(x=>x.ok))process.exit(1);
