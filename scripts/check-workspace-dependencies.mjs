import fs from "node:fs";
import path from "node:path";
const root=process.cwd();
const packageDirs=fs.readdirSync(path.join(root,"packages"),{withFileTypes:true}).filter(x=>x.isDirectory()).map(x=>path.join(root,"packages",x.name));
const manifests=packageDirs.map(dir=>({dir,file:path.join(dir,"package.json")})).filter(x=>fs.existsSync(x.file)).map(x=>({...x,pkg:JSON.parse(fs.readFileSync(x.file,"utf8"))}));
const workspaceNames=new Set(manifests.map(x=>x.pkg.name));
const errors=[];
for(const {file,pkg} of manifests){
 for(const section of ["dependencies","devDependencies","peerDependencies","optionalDependencies"]){
  for(const [name,spec] of Object.entries(pkg[section]||{})){
   if(workspaceNames.has(name)&&!String(spec).startsWith("file:")&&!String(spec).startsWith("workspace:"))errors.push(`${path.relative(root,file)} ${section}.${name}=${spec} 必须使用本地 workspace/file 依赖`);
  }
 }
}
const lock=JSON.parse(fs.readFileSync(path.join(root,"package-lock.json"),"utf8"));
for(const [key,entry] of Object.entries(lock.packages||{})){
 for(const [name,spec] of Object.entries(entry.dependencies||{}))if(workspaceNames.has(name)&&!String(spec).startsWith("file:")&&!String(spec).startsWith("workspace:"))errors.push(`package-lock ${key||"root"} dependencies.${name}=${spec} 仍指向注册表版本`);
}
if(errors.length){console.error(errors.join("\n"));process.exit(1)}
console.log(`workspace dependency contract ok: ${workspaceNames.size} packages`);
