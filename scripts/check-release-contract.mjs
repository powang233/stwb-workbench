import fs from "node:fs";
const requiredSource=["package.json","package-lock.json","INSTALLATION.md","SOURCE-PACKAGE.md","benchmarks/gold-corpus/samples.jsonl","scripts/create-release-packages.mjs","scripts/verify-release-package.mjs","packages/screening-core/src/index.ts","packages/workbench-ui/src/LearningCenter.jsx"];
const forbiddenSource=["node_modules/","verify-results/",".npm-cache/","release-output/"];
const manifestFile=process.argv[2];if(!manifestFile){console.error("Usage: node scripts/check-release-contract.mjs <manifest.json>");process.exit(2)}
const manifest=JSON.parse(fs.readFileSync(manifestFile,"utf8")),files=new Set((manifest.files||[]).map(item=>item.file)),errors=[];
if(manifest.packageType==="source"){for(const file of requiredSource)if(!files.has(file))errors.push(`Source 包缺少关键文件: ${file}`);for(const file of files){if(forbiddenSource.some(prefix=>file.startsWith(prefix)))errors.push(`Source 包包含禁止路径: ${file}`);if(/(^|\/)dist\//.test(file))errors.push(`Source 包包含 dist: ${file}`);}}
if(manifest.packageType==="runtime"){for(const prefix of ["packages/screening-core/dist/","packages/compiler-core/dist/","packages/translation-core/dist/","packages/task-protocol/dist/","packages/task-server/dist/","packages/workbench-ui/dist/"])if(![...files].some(file=>file.startsWith(prefix)))errors.push(`Runtime 包缺少构建目录: ${prefix}`);}
const result={schema:"stwb.release-contract.v1",ok:errors.length===0,version:manifest.version,packageType:manifest.packageType,fileCount:manifest.fileCount,errors};console.log(JSON.stringify(result,null,2));if(errors.length)process.exit(1);
