import fs from 'node:fs';import path from 'node:path';
const base='packages/workbench-ui',src=path.join(base,'src'),main=fs.readFileSync(path.join(src,'main.jsx'),'utf8'),html=fs.readFileSync(path.join(base,'index.html'),'utf8'),app=fs.readFileSync(path.join(src,'App.jsx'),'utf8');
const tests=[];const check=(ok,message)=>tests.push({ok,message});
check(html.includes('id="root"'),'HTML 包含 React 根节点');
check(html.includes('stwb-boot-placeholder'),'脚本加载前显示启动占位内容');
check(html.includes('<noscript>'),'禁用 JavaScript 时显示明确提示');
check(main.includes('renderBootFailure'),'React 挂载前异常有可见降级页');
check(main.includes('unhandledrejection'),'启动阶段 Promise 拒绝有可见降级页');
check(main.includes('requestAnimationFrame(()=>{rootMounted=true})'),'仅在首帧渲染后结束启动期错误捕获');
check(main.includes('缺少 #root 挂载节点'),'根节点缺失时给出明确错误');
check(app.includes('class WorkbenchErrorBoundary'),'React 渲染阶段存在错误边界');
const missing=[];for(const file of fs.readdirSync(src).filter(x=>/\.(js|jsx)$/.test(x))){const text=fs.readFileSync(path.join(src,file),'utf8');for(const match of text.matchAll(/from\s+["'](\.\.?\/[^"']+)["']/g)){let target=path.resolve(src,path.dirname(file),match[1]);if(!path.extname(target)){if(fs.existsSync(target+'.js'))target+='.js';else if(fs.existsSync(target+'.jsx'))target+='.jsx';}if(!fs.existsSync(target))missing.push(`${file}: ${match[1]}`)}}
check(missing.length===0,`本地模块导入完整${missing.length?`: ${missing.join(', ')}`:''}`);
const failed=tests.filter(x=>!x.ok),report={schema:'stwb.ui-entry-verification.v1',ok:failed.length===0,passed:tests.length-failed.length,failed:failed.length,tests};fs.mkdirSync('verify-results',{recursive:true});fs.writeFileSync('verify-results/ui-entry.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));if(failed.length)process.exit(1);
