import fs from "node:fs";
import path from "node:path";
const summaryFile=process.argv[2];
if(!summaryFile||!fs.existsSync(summaryFile)){console.error("Usage: node scripts/archive-release-baseline.mjs <release-summary.json>");process.exit(2)}
const summary=JSON.parse(fs.readFileSync(summaryFile,"utf8"));
if(summary.schema!=="stwb.release-package.v1"){console.error("不支持的发布摘要格式");process.exit(2)}
const dir=path.resolve("release-baselines",summary.packageType);fs.mkdirSync(dir,{recursive:true});
const target=path.join(dir,`${summary.version}.json`);fs.writeFileSync(target,JSON.stringify(summary,null,2)+"\n");
fs.writeFileSync(path.join(dir,"latest.json"),JSON.stringify(summary,null,2)+"\n");
console.log(JSON.stringify({ok:true,target,version:summary.version,packageType:summary.packageType,fileCount:summary.fileCount,totalBytes:summary.totalBytes},null,2));
