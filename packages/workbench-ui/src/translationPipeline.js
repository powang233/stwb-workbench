import {mixedLanguageInstruction,mixedLanguageProfile,validateMixedLanguageTranslation} from "./mixedLanguage.js";
const TOKEN_RE=/(\$\{[A-Za-z_][\w.-]*\}|\{[A-Za-z_][\w.-]*\}|%[A-Za-z_][\w.-]*%|\[[^\[\]]+\]|#[A-Za-z_][\w.-]*|\\[A-Za-z]+\[[^\]]*\])/g;

export function selectTerminology(text,glossary=[]){
  const value=String(text||"");
  return glossary.filter(x=>x?.source&&x?.target&&(value.includes(x.source)||(x.aliases||[]).some(a=>value.includes(a)))).map(x=>({id:x.id,kind:x.kind||"TERM",source:x.source,target:x.target,aliases:x.aliases||[],note:x.note||"",style:x.style||""}));
}
export function protectText(text){
  const tokens=[];
  const protectedText=String(text||"").replace(TOKEN_RE,match=>{const key=`__STWB_TOKEN_${tokens.length}__`;tokens.push({key,value:match});return key});
  return {protectedText,tokens};
}
export function restoreText(text,tokens=[]){let value=String(text||"");for(const token of tokens)value=value.split(token.key).join(token.value);return value}
function occurrenceCount(text,needle){if(!needle)return 0;let count=0,from=0;while((from=String(text).indexOf(needle,from))>=0){count++;from+=needle.length;}return count;}
export function validateTranslation(source,target,terms=[],tokens=[]){
  const sourceText=String(source),targetText=String(target);
  const tokenCountViolations=[];
  for(const value of [...new Set(tokens.map(x=>x.value))]){const expected=occurrenceCount(sourceText,value),actual=occurrenceCount(targetText,value);if(actual!==expected)tokenCountViolations.push({token:value,expected,actual});}
  const missingTokens=tokenCountViolations.filter(x=>x.actual<x.expected).map(x=>x.token);
  const duplicatedTokens=tokenCountViolations.filter(x=>x.actual>x.expected).map(x=>x.token);
  const terminologyViolations=terms.filter(x=>sourceText.includes(x.source)&&!targetText.includes(x.target)).map(x=>({source:x.source,expected:x.target,kind:x.kind}));
  return {ok:tokenCountViolations.length===0&&terminologyViolations.length===0,missingTokens,duplicatedTokens,tokenCountViolations,terminologyViolations};
}
export function normalizeTerminologyCandidates(items=[]){
  return items.filter(x=>x&&x.source&&x.target).map((x,index)=>({
    id:x.id||`candidate-${Date.now()}-${index}`,
    kind:x.kind==="PERSON"?"PERSON":"TERM",
    source:String(x.source).trim(),target:String(x.target).trim(),
    aliases:Array.isArray(x.aliases)?x.aliases:[],
    note:x.note||"",style:x.style||"",confidence:Number(x.confidence)||0.5,
    evidence:x.evidence||"translation-response"
  })).filter(x=>x.source&&x.target&&x.source!==x.target);
}
export function mergeTerminologyCandidate(glossary=[],candidate){
  const found=glossary.find(x=>x.source===candidate.source||x.id===candidate.id);
  if(found)return glossary.map(x=>x===found?{...x,target:candidate.target||x.target,kind:candidate.kind||x.kind,aliases:[...new Set([...(x.aliases||[]),...(candidate.aliases||[])])],note:candidate.note||x.note,style:candidate.style||x.style}:x);
  return [...glossary,{id:`manual-${Date.now()}-${Math.random().toString(36).slice(2,8)}`,kind:candidate.kind||"TERM",source:candidate.source,target:candidate.target,aliases:candidate.aliases||[],note:candidate.note||"翻译过程中确认",style:candidate.style||""}];
}
export function buildModelMessages({text,sourceLanguage="auto",targetLanguage="zh-Hans",terms=[],kind="通用文本",speaker=""}){
  const rules=terms.map((x,i)=>`${i+1}. ${x.source} => ${x.target}${x.kind==="PERSON"?"（人物名）":""}${x.style?`；语气：${x.style}`:""}`).join("\n")||"（本段未命中人物或术语）";
  return [{role:"system",content:`你是脚本本地化翻译器。将${sourceLanguage}翻译为${targetLanguage}。当前文本类型：${kind}。${speaker?`说话者：${speaker}。`:""}必须保持所有 __STWB_TOKEN_n__ 占位符原样、数量不变，只返回译文，不要解释。严格采用人物与术语表：\n${rules}。同时识别本段首次出现、值得跨句保持一致的人物名与专有术语；代理应在 terminologyCandidates 中返回候选，不要因此改变 translation 字段格式。`},{role:"user",content:text}];
}
export function loadTranslationSettings(){const defaults={endpoint:"/api/translate",modelEndpoint:"",provider:"model-proxy",model:"",contextWindow:0,reasoningEffort:"",sourceLanguage:"auto",targetLanguage:"zh-Hans",timeoutMs:45000,mixedLanguagePolicy:"preserve-foreign-quotes",reviewUseTranslationModel:true,reviewEndpoint:"",reviewProvider:"",reviewModel:"",modelRoutes:{}};try{const saved=JSON.parse(localStorage.getItem("stwb.translationSettings")||"{}");if(typeof saved.endpoint==="string"&&/^https?:\/\//i.test(saved.endpoint)&&!saved.modelEndpoint){saved.modelEndpoint=saved.endpoint;saved.endpoint="/api/translate";}return {...defaults,...saved}}catch{return defaults}}
export function saveTranslationSettings(settings){localStorage.setItem("stwb.translationSettings",JSON.stringify(settings))}
export function classifyTranslationProviderError(error){const status=Number(error?.status||0);const code=String(error?.code||"").toUpperCase();if(code==="OUTPUT_MISMATCH")return {code:"OUTPUT_MISMATCH",retryable:false,retryAfterMs:null,message:"模型输出数量不匹配（建议减小每批条数后重试）"};if(code==="EMPTY_RESPONSE")return {code:"EMPTY_RESPONSE",retryable:true,retryAfterMs:null,message:"模型响应为空"};if(code==="INVALID_MODEL_OUTPUT")return {code:"INVALID_MODEL_OUTPUT",retryable:true,retryAfterMs:null,message:"模型输出不是 JSON 数组"};if(code==="ABORTED"||error?.name==="AbortError"||/超时|timeout/i.test(String(error?.message||"")))return {code:"TIMEOUT",retryable:true,retryAfterMs:null,message:"翻译请求超时"};if(status===401)return {code:"AUTHENTICATION",retryable:false,retryAfterMs:null,message:"翻译服务认证失败，请检查 API 密钥"};if(status===403)return {code:"FORBIDDEN",retryable:false,retryAfterMs:null,message:"翻译服务拒绝访问，请检查权限、区域或模型授权"};if(status===429){const raw=error?.retryAfter,seconds=Number(raw),date=Date.parse(raw);return {code:"RATE_LIMIT",retryable:true,retryAfterMs:Number.isFinite(seconds)?Math.max(0,seconds*1000):Number.isFinite(date)?Math.max(0,date-Date.now()):null,message:"翻译服务限流"};}if([408,425,500,502,503,504].includes(status))return {code:`HTTP_${status}`,retryable:true,retryAfterMs:null,message:`翻译服务暂时不可用（HTTP ${status}）`};if(status>=400)return {code:`HTTP_${status}`,retryable:false,retryAfterMs:null,message:`翻译服务返回不可重试错误（HTTP ${status}）`};if(error?.retryable===false)return {code:"INVALID_RESPONSE",retryable:false,retryAfterMs:null,message:String(error?.message||"翻译响应无效")};if(/Failed to fetch/i.test(String(error?.message||"")))return {code:"NETWORK",retryable:true,retryAfterMs:null,message:"翻译服务无法连接：请确认翻译服务已启动（本地任务服务器 http://127.0.0.1:4178）或已配置可直连的翻译端点"};return {code:"NETWORK",retryable:true,retryAfterMs:null,message:String(error?.message||"翻译网络错误")};}
export function translationRetryDelay(error,attempt,{baseMs=1000,maxMs=8000,jitter=0}={}){const classified=classifyTranslationProviderError(error);if(!classified.retryable)return null;if(classified.retryAfterMs!==null)return Math.min(maxMs,classified.retryAfterMs);const delay=Math.min(maxMs,baseMs*Math.pow(2,Math.max(0,attempt))),spread=delay*Math.max(0,Math.min(1,jitter));return Math.round(delay-spread+Math.random()*spread*2);}
export async function runTranslationWithRetry(operation,{maxAttempts=4,baseMs=1000,maxMs=8000,jitter=.2,onAttempt=()=>{}}={}){let lastError;for(let attempt=0;attempt<maxAttempts;attempt++){try{onAttempt({attempt:attempt+1,maxAttempts});return await operation(attempt);}catch(error){lastError=error;const classification=classifyTranslationProviderError(error),delay=translationRetryDelay(error,attempt,{baseMs,maxMs,jitter});onAttempt({attempt:attempt+1,maxAttempts,error,classification,nextDelayMs:delay});if(!classification.retryable||attempt===maxAttempts-1)throw Object.assign(error,{classification});await new Promise(resolve=>setTimeout(resolve,delay));}}throw lastError;}

function friendlyTranslationError(error,timeoutMessage){if(error?.name==="AbortError")return new Error(timeoutMessage);if(/Failed to fetch/i.test(String(error?.message||"")))return new Error("翻译服务无法连接：请确认翻译服务已启动（本地任务服务器 http://127.0.0.1:4178）或已配置可直连的翻译端点");return error}
function directProviderConfig(settings){if(!settings?.provider||settings.provider==="model-proxy"||settings.provider==="bing-web"||settings.provider==="google-web")return undefined;return{id:settings.provider,endpoint:settings.modelEndpoint||"",model:settings.model||"",apiKey:settings.apiKey||"",region:settings.region||"",reasoningEffort:settings.reasoningEffort||undefined};}
export async function translateWithContext({text,glossary=[],kind="通用文本",speaker="",styleContext=null,idempotencyKey=null,settings=loadTranslationSettings()}){
  if(!text?.trim())throw new Error("请输入原文");
  if(!settings.endpoint)throw new Error("请先配置翻译代理地址");
  const terms=selectTerminology(text,glossary);const {protectedText,tokens}=protectText(text);
  const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),Number(settings.timeoutMs)||45000);
  const payload={schema:"stwb.translation-request.v1",provider:settings.provider,providerConfig:directProviderConfig(settings),sourceLanguage:settings.sourceLanguage,targetLanguage:settings.targetLanguage,kind,speaker,text:protectedText,terminology:terms,messages:settings.provider==="model-proxy"?buildModelMessages({text:protectedText,sourceLanguage:settings.sourceLanguage,targetLanguage:settings.targetLanguage,terms,kind,speaker}):undefined,protectedTokens:tokens.map(x=>x.key),mixedLanguagePolicy:settings.mixedLanguagePolicy||"preserve-foreign-quotes",mixedLanguageProfile:mixedLanguageProfile(text,settings.sourceLanguage,settings.mixedLanguagePolicy),mixedLanguageInstruction:mixedLanguageInstruction(settings.mixedLanguagePolicy),styleContext:styleContext||{projectStyle:{},approvedExamples:[]},idempotencyKey};
  try{const response=await fetch(settings.endpoint,{method:"POST",headers:{"Content-Type":"application/json",...(idempotencyKey?{"Idempotency-Key":idempotencyKey}: {})},body:JSON.stringify(payload),signal:controller.signal});if(!response.ok){let body=null;try{body=await response.json()}catch{}const error=new Error(body?.error||`翻译服务返回 HTTP ${response.status}`);error.status=response.status;error.code=body?.code;error.retryable=body?.retryable;error.retryAfter=response.headers.get("Retry-After");error.response=response;throw error;}const data=await response.json();const raw=data.translation??data.text??data.output;if(typeof raw!=="string")throw new Error("翻译响应缺少 translation/text/output 字段");const translation=restoreText(raw,tokens);const terminologyCandidates=normalizeTerminologyCandidates(data.terminologyCandidates||data.glossaryCandidates||[]).filter(x=>!glossary.some(g=>g.source===x.source&&g.target===x.target));const baseValidation=validateTranslation(text,translation,terms,tokens),mixedValidation=validateMixedLanguageTranslation(text,translation,settings.sourceLanguage,settings.mixedLanguagePolicy);return {translation,terms,terminologyCandidates,validation:{...baseValidation,mixedLanguage:mixedValidation,ok:baseValidation.ok&&mixedValidation.ok,requiresReview:mixedValidation.requiresReview},usage:data.usage??null,raw:data};}catch(error){throw friendlyTranslationError(error,"翻译请求超时")}finally{clearTimeout(timer)}
}

export async function translateBatchWithContext({items,glossary=[],settings=loadTranslationSettings()}){
  if(!Array.isArray(items)||!items.length)throw new Error("批次不能为空");
  if(!settings.endpoint)throw new Error("请先配置翻译代理地址");
  const prepared=items.map(item=>{const text=item.text??item.source??"",terms=selectTerminology(text,glossary),protectedValue=protectText(text);return {item,text,terms,...protectedValue};});
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),Number(settings.timeoutMs)||45000);
  const payload={schema:"stwb.translation-batch-request.v1",provider:settings.provider,providerConfig:directProviderConfig(settings),sourceLanguage:settings.sourceLanguage,targetLanguage:settings.targetLanguage,items:prepared.map(({item,protectedText,tokens,terms})=>({id:item.unitId||item.id,text:protectedText,kind:item.label||item.kind||"通用文本",speaker:item.speaker||"",terminology:terms,protectedTokens:tokens.map(token=>token.key),mixedLanguageProfile:mixedLanguageProfile(item.text??item.source??"",settings.sourceLanguage,settings.mixedLanguagePolicy)})),mixedLanguagePolicy:settings.mixedLanguagePolicy||"preserve-foreign-quotes",mixedLanguageInstruction:mixedLanguageInstruction(settings.mixedLanguagePolicy)};
  try{
    const response=await fetch(settings.endpoint,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload),signal:controller.signal});
    if(!response.ok){let body=null;try{body=await response.json()}catch{}const error=new Error(body?.error||`翻译服务返回 HTTP ${response.status}`);error.status=response.status;error.code=body?.code;error.retryable=body?.retryable;error.retryAfter=response.headers.get("Retry-After");error.response=response;throw error;}
    const data=await response.json(),rawItems=data.translations??data.items??data.results;
    if(!Array.isArray(rawItems)||rawItems.length!==prepared.length)throw Object.assign(new Error(`批量翻译返回数量不一致: 期望 ${prepared.length}，实际 ${Array.isArray(rawItems)?rawItems.length:"非数组"}`),{retryable:false});
    const results=prepared.map((preparedItem,index)=>{const rawItem=rawItems[index],raw=typeof rawItem==="string"?rawItem:rawItem?.translation??rawItem?.text??rawItem?.output;if(typeof raw!=="string")throw Object.assign(new Error(`批量翻译第 ${index+1} 项缺少译文`),{retryable:false});const translation=restoreText(raw,preparedItem.tokens);const baseValidation=validateTranslation(preparedItem.text,translation,preparedItem.terms,preparedItem.tokens),mixedValidation=validateMixedLanguageTranslation(preparedItem.text,translation,settings.sourceLanguage,settings.mixedLanguagePolicy);return {unitId:preparedItem.item.unitId||preparedItem.item.id,translation,terms:preparedItem.terms,validation:{...baseValidation,mixedLanguage:mixedValidation,ok:baseValidation.ok&&mixedValidation.ok,requiresReview:mixedValidation.requiresReview},raw:typeof rawItem==="object"?rawItem:data};});
    return {results,usage:data.usage??null,raw:data};
  }catch(error){throw friendlyTranslationError(error,"批量翻译请求超时")}finally{clearTimeout(timer)}
}
export async function translateGroupWithSplit({items,glossary=[],settings=loadTranslationSettings()}){if(!Array.isArray(items)||!items.length)return {results:[],usage:null,raw:null};const splitCodes=new Set(["OUTPUT_MISMATCH","INVALID_MODEL_OUTPUT","EMPTY_RESPONSE"]);const queue=[items];const results=[];let usage=null;let raw=null;while(queue.length){const group=queue.pop();try{const batch=await translateBatchWithContext({items:group,glossary,settings});results.push(...batch.results);usage=usage??batch.usage;raw=raw??batch.raw;}catch(error){const code=String(error?.code||"").toUpperCase();const mismatch=/数量不一致|数量不匹配/i.test(String(error?.message||""));if(group.length>1&&(splitCodes.has(code)||mismatch)){const mid=Math.ceil(group.length/2);queue.push(group.slice(mid),group.slice(0,mid));}else throw error;}}return {results,usage,raw};}
export function groupTranslationItems(items,maxChars,maxItems=50){
  const itemLimit=Math.max(1,Math.floor(Number(maxItems)||50));const groups=[];let current=[],chars=0;
  for(const item of items){
    const text=item.text??item.source??"";
    const length=Math.max(1,String(text).length);
    if(current.length&&(chars+length>maxChars||current.length>=itemLimit)){groups.push(current);current=[];chars=0;}
    current.push(item);chars+=length;
  }
  if(current.length)groups.push(current);
  return groups;
}
export async function translateItemsBatchedWithContext({items,glossary=[],settings=loadTranslationSettings(),onProgress=null}){
  if(!Array.isArray(items)||!items.length)throw new Error("批次不能为空");
  const providerId=settings.providerId||settings.provider||"model-proxy";
  const maxChars=providerRequestCharacterLimit(providerId,settings.contextWindow);
  const groups=groupTranslationItems(items,maxChars,providerBatchItemLimit(providerId));
  const results=[];let lastRaw=null;
  for(let i=0;i<groups.length;i++){
    if(onProgress)onProgress({group:i+1,total:groups.length,items:groups[i].length,characterLimit:maxChars});
    const batch=await translateBatchWithContext({items:groups[i],glossary,settings});
    lastRaw=batch.raw;results.push(...batch.results);
  }
  return {results,groupCount:groups.length,segmentLimit:maxChars,providerId,raw:lastRaw};
}

// 不同翻译服务类型的单次请求字符上限，用于超长原文自动分段：
// - 网页翻译（实验性匿名代理）：单请求上限很小
// - 机器翻译 API：Azure / Google / 自定义服务
// - 模型提供商：云端 OpenAI 兼容模型（上下文窗口较大）
// - 本地模型：Ollama / LM Studio 上下文窗口通常较小，保守拆分
const PROVIDER_CHARACTER_LIMITS={
  "bing-web":1500,
  "google-web":1500,
  "azure-translator":5000,
  "google-cloud-v2":30000,
  "custom-rest":12000,
  "openai-compatible":12000,
  "model-proxy":12000,
  "ollama":8000,
  "lm-studio":8000,
};
export function providerRequestCharacterLimit(providerId,contextWindow){const hard=PROVIDER_CHARACTER_LIMITS[providerId]??30000;const dynamic=Number(contextWindow)>0?Math.floor(Number(contextWindow)*0.4):0;return dynamic>0?Math.min(hard,dynamic):hard;}
const PROVIDER_BATCH_ITEM_LIMITS={"bing-web":10,"google-web":10,"azure-translator":25,"google-cloud-v2":100,"custom-rest":50,"openai-compatible":10,"model-proxy":10,"ollama":10,"lm-studio":10};export function providerBatchItemLimit(providerId){return PROVIDER_BATCH_ITEM_LIMITS[providerId]??50;}
export function estimateTranslationTokenCost(texts){const total=(Array.isArray(texts)?texts:[texts]).reduce((n,t)=>n+(String(t??"").length||0),0);return Math.max(1,Math.ceil(total*1.5));}
function splitLongLineBySentences(text,maxChars){
  const pieces=[];let remaining=String(text??"");
  const boundaries=["。","！","？","；","!","?",";","…"];
  while(remaining.length>maxChars){
    const window=remaining.slice(0,maxChars);let cut=-1;
    for(const sep of boundaries){const idx=window.lastIndexOf(sep);if(idx>cut)cut=idx;}
    if(cut<Math.floor(maxChars/3)){const space=window.lastIndexOf(" ");cut=space>=Math.floor(maxChars/3)?space:maxChars-1;}
    pieces.push(remaining.slice(0,cut+1));
    remaining=remaining.slice(cut+1).trimStart();
  }
  if(remaining)pieces.push(remaining);
  return pieces;
}
export function splitTextForTranslation(text,maxChars){
  const value=String(text??"");
  if(maxChars<=0||value.length<=maxChars)return {segments:[value],joinWith:"\n"};
  if(!value.includes("\n"))return {segments:splitLongLineBySentences(value,maxChars),joinWith:""};
  const segments=[];let buffer="";
  for(const line of value.split("\n")){
    if(line.length>maxChars){
      if(buffer){segments.push(buffer);buffer="";}
      for(const piece of splitLongLineBySentences(line,maxChars))segments.push(piece);
      continue;
    }
    if(buffer&&buffer.length+1+line.length>maxChars){segments.push(buffer);buffer=line;}
    else buffer=buffer?buffer+"\n"+line:line;
  }
  if(buffer)segments.push(buffer);
  return {segments,joinWith:"\n"};
}
export function mergeSegmentedTranslationResults(results,joinWith){
  const translation=results.map(r=>r.translation).join(joinWith);
  const terms=[],seenTermIds=new Set(),terminologyCandidates=[],seenCandidateKeys=new Set();
  for(const r of results){
    for(const t of r.terms||[])if(!seenTermIds.has(t.id)){seenTermIds.add(t.id);terms.push(t);}
    for(const c of r.terminologyCandidates||[]){const key=`${c.source}\u0000${c.target}`;if(!seenCandidateKeys.has(key)){seenCandidateKeys.add(key);terminologyCandidates.push(c);}}
  }
  const missingTokens=[...new Set(results.flatMap(r=>r.validation?.missingTokens||[]))];
  const duplicatedTokens=[...new Set(results.flatMap(r=>r.validation?.duplicatedTokens||[]))];
  const tokenCountViolations=results.flatMap(r=>r.validation?.tokenCountViolations||[]);
  const terminologyViolations=results.flatMap(r=>r.validation?.terminologyViolations||[]);
  const mixedViolations=results.flatMap(r=>r.validation?.mixedLanguage?.violations||[]);
  const mixedProfiles=results.map(r=>r.validation?.mixedLanguage?.profile).filter(Boolean);
  const mixedLanguage={ok:mixedViolations.length===0,violations:mixedViolations,profile:mixedProfiles[0]||null,requiresReview:mixedProfiles.some(p=>p?.requiresReview)||mixedViolations.length>0};
  const ok=missingTokens.length===0&&duplicatedTokens.length===0&&terminologyViolations.length===0&&mixedLanguage.ok;
  return {translation,terms,terminologyCandidates,validation:{ok,missingTokens,duplicatedTokens,tokenCountViolations,terminologyViolations,mixedLanguage,requiresReview:mixedLanguage.requiresReview},raw:results[results.length-1]?.raw};
}
export async function translateSegmentedWithContext({text,glossary=[],kind="通用文本",speaker="",styleContext=null,idempotencyKey=null,settings=loadTranslationSettings(),onProgress=null}){
  const providerId=settings.providerId||settings.provider||"model-proxy";
  const maxChars=providerRequestCharacterLimit(providerId,settings.contextWindow);
  const {segments,joinWith}=splitTextForTranslation(text,maxChars);
  const results=[];
  for(let i=0;i<segments.length;i++){
    if(onProgress)onProgress({segment:i+1,total:segments.length,characters:segments[i].length});
    const segmentKey=idempotencyKey&&segments.length>1?`${idempotencyKey}:seg-${i+1}`:idempotencyKey;
    results.push(await translateWithContext({text:segments[i],glossary,kind,speaker,styleContext,idempotencyKey:segmentKey,settings}));
  }
  const merged=segments.length>1?mergeSegmentedTranslationResults(results,joinWith):results[0];
  return {...merged,segmentCount:segments.length,segmentLimit:maxChars,providerId};
}