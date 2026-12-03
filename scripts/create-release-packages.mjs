import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import {spawnSync} from "node:child_process";
const root=process.cwd(),pkg=JSON.parse(fs.readFileSync("package.json","utf8")),version=pkg.version,outDir=path.resolve(process.env.STWB_RELEASE_DIR||"release-output"),packageType=process.argv.includes("--runtime")?"runtime":"source";
fs.rmSync(outDir,{recursive:true,force:true});fs.mkdirSync(outDir,{recursive:true});
const exclusions=["node_modules","release-output","verify-results",".npm-cache",".git","source.tar.gz"];
const generatedReleaseFile=/^(?:PACKAGE-MANIFEST-(?:source|runtime)\.json|RELEASE-SUMMARY-(?:source|runtime)\.json)$/;
const sourceExclusions=[...exclusions,"packages/*/dist","packages/workbench-ui/dist"];
const walk=(dir=".")=>fs.readdirSync(dir,{withFileTypes:true}).flatMap(entry=>{const rel=path.join(dir,entry.name).replace(/^\.\//,"");if(generatedReleaseFile.test(rel))return[];if(exclusions.some(x=>rel===x||rel.startsWith(x+"/")))return[];if(packageType==="source"&&/^(?:packages\/[^/]+\/dist|packages\/workbench-ui\/dist)(?:\/|$)/.test(rel))return[];return entry.isDirectory()?walk(rel):[rel];});
if(packageType==="runtime"){
 const required=["packages/screening-core/dist","packages/compiler-core/dist","packages/translation-core/dist","packages/task-protocol/dist","packages/task-server/dist","packages/workbench-ui/dist"];
 const missing=required.filter(item=>!fs.existsSync(item));if(missing.length){console.error(`缺少运行时构建目录:\n${missing.join("\n")}\n请先执行 npm run build`);process.exit(2);}
}
const files=walk().sort(),hash=file=>crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex"),entries=files.map(file=>({file,size:fs.statSync(file).size,sha256:hash(file)}));
const manifest={schema:"stwb.release-package.v1",version,packageType,createdAt:new Date().toISOString(),fileCount:entries.length,totalBytes:entries.reduce((n,x)=>n+x.size,0),excluded:packageType==="source"?sourceExclusions:exclusions,files:entries};
const manifestName=`PACKAGE-MANIFEST-${packageType}.json`;fs.writeFileSync(manifestName,JSON.stringify(manifest,null,2)+"\n");files.push(manifestName);
const archive=path.join(outDir,`stwb-workbench-v${version}-${packageType}.tar.gz`),listFile=path.join(outDir,`.files-${packageType}.nul`);
fs.writeFileSync(listFile,files.join("\0")+"\0");
const args=["--null","--files-from",listFile,"-czf",archive];
const result=spawnSync("tar",args,{stdio:"inherit"});fs.rmSync(listFile,{force:true});fs.rmSync(manifestName,{force:true});if(result.status!==0)process.exit(result.status??1);
const archiveHash=hash(archive),summary={...manifest,archive:path.basename(archive),archiveBytes:fs.statSync(archive).size,archiveSha256:archiveHash},summaryFile=path.join(outDir,`RELEASE-SUMMARY-${packageType}.json`);fs.writeFileSync(summaryFile,JSON.stringify(summary,null,2)+"\n");console.log(JSON.stringify({archive,summaryFile,packageType,fileCount:manifest.fileCount,totalBytes:manifest.totalBytes,archiveBytes:summary.archiveBytes,archiveSha256:archiveHash},null,2));
