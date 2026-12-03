import fs from "node:fs";
const [previousFile,currentFile]=process.argv.slice(2);
if(!previousFile||!currentFile){console.error("Usage: node scripts/compare-release-manifests.mjs <previous-summary.json> <current-summary.json>");process.exit(2)}
const previous=JSON.parse(fs.readFileSync(previousFile,"utf8")),current=JSON.parse(fs.readFileSync(currentFile,"utf8"));
if(previous.packageType!==current.packageType){console.error(`包类型不一致: ${previous.packageType} != ${current.packageType}`);process.exit(2)}
const oldFiles=new Map((previous.files||[]).map(item=>[item.file,item])),newFiles=new Map((current.files||[]).map(item=>[item.file,item]));
const added=[...newFiles.keys()].filter(file=>!oldFiles.has(file)).sort(),removed=[...oldFiles.keys()].filter(file=>!newFiles.has(file)).sort(),changed=[...newFiles.keys()].filter(file=>oldFiles.has(file)&&oldFiles.get(file).sha256!==newFiles.get(file).sha256).sort();
const criticalPrefixes=["packages/screening-core/src/","packages/compiler-core/src/","packages/translation-core/src/","packages/workbench-ui/src/","packages/task-protocol/src/","packages/task-server/src/","benchmarks/","scripts/"];
const removedCritical=removed.filter(file=>criticalPrefixes.some(prefix=>file.startsWith(prefix)));
const previousBytes=Number(previous.totalBytes||0),currentBytes=Number(current.totalBytes||0),byteDelta=currentBytes-previousBytes,byteDeltaRatio=previousBytes?byteDelta/previousBytes:0;
const warnings=[];if(removedCritical.length)warnings.push(`删除了 ${removedCritical.length} 个关键源码/测试文件`);if(byteDeltaRatio<-.15)warnings.push(`未压缩内容下降 ${(Math.abs(byteDeltaRatio)*100).toFixed(1)}%，超过 15%`);if(current.fileCount<previous.fileCount*.85)warnings.push(`文件数下降 ${previous.fileCount-current.fileCount}，超过 15%`);
const report={schema:"stwb.release-diff.v1",ok:warnings.length===0,packageType:current.packageType,previousVersion:previous.version,currentVersion:current.version,fileCount:{previous:previous.fileCount,current:current.fileCount,delta:current.fileCount-previous.fileCount},bytes:{previous:previousBytes,current:currentBytes,delta:byteDelta,deltaRatio:byteDeltaRatio},added,removed,changed,removedCritical,warnings};
console.log(JSON.stringify(report,null,2));if(warnings.length)process.exit(1);
