import fs from "node:fs";
const root=JSON.parse(fs.readFileSync("package.json","utf8"));
const ui=JSON.parse(fs.readFileSync("packages/workbench-ui/package.json","utf8"));
const core=JSON.parse(fs.readFileSync("packages/screening-core/package.json","utf8"));
const lock=JSON.parse(fs.readFileSync("package-lock.json","utf8"));
const errors=[];
if(root.version!==ui.version)errors.push("根版本与 UI 不一致");
if(lock.version!==root.version||lock.packages?.[""]?.version!==root.version)errors.push("锁文件根版本不一致");
if(lock.packages?.["packages/workbench-ui"]?.version!==ui.version)errors.push("锁文件 UI 版本不一致");
if(lock.packages?.["packages/screening-core"]?.version!==core.version)errors.push("锁文件 Core 版本不一致");
const required=["packages/workbench-ui/src/projectSchema.js","packages/workbench-ui/src/workspaceSchema.js","packages/screening-core/src/command-grammar-learning.ts"];
for(const file of required)if(!fs.existsSync(file))errors.push(`缺少源码 ${file}`);
if(errors.length){console.error("SOURCE_CONTRACT_FAILED\n"+errors.map(x=>`- ${x}`).join("\n"));process.exit(1);}
console.log(`SOURCE_CONTRACT_OK version=${root.version} files=${required.length}`);
