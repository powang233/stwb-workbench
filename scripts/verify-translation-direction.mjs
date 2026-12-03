import {createTranslationJob} from '../packages/workbench-ui/src/translationJobState.js';
import {ensurePersistentJob} from '../packages/workbench-ui/src/translationJobRuntime.js';
const tests=[];const check=(ok,message)=>tests.push({ok,message});
const task={id:'verify-language-direction',projectHash:'p',units:[],sourceLanguage:'ja',targetLanguage:'zh-Hans'};
const job=ensurePersistentJob(task,null,{sourceLanguage:'ja',targetLanguage:'zh-Hans'});
check(job.sourceLanguage==='ja','持久化源语言');check(job.targetLanguage==='zh-Hans','持久化目标语言');
const direct=createTranslationJob({id:'direct',projectHash:'p',units:[],providerId:'browser',sourceLanguage:'auto',targetLanguage:'en'});check(direct.sourceLanguage==='auto','自动检测作为显式源语言持久化');
let sourceBlocked=false,targetBlocked=false;try{ensurePersistentJob({...task,sourceLanguage:'en'},job,{sourceLanguage:'en',targetLanguage:'zh-Hans'})}catch{sourceBlocked=true}try{ensurePersistentJob({...task,targetLanguage:'en'},job,{sourceLanguage:'ja',targetLanguage:'en'})}catch{targetBlocked=true}
check(sourceBlocked,'源语言改变时阻止错误续跑');check(targetBlocked,'目标语言改变时阻止错误续跑');
const failed=tests.filter(x=>!x.ok),report={schema:'stwb.translation-direction-verification.v1',ok:failed.length===0,passed:tests.length-failed.length,failed:failed.length,tests};
await import('node:fs').then(({default:fs})=>{fs.mkdirSync('verify-results',{recursive:true});fs.writeFileSync('verify-results/translation-direction.json',JSON.stringify(report,null,2)+'\n')});console.log(JSON.stringify(report,null,2));if(failed.length)process.exit(1);
