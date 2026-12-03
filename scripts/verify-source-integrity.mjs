import fs from 'node:fs';
import path from 'node:path';
const root=process.cwd();
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const json=p=>JSON.parse(read(p));
const failures=[];
const checks=[];
const check=(ok,message)=>{checks.push({ok,message});if(!ok)failures.push(message)};
const pkg=json('package.json');
const nav=read('packages/workbench-ui/src/navigationConfig.js');
const app=read('packages/workbench-ui/src/App.jsx');
const learning=read('packages/workbench-ui/src/LearningCenter.jsx');
const requiredWorkspaces=['compiler-core','screening-core','task-protocol','task-server','translation-core','workbench-ui'];
for(const name of requiredWorkspaces){
  const file=`packages/${name}/package.json`;
  check(fs.existsSync(file),`工作区存在: ${name}`);
  if(fs.existsSync(file)) check(/^\d+\.\d+\.\d+(?:-dev\.\d+)?$/.test(json(file).version),`工作区版本格式有效: ${name}`);
}
const quoted=[...nav.matchAll(/"([^"]+)"/g)].map(x=>x[1]).filter(x=>x!=='专业');
for(const item of new Set(quoted)) check(app.includes(`page==="${item}"`)||item==='新手教程',`导航有页面映射: ${item}`);
for(const file of ['LearningCenter.jsx','TranslationWorkspace.jsx','TranslationSettingsPage.jsx','ProjectCorePage.jsx','ProjectPages.jsx']) check(fs.existsSync(`packages/workbench-ui/src/${file}`),`关键页面存在: ${file}`);
check(learning.includes('setProject(current=>reviewStructuralRoleCandidate(current'), '学习中心结构审核使用最新项目状态');
check(app.includes('<LearningCenter'), '学习中心入口已经接入');
check(app.includes('<TranslationWorkspace'), '翻译任务入口已经接入');
for(const token of ['sourceLanguage','targetLanguage']) check(read('packages/translation-core/src/types.ts').includes(token),`翻译协议包含 ${token}`);
const forbidden=[];
for(const base of ['packages','scripts']) for(const entry of fs.readdirSync(path.join(root,base),{recursive:true,withFileTypes:true})) { if(entry.isFile()&&/\.(db|sqlite|sqlite3)$/.test(entry.name))forbidden.push(entry.name); }
check(forbidden.length===0,'源码包未混入运行数据库文件');
console.log(JSON.stringify({version:pkg.version,passed:checks.filter(x=>x.ok).length,failed:failures.length,checks},null,2));
if(failures.length)process.exit(1);
