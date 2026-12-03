import{jsonRequest}from"./http.js";
import{ProviderError}from"./types.js";
export interface DiscoveredModel{id:string;ownedBy?:string;contextWindow?:number;source:"OPENAI_MODELS"|"OLLAMA_TAGS"|"MANUAL";}
export interface ModelDiscoveryConfig{baseUrl:string;apiKey?:string;mode:"AUTO"|"OPENAI_MODELS"|"OLLAMA_TAGS";timeoutMs?:number;providerId?:string;}

// Ollama 的 /api/tags 不返回上下文长度，需要逐模型调用 /api/show，
// 从 model_info 中以 ".context_length" 结尾的字段读取（如 llama.context_length）。
// 单个模型探测失败时静默忽略，保留 undefined，由前端回退到保守默认值。
async function enrichOllamaContextWindow(base:string,models:DiscoveredModel[],timeoutMs:number,signal?:AbortSignal):Promise<void>{
  const root=base.endsWith("/v1")?base.slice(0,-3):base;
  await Promise.all(models.map(async model=>{
    if(model.contextWindow)return;
    try{
      const info=await jsonRequest<{model_info?:Record<string,unknown>}>(
        `${root}/api/show`,
        {method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({model:model.id,name:model.id})},
        Math.min(timeoutMs,4000),
        signal,
      );
      const modelInfo=info.model_info??{};
      for(const key of Object.keys(modelInfo)){
        if(key.endsWith(".context_length")&&typeof modelInfo[key]==="number"&&(modelInfo[key] as number)>0){
          model.contextWindow=modelInfo[key] as number;
          break;
        }
      }
    }catch{/* 忽略，无法获取上下文长度时前端回退到保守默认值 */}
  }));
}

// LM Studio 的 OpenAI 兼容 /v1/models 不返回上下文长度，但其原生列表接口
// /api/v0/models 直接携带 max_context_length / loaded_context_length，优先一次请求批量补齐；
// 列表失败或缺失时，再逐个回退到详情端点 /api/v0/models/{model} 与 Ollama 兼容 /api/show。
async function enrichLmStudioContextWindow(base:string,models:DiscoveredModel[],headers:Record<string,string>,timeoutMs:number,signal?:AbortSignal):Promise<void>{
  const root=base.endsWith("/v1")?base.slice(0,-3):base;
  try{
    const list=await jsonRequest<{data?:Array<{id?:string;max_context_length?:number;loaded_context_length?:number}>}>(`${root}/api/v0/models`,{headers},Math.min(timeoutMs,4000),signal);
    const byId=new Map<string,{max_context_length?:number;loaded_context_length?:number}>();
    for(const item of list.data??[]){if(item.id)byId.set(item.id,item);}
    for(const model of models){
      if(model.contextWindow)continue;
      const info=byId.get(model.id);
      const cw=info?.max_context_length??info?.loaded_context_length;
      if(typeof cw==="number"&&cw>0)model.contextWindow=cw;
    }
  }catch{/* 列表失败则逐个回退详情端点 */}
  await Promise.all(models.map(async model=>{
    if(model.contextWindow)return;
    try{
      const info=await jsonRequest<{max_context_length?:number;loaded_context_length?:number;context_length?:number}>(`${root}/api/v0/models/${encodeURIComponent(model.id)}`,{headers},Math.min(timeoutMs,4000),signal);
      const cw=info.max_context_length??info.loaded_context_length??info.context_length;
      if(typeof cw==="number"&&cw>0){model.contextWindow=cw;return;}
    }catch{/* 回退 Ollama 兼容端点 */}
    try{
      const info=await jsonRequest<{model_info?:Record<string,unknown>}>(`${root}/api/show`,{method:"POST",headers:{"content-type":"application/json",...headers},body:JSON.stringify({model:model.id,name:model.id})},Math.min(timeoutMs,4000),signal);
      const modelInfo=info.model_info??{};
      for(const key of Object.keys(modelInfo)){
        if(key.endsWith(".context_length")&&typeof modelInfo[key]==="number"&&(modelInfo[key] as number)>0){model.contextWindow=modelInfo[key] as number;break;}
      }
    }catch{/* 忽略，无法获取上下文长度时前端回退到保守默认值 */}
  }));
}

export async function discoverModels(config:ModelDiscoveryConfig,signal?:AbortSignal):Promise<DiscoveredModel[]>{
  const base=config.baseUrl.replace(/\/$/,"");
  const headers:Record<string,string>={...(config.apiKey?{authorization:`Bearer ${config.apiKey}`}:{})};
  const attempts=config.mode==="AUTO"?["OPENAI_MODELS","OLLAMA_TAGS"]as const:[config.mode];
  const timeoutMs=config.timeoutMs??15000;
  const errors:string[]=[];
  for(const mode of attempts){
    try{
      if(mode==="OPENAI_MODELS"){
        const path=base.endsWith("/v1")?`${base}/models`:`${base}/v1/models`;
        const result=await jsonRequest<{data?:Array<{id:string;owned_by?:string;context_window?:number}>}>(path,{headers},timeoutMs,signal);
        if(!Array.isArray(result.data))throw new ProviderError("/v1/models 缺少 data 数组","MODEL_DISCOVERY_SHAPE");
        const models:DiscoveredModel[]=result.data.filter(x=>x?.id).map(x=>({id:x.id,...(x.owned_by?{ownedBy:x.owned_by}:{}),...(x.context_window?{contextWindow:x.context_window}:{}),source:"OPENAI_MODELS"}));
        if(config.mode==="AUTO")await enrichOllamaContextWindow(base,models,timeoutMs,signal);
        else if(config.providerId==="lm-studio")await enrichLmStudioContextWindow(base,models,headers,timeoutMs,signal);
        return models;
      }
      const root=base.endsWith("/v1")?base.slice(0,-3):base;
      const result=await jsonRequest<{models?:Array<{name:string;details?:{parameter_size?:string}}>}>(`${root}/api/tags`,{},timeoutMs,signal);
      if(!Array.isArray(result.models))throw new ProviderError("Ollama /api/tags 缺少 models 数组","MODEL_DISCOVERY_SHAPE");
      const models:DiscoveredModel[]=result.models.filter(x=>x?.name).map(x=>({id:x.name,source:"OLLAMA_TAGS"}));
      await enrichOllamaContextWindow(base,models,timeoutMs,signal);
      return models;
    }catch(error){
      errors.push(`${mode}:${error instanceof Error?error.message:String(error)}`);
    }
  }
  throw new ProviderError(`模型发现失败: ${errors.join(" | ")}`,"MODEL_DISCOVERY_FAILED");
}