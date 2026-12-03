import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';
const root=process.cwd(),required=['node_modules/.bin/tsc','node_modules/.bin/vite','node_modules/.bin/vitest'];
const tests=[];const check=(ok,message,detail=null)=>tests.push({ok,message,...(detail?{detail}:{})});
check(fs.existsSync('package-lock.json'),'存在 package-lock.json');
const pkg=JSON.parse(fs.readFileSync('package.json','utf8')),lock=JSON.parse(fs.readFileSync('package-lock.json','utf8'));
check(pkg.version===lock.version&&pkg.version===lock.packages?.['']?.version,'根包与 lockfile 版本一致');
const lockHash=crypto.createHash('sha256').update(fs.readFileSync('package-lock.json')).digest('hex');
const stateFile='node_modules/.stwb-install-state.json';
if(!fs.existsSync('node_modules')){check(true,'当前没有 node_modules，属于可安全执行 npm ci 的干净状态');}
else{
 const missing=required.filter(file=>!fs.existsSync(file));check(missing.length===0,'关键工具链接完整',missing.join(', '));
 let state=null;try{state=JSON.parse(fs.readFileSync(stateFile,'utf8'))}catch{}
 check(Boolean(state),'存在安装完成状态文件');if(state){check(state.lockSha256===lockHash,'安装状态对应当前 package-lock.json');check(state.packageVersion===pkg.version,'安装状态对应当前应用版本');}
 const suspicious=[];for(const file of ['node_modules/@types/chai/index.d.ts'])if(fs.existsSync(file)){const text=fs.readFileSync(file,'utf8');if(!text.trimEnd().endsWith('}'))suspicious.push(file)}
 check(suspicious.length===0,'关键类型声明未发现明显截断',suspicious.join(', '));
}
const failed=tests.filter(x=>!x.ok),report={schema:'stwb.install-state.v1',ok:failed.length===0,clean:!fs.existsSync('node_modules'),lockSha256:lockHash,passed:tests.length-failed.length,failed:failed.length,tests,recovery:failed.length?['删除 node_modules','重新执行 npm run ci:safe','不要在半安装依赖上运行 build/test']:[]};
fs.mkdirSync('verify-results',{recursive:true});fs.writeFileSync('verify-results/install-state.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));if(failed.length)process.exit(1);
