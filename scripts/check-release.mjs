import fs from "node:fs";
import crypto from "node:crypto";
import process from "node:process";
const read=p=>JSON.parse(fs.readFileSync(p,"utf8"));
const root=read("package.json"),ui=read("packages/workbench-ui/package.json"),core=read("packages/screening-core/package.json"),translation=read("packages/translation-core/package.json"),lock=read("package-lock.json");
const errors=[];
if(fs.existsSync("SOURCE-PACKAGE.md")&&!fs.existsSync("packages/workbench-ui/dist/index.html"))errors.push("当前为源码包，尚未生成 Workbench UI 构建产物");
if(root.version!==ui.version)errors.push(`根版本 ${root.version} 与 UI ${ui.version} 不一致`);
if(lock.version!==root.version||lock.packages?.[""]?.version!==root.version)errors.push("package-lock 根版本不一致");
if(lock.packages?.["packages/workbench-ui"]?.version!==ui.version)errors.push("package-lock UI 版本不一致");
if(lock.packages?.["packages/screening-core"]?.version!==core.version)errors.push("package-lock Core 版本不一致");
if(lock.packages?.["packages/translation-core"]?.version!==translation.version)errors.push("package-lock Translation Core 版本不一致");
for(const file of ["packages/workbench-ui/dist/index.html","packages/screening-core/dist/index.js","packages/translation-core/dist/index.js"]){if(!fs.existsSync(file))errors.push(`缺少构建产物 ${file}`);}
const uiIndex=fs.existsSync("packages/workbench-ui/dist/index.html")?fs.readFileSync("packages/workbench-ui/dist/index.html","utf8"):"";
const uiAssetMatch=uiIndex.match(/src="([^"]+\.js)"/);const uiAsset=uiAssetMatch?`packages/workbench-ui/dist${uiAssetMatch[1]}`:"";
const uiBundle=uiAsset&&fs.existsSync(uiAsset)?fs.readFileSync(uiAsset,"utf8"):"";
for(const guard of ["exportBlockers","工作台"])if(!uiBundle.includes(guard))errors.push(`UI 构建产物缺少守卫文本 ${guard}`);
// Release artifacts must contain the current source contracts, not merely any historical bundle.
for(const marker of [root.version,"snapshotVersion","通用指令语法与漏筛恢复"]){if(!uiBundle.includes(marker))errors.push(`UI 构建产物过期，缺少当前标记 ${marker}`);}
for(const file of ["packages/screening-core/dist/command-grammar-learning.js","packages/screening-core/dist/command-grammar-learning.d.ts"]){if(!fs.existsSync(file))errors.push(`Screening Core 构建产物过期，缺少 ${file}`);}
const coreGuards={"packages/screening-core/dist/command-slot-fingerprint.js":["contextKey","commandFamily","valueShape"],"packages/screening-core/dist/command-slot-history.js":["contextKey","commandFamily"],"packages/screening-core/dist/command-slot-suggestions.js":["contextKey","commandFamily"]};
for(const [file,guards] of Object.entries(coreGuards)){const text=fs.existsSync(file)?fs.readFileSync(file,"utf8"):"";for(const guard of guards)if(!text.includes(guard))errors.push(`${file} 缺少 v2 指纹字段 ${guard}`);}
if(errors.length){console.error("RELEASE_CHECK_FAILED\n"+errors.map(x=>`- ${x}`).join("\n"));process.exit(1);}
const files=["package.json","package-lock.json","packages/workbench-ui/dist/index.html","packages/screening-core/dist/index.js","packages/translation-core/dist/index.js"];
const compiler=read("packages/compiler-core/package.json"),protocol=read("packages/task-protocol/package.json"),server=read("packages/task-server/package.json");
const manifest={productVersion:root.version,workbenchUiVersion:ui.version,screeningCoreVersion:core.version,compilerCoreVersion:compiler.version,translationCoreVersion:translation.version,taskProtocolVersion:protocol.version,taskServerVersion:server.version,node:process.version,npm:process.env.npm_config_user_agent||"unknown",generatedAt:new Date().toISOString(),files:Object.fromEntries(files.map(file=>[file,crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex")]))};
fs.writeFileSync("release-manifest.json",JSON.stringify(manifest,null,2)+"\n");
console.log(`RELEASE_CHECK_OK version=${root.version} files=${files.length}`);
