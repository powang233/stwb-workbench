import fs from 'node:fs';import crypto from 'node:crypto';import {spawnSync} from 'node:child_process';
const args=new Set(process.argv.slice(2)),nodeModules='node_modules';
if(fs.existsSync(nodeModules)){
 const required=['node_modules/.bin/tsc','node_modules/.bin/vite','node_modules/.bin/vitest'];
 const state=fs.existsSync('node_modules/.stwb-install-state.json');
 if(!state||required.some(file=>!fs.existsSync(file))){if(!args.has('--repair')){console.error('检测到不完整 node_modules。请运行 npm run ci:repair');process.exit(2)}fs.rmSync(nodeModules,{recursive:true,force:true});}
}
const install=spawnSync('npm',['ci','--include=dev','--ignore-scripts','--no-audit','--no-fund'],{stdio:'inherit'});if(install.status!==0)process.exit(install.status??1);
const lockSha256=crypto.createHash('sha256').update(fs.readFileSync('package-lock.json')).digest('hex'),pkg=JSON.parse(fs.readFileSync('package.json','utf8'));
fs.writeFileSync('node_modules/.stwb-install-state.json',JSON.stringify({schema:'stwb.install-state.v1',packageVersion:pkg.version,lockSha256,installedAt:new Date().toISOString(),node:process.version},null,2)+'\n');
const verify=spawnSync(process.execPath,['scripts/verify-install-state.mjs'],{stdio:'inherit'});process.exit(verify.status??1);
