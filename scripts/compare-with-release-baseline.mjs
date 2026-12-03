import fs from "node:fs";
import path from "node:path";
import {spawnSync} from "node:child_process";
const currentFile=process.argv[2];
if(!currentFile||!fs.existsSync(currentFile)){console.error("Usage: node scripts/compare-with-release-baseline.mjs <current-summary.json>");process.exit(2)}
const current=JSON.parse(fs.readFileSync(currentFile,"utf8")),dir=path.resolve("release-baselines",current.packageType);
if(!fs.existsSync(dir)){console.log(JSON.stringify({ok:true,baseline:false,message:"不存在历史基线，本次作为首个基线"},null,2));process.exit(0)}
const candidates=fs.readdirSync(dir).filter(name=>name.endsWith(".json")&&name!=="latest.json"&&name!==`${current.version}.json`).map(name=>({name,file:path.join(dir,name),data:JSON.parse(fs.readFileSync(path.join(dir,name),"utf8"))})).filter(item=>item.data.packageType===current.packageType).sort((a,b)=>String(a.data.version).localeCompare(String(b.data.version),undefined,{numeric:true}));
const previous=candidates.at(-1);if(!previous){console.log(JSON.stringify({ok:true,baseline:false,message:"不存在较早版本基线，本次作为首个基线"},null,2));process.exit(0)}
const result=spawnSync(process.execPath,["scripts/compare-release-manifests.mjs",previous.file,currentFile],{stdio:"inherit"});process.exit(result.status??1);
