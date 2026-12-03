export function providerRuntimeConfig(settings){
  return {id:settings.provider,endpoint:settings.modelEndpoint??settings.endpoint,model:settings.model,apiKey:settings.apiKey,region:settings.region,timeoutMs:Number(settings.timeoutMs)||15000,teamMode:Boolean(settings.teamMode),reasoningEffort:settings.reasoningEffort||undefined};
}
export async function probeProviderSettings(settings,{apiBaseUrl="/api/v1",token=""}={}){
  const response=await fetch(`${apiBaseUrl}/providers/probe`,{method:"POST",headers:{"content-type":"application/json",...(token?{authorization:`Bearer ${token}`}:{})},body:JSON.stringify(providerRuntimeConfig(settings))});
  const data=await response.json().catch(()=>({}));
  if(!response.ok)throw new Error(data.error||`Provider API ${response.status}`);
  return data;
}
export async function discoverModelsServer(config,{apiBaseUrl="/api/v1",token=""}={}){
  const response=await fetch(`${apiBaseUrl}/providers/discover-models`,{method:"POST",headers:{"content-type":"application/json",...(token?{authorization:`Bearer ${token}`}:{})},body:JSON.stringify(config)});
  const data=await response.json().catch(()=>({}));
  if(!response.ok)throw new Error(data.error||`Provider API ${response.status}`);
  return data.models??[];
}
export async function loadProviderConfig({apiBaseUrl="/api/v1",token=""}={}){
  const response=await fetch(`${apiBaseUrl}/providers/config`,{method:"GET",headers:{...(token?{authorization:`Bearer ${token}`}:{})}});
  const data=await response.json().catch(()=>({}));
  if(!response.ok)throw new Error(data.error||`Provider 配置 API ${response.status}`);
  return data;
}
export async function saveProviderConfig(config,{apiBaseUrl="/api/v1",token=""}={}){
  const response=await fetch(`${apiBaseUrl}/providers/config`,{method:"PUT",headers:{"content-type":"application/json",...(token?{authorization:`Bearer ${token}`}:{})},body:JSON.stringify(config)});
  const data=await response.json().catch(()=>({}));
  if(!response.ok)throw new Error(data.error||`Provider 配置 API ${response.status}`);
  return data;
}
export async function deleteProviderConfig({apiBaseUrl="/api/v1",token=""}={}){
  const response=await fetch(`${apiBaseUrl}/providers/config/delete`,{method:"POST",headers:{"content-type":"application/json",...(token?{authorization:`Bearer ${token}`}:{})},body:JSON.stringify({})});
  const data=await response.json().catch(()=>({}));
  if(!response.ok)throw new Error(data.error||`Provider 配置 API ${response.status}`);
  return data;
}
export async function saveBackupProviderConfig(config,{apiBaseUrl="/api/v1",token=""}={}){
  const response=await fetch(`${apiBaseUrl}/providers/backup-config`,{method:"PUT",headers:{"content-type":"application/json",...(token?{authorization:`Bearer ${token}`}:{})},body:JSON.stringify(config)});
  const data=await response.json().catch(()=>({}));
  if(!response.ok)throw new Error(data.error||`备选 Provider 配置 API ${response.status}`);
  return data;
}
export async function deleteBackupProviderConfig(id,{apiBaseUrl="/api/v1",token=""}={}){
  const response=await fetch(`${apiBaseUrl}/providers/backup-config/delete`,{method:"POST",headers:{"content-type":"application/json",...(token?{authorization:`Bearer ${token}`}:{})},body:JSON.stringify({id})});
  const data=await response.json().catch(()=>({}));
  if(!response.ok)throw new Error(data.error||`备选 Provider 配置 API ${response.status}`);
  return data;
}