import fs from 'node:fs';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8')),root=read('package.json'),lock=read('package-lock.json'),ui=read('packages/workbench-ui/package.json');
const tests=[];const check=(ok,message)=>tests.push({ok,message});
check(lock.version===root.version,'package-lock 顶层版本与根版本一致');
check(lock.packages?.['']?.version===root.version,'package-lock 根工作区版本一致');
check(ui.version===root.version,'Workbench UI 版本与应用根版本一致');
check(lock.packages?.['packages/workbench-ui']?.version===ui.version,'package-lock UI 工作区版本一致');
for(const dir of fs.readdirSync('packages')){const file=`packages/${dir}/package.json`;if(!fs.existsSync(file))continue;const pkg=read(file),locked=lock.packages?.[`packages/${dir}`];check(Boolean(locked),`lockfile 包含工作区 ${dir}`);if(locked)check(locked.version===pkg.version,`lockfile 与 ${dir} 版本一致`);}
const failed=tests.filter(x=>!x.ok),report={schema:'stwb.version-contract.v1',ok:failed.length===0,version:root.version,passed:tests.length-failed.length,failed:failed.length,tests};fs.mkdirSync('verify-results',{recursive:true});fs.writeFileSync('verify-results/version-contract.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));if(failed.length)process.exit(1);
