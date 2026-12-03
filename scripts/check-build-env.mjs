import fs from "node:fs";
import process from "node:process";
const root=JSON.parse(fs.readFileSync(new URL("../package.json",import.meta.url),"utf8"));
const major=Number(process.versions.node.split(".")[0]);
const npmMajor=Number((process.env.npm_config_user_agent?.match(/npm\/(\d+)/)?.[1])??0);
const errors=[];
if(major<20)errors.push(`Node.js 版本过低: ${process.versions.node}`);
if(npmMajor&&npmMajor<10)errors.push(`npm 版本过低: ${npmMajor}`);
if(!fs.existsSync(new URL("../package-lock.json",import.meta.url)))errors.push("缺少 package-lock.json");
const lock=JSON.parse(fs.readFileSync(new URL("../package-lock.json",import.meta.url),"utf8"));
if(lock.version!==root.version||lock.packages?.[""]?.version!==root.version)errors.push("package-lock 根版本与 package.json 不一致");
for(const name of ["vite","vitest","tsc"]){
 const path=new URL(`../node_modules/.bin/${name}`,import.meta.url);
 if(!fs.existsSync(path))errors.push(`缺少 ${name} 可执行文件；请运行 npm ci`);
}
if(errors.length){console.error("BUILD_ENV_FAILED\n"+errors.map(x=>`- ${x}`).join("\n"));process.exit(1);}
console.log(`BUILD_ENV_OK node=${process.versions.node} package=${root.version}`);
