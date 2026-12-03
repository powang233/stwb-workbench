import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import {spawnSync} from "node:child_process";
const archive=process.argv[2];if(!archive||!fs.existsSync(archive)){console.error("Usage: node scripts/verify-release-package.mjs <archive.tar.gz>");process.exit(2)}
const temp=fs.mkdtempSync(path.join(os.tmpdir(),"stwb-release-"));const extract=spawnSync("tar",["-xzf",path.resolve(archive),"-C",temp],{stdio:"inherit"});if(extract.status!==0)process.exit(extract.status??1);
const manifestFile=fs.readdirSync(temp).find(name=>/^PACKAGE-MANIFEST-(source|runtime)\.json$/.test(name));if(!manifestFile){console.error("归档缺少 PACKAGE-MANIFEST");process.exit(1)}
const manifestPath=path.join(temp,manifestFile);const manifest=JSON.parse(fs.readFileSync(manifestPath,"utf8")),errors=[],hash=file=>crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex");
if(manifest.files.some(entry=>entry.file===manifestFile))errors.push("Manifest must not include itself");
for(const entry of manifest.files){const file=path.join(temp,entry.file);if(!fs.existsSync(file))errors.push(`缺失文件 ${entry.file}`);else {if(fs.statSync(file).size!==entry.size)errors.push(`大小不一致 ${entry.file}`);if(hash(file)!==entry.sha256)errors.push(`摘要不一致 ${entry.file}`);}}
if(manifest.packageType==="source"&&manifest.files.some(entry=>/(^|\/)dist\//.test(entry.file)))errors.push("源码包错误包含 dist");
fs.rmSync(temp,{recursive:true,force:true});console.log(JSON.stringify({ok:errors.length===0,packageType:manifest.packageType,version:manifest.version,fileCount:manifest.fileCount,errors},null,2));if(errors.length)process.exit(1);
