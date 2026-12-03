import React,{useState,useEffect} from "react";
import {useProject} from "./ProjectContext.jsx";
import {probeProviderSettings,discoverModelsServer,loadProviderConfig,saveProviderConfig,deleteProviderConfig,saveBackupProviderConfig,deleteBackupProviderConfig} from "./providerProbe.js";
import {BUILTIN_TRANSLATION_PROVIDERS,exportProviderConfig,importProviderConfig} from "@stwb/translation-core";
import {loadTranslationSettings,saveTranslationSettings} from "./translationPipeline.js";

const card={background:"white",border:"1px solid #e2e8f0",borderRadius:18,padding:18};
const input={width:"100%",boxSizing:"border-box",border:"1px solid #cbd5e1",borderRadius:9,padding:"9px 10px"};
const btn={border:0,borderRadius:9,padding:"9px 12px",fontWeight:700,cursor:"pointer"};
const sectionHeader={width:"100%",display:"flex",justifyContent:"space-between",alignItems:"center",gap:12,background:"transparent",border:0,cursor:"pointer",padding:0,textAlign:"left",boxSizing:"border-box"};

function descriptorFor(id){return BUILTIN_TRANSLATION_PROVIDERS.find(x=>x.id===id)||BUILTIN_TRANSLATION_PROVIDERS[0];}
function runtimeProviderFor(id){const item=descriptorFor(id);return item.kind==="MODEL"?"model-proxy":item.id;}
function formatContextWindow(n){const v=Number(n);if(!v)return "";return v>=1000?Math.round(v/1000)+"K":String(v);}
function makeDraft(providerId,existing={}){
  const item=descriptorFor(providerId);
  const savedEndpoint=existing.modelEndpoint&&String(existing.modelEndpoint).trim();
  return {
    providerId,
    provider:runtimeProviderFor(providerId),
    loadMode:existing.loadMode||item.loadModes?.[0]||"REMOTE_API",
    modelEndpoint:savedEndpoint?existing.modelEndpoint:(item.defaultEndpoint||""),
    model:existing.model||"",
    contextWindow:Number(existing.contextWindow)||0,
    reasoningEffort:existing.reasoningEffort||"",
    apiKey:"",
    region:"",
  };
}

function ProviderPicker({selectedId,allowExperimental,onSelect}){
  const visible=BUILTIN_TRANSLATION_PROVIDERS.filter(x=>allowExperimental||x.stability!=="EXPERIMENTAL");
  return <div>{visible.map(item=>(<button key={item.id} type="button" onClick={()=>onSelect(item.id)} style={{...btn,width:"100%",textAlign:"left",marginBottom:7,background:selectedId===item.id?"#0f172a":"#f8fafc",color:selectedId===item.id?"white":"#334155"}}><b>{item.name}</b><div style={{fontSize:11,opacity:.7,marginTop:3}}>{item.kind} · {item.stability}</div></button>))}</div>;
}

function ServiceFields({draft,onChange,descriptor,discoveredModels,onDiscover,probing,savedApiKey}){
  const isModel=descriptor?.kind==="MODEL";
  const isAnonymous=descriptor?.stability==="EXPERIMENTAL";
  const isCustomRest=descriptor?.id==="custom-rest";
  const needsApiKey=isModel||isCustomRest||descriptor?.id==="azure-translator"||descriptor?.id==="google-cloud-v2";
  const endpointLabel=isModel?"模型服务地址":"翻译服务地址";
  const endpointPlaceholder=isModel?"本地模型 API，如 http://localhost:2345/v1":isAnonymous?"匿名翻译代理接口，如 http://127.0.0.1:4178/api/v1/anonymous-translate":"翻译 API 接口，如 https://api.example.com/translate";
  return <div style={{display:"grid",gap:13,marginTop:16}}>
    {descriptor?.loadModes?.length>0&&<label>加载方式<select style={input} value={draft.loadMode} onChange={e=>onChange({...draft,loadMode:e.target.value})}>{descriptor.loadModes.map(mode=><option key={mode}>{mode}</option>)}</select></label>}
    <label>{endpointLabel}<input style={input} value={draft.modelEndpoint||""} onChange={e=>onChange({...draft,modelEndpoint:e.target.value})} placeholder={endpointPlaceholder}/></label>
    {needsApiKey&&<label>API Key / Token<input style={input} type="password" value={draft.apiKey||""} onChange={e=>onChange({...draft,apiKey:e.target.value})} placeholder={isModel?(savedApiKey?"已保存，留空保持不变":"保存后持久化到翻译服务后端"):isCustomRest?"可选，将作为 Authorization: Bearer 头发送":"翻译服务认证凭据"}/></label>}
    {isModel&&<label>模型 ID<div style={{display:"grid",gridTemplateColumns:"1fr auto",gap:8}}>{discoveredModels.length>0?<select style={input} value={draft.model||""} onChange={e=>{const hit=discoveredModels.find(m=>m.id===e.target.value);onChange({...draft,model:e.target.value,contextWindow:hit?.contextWindow||draft.contextWindow||0});}}>{!discoveredModels.some(m=>m.id===draft.model)&&draft.model?<option value={draft.model}>{draft.model}（当前）</option>:null}<option value="">— 请选择模型 —</option>{discoveredModels.map(m=><option key={m.id} value={m.id}>{m.id}{m.contextWindow?`（上下文 ${formatContextWindow(m.contextWindow)}）`:""}</option>)}</select>:<><input style={input} value={draft.model||""} onChange={e=>onChange({...draft,model:e.target.value})} placeholder="自动发现或手动填写"/>{onDiscover&&<button type="button" style={btn} onClick={onDiscover}>{probing?"探测中…":"发现模型"}</button>}</>}</div>{draft.contextWindow?<div style={{fontSize:12,color:"#64748b",marginTop:4}}>模型上下文 {formatContextWindow(draft.contextWindow)} tokens，长文本将按此自动分段翻译。</div>:<div style={{fontSize:12,color:"#64748b",marginTop:4}}>发现模型后将自动读取上下文长度，用于长文本自动分段。</div>}</label>}
    {isModel&&<label>推理强度（模型调用强度）<select style={input} value={draft.reasoningEffort||""} onChange={e=>onChange({...draft,reasoningEffort:e.target.value})}><option value="">自动（模型默认，不额外指定）</option><option value="minimal">极简 minimal（最省 Token）</option><option value="low">低 low</option><option value="medium">中 medium</option><option value="high">高 high（最费 Token）</option></select><div style={{fontSize:12,color:"#64748b",marginTop:4}}>仅推理模型（如 OpenAI o 系列、DeepSeek Reasoner）生效：选择后请求将携带 reasoning_effort 并关闭 temperature。普通模型会忽略该参数；留空则保持默认。</div></label>}
    {isAnonymous&&<div style={{fontSize:12,color:"#64748b",lineHeight:1.5}}>匿名网页翻译无需凭据，填写翻译代理地址后直接调用翻译接口。</div>}
    {isCustomRest&&<div style={{fontSize:12,color:"#64748b",lineHeight:1.5}}>自定义 HTTP 翻译接口：接收 sourceLanguage、targetLanguage、texts、glossary，返回 translations 字符串数组。如需鉴权，填写 API Key 后将作为 Authorization: Bearer 头发送。</div>}
    {descriptor?.id==="azure-translator"&&<label>区域<input style={input} value={draft.region||""} onChange={e=>onChange({...draft,region:e.target.value})} placeholder="区域或多服务资源必填"/></label>}
  </div>;
}

function ProbeResult({probe,fallbackId}){
  return <div style={{marginTop:14,padding:14,borderRadius:12,background:probe.health==="READY"?"#ecfdf5":probe.health==="DEGRADED"?"#fffbeb":"#fef2f2",border:"1px solid #cbd5e1"}}>
    <div style={{display:"flex",justifyContent:"space-between",gap:12}}><b>真实连接探测：{probe.health}</b><span>{probe.latencyMs} ms</span></div>
    <div style={{marginTop:6,color:"#475569"}}>{probe.message}</div>
    <div style={{marginTop:6,fontSize:12,color:"#64748b"}}>Provider {probe.providerId||fallbackId} · {probe.stability||"未知稳定性"} · {probe.testedAt?new Date(probe.testedAt).toLocaleString():""}</div>
    {probe.models?.length>0&&<div style={{marginTop:8}}>模型：{probe.models.slice(0,20).join("、")}</div>}
    {probe.capabilities&&<div style={{marginTop:8,fontSize:12}}>批量 {probe.capabilities.batching?"支持":"不支持"} · 术语 {probe.capabilities.glossary?"支持":"不支持"} · 取消 {probe.capabilities.supportsCancellation?"支持":"不支持"} · 最大并发 {probe.capabilities.maxConcurrency}</div>}
  </div>;
}

function useProviderConnection(draft,setDraft,timeoutMs){
  const [probe,setProbe]=useState(null);
  const [probing,setProbing]=useState(false);
  const [discoveredModels,setDiscoveredModels]=useState([]);
  const descriptor=draft?descriptorFor(draft.providerId):null;

  const runProbe=async()=>{
    if(!draft)return;
    setProbing(true);
    try{
      const result=await probeProviderSettings({provider:draft.provider,modelEndpoint:draft.modelEndpoint||descriptor?.defaultEndpoint||"",model:draft.model,apiKey:draft.apiKey||undefined,region:draft.region||undefined,timeoutMs});
      setProbe(result);
      if(result.models?.length)setDiscoveredModels(result.models.map(id=>({id})));
    }catch(error){
      setProbe({health:"BLOCKED",message:error?.message||String(error),latencyMs:0,models:[],testedAt:new Date().toISOString()});
    }finally{setProbing(false);}
  };

  const runDiscovery=async()=>{
    if(!draft)return;
    setProbing(true);
    const baseUrl=(draft.modelEndpoint||descriptor?.defaultEndpoint||"").trim();
    if(!baseUrl){
      setProbe({health:"BLOCKED",message:"缺少服务地址 endpoint",latencyMs:0,models:[],providerId:draft.providerId,stability:descriptor?.stability,testedAt:new Date().toISOString()});
      setProbing(false);
      return;
    }
    const isLocalEndpoint=/^(https?:\/\/)?(127\.0\.0\.1|localhost|\[::1\])(:\d+)?/i.test(baseUrl);
    if(!isLocalEndpoint&&!(draft.apiKey||"").trim()){
      setProbe({health:"BLOCKED",latencyMs:0,message:"云端模型服务需要 API Key：请先在上方「API Key / Token」填写有效密钥，再点击「发现模型」。",models:[],providerId:draft.providerId,stability:descriptor?.stability,testedAt:new Date().toISOString()});
      setProbing(false);
      return;
    }
    const started=Date.now();
    try{
      const mode=descriptor?.id==="ollama"?"AUTO":"OPENAI_MODELS";
      const found=await discoverModelsServer({baseUrl,apiKey:draft.apiKey||undefined,mode,timeoutMs:15000,providerId:descriptor?.id});
      const ids=found.map(x=>x.id);
      setDiscoveredModels(found);
      setProbe({health:"READY",latencyMs:Date.now()-started,message:"发现 "+ids.length+" 个模型",models:ids,providerId:draft.providerId,stability:descriptor?.stability,testedAt:new Date().toISOString()});
      if(ids.length)setDraft(d=>{const hit=d.model?found.find(m=>m.id===d.model):found[0];return {...d,model:d.model||ids[0],contextWindow:hit?.contextWindow||d.contextWindow||0};});
    }catch(error){
      const errText=error?.message||String(error);
      let errMsg=errText;
      if(/401|认证失败|authentication|missing key|invalid.*key/i.test(errText))errMsg="认证失败：模型服务拒绝访问，请确认上方「API Key / Token」已填写有效密钥。("+errText+")";
      else if(errText.includes("网络请求失败"))errMsg=errText+" · 请确认本地模型服务已启动并监听 "+baseUrl+" (LM Studio: Developer -> Start Server 并加载模型)";
      setProbe({health:"BLOCKED",latencyMs:Date.now()-started,message:errMsg,models:[],providerId:draft.providerId,stability:descriptor?.stability,testedAt:new Date().toISOString()});
    }finally{setProbing(false);}
  };

  const reset=()=>{setProbe(null);setDiscoveredModels([]);};

  return {probe,probing,discoveredModels,runProbe,runDiscovery,reset};
}

function ProviderConnectionForm({draft,onChange,descriptor,conn,savedApiKey,actions,onSave,saveLabel}){
  return <div>
    {descriptor?.warning&&<div style={{margin:"14px 0",background:"#fff7ed",color:"#9a3412",padding:12,borderRadius:10}}>{descriptor.warning}</div>}
    <ServiceFields draft={draft} onChange={onChange} descriptor={descriptor} discoveredModels={conn.discoveredModels} onDiscover={conn.runDiscovery} probing={conn.probing} savedApiKey={savedApiKey}/>
    <div style={{display:"flex",justifyContent:"flex-end",gap:8,marginTop:18,flexWrap:"wrap"}}>
      {actions}
      <button type="button" style={btn} onClick={conn.runProbe}>{conn.probing?"测试中…":"测试连接"}</button>
      <button type="button" style={{...btn,background:"#0f172a",color:"white"}} onClick={onSave}>{saveLabel}</button>
    </div>
    {conn.probe&&<ProbeResult probe={conn.probe} fallbackId={draft.providerId}/>}
  </div>;
}

function ReviewFields({settings,onChange}){
  return <div style={{display:"grid",gridTemplateColumns:"repeat(3,minmax(0,1fr))",gap:10,marginTop:10}}>
    <label>审校接口<input style={input} value={settings.reviewEndpoint||""} onChange={e=>onChange({reviewEndpoint:e.target.value})} placeholder="/api/translate-review"/></label>
    <label>审校 Provider<input style={input} value={settings.reviewProvider||""} onChange={e=>onChange({reviewProvider:e.target.value})} placeholder={settings.provider||settings.providerId||"model-proxy"}/></label>
    <label>审校模型<input style={input} value={settings.reviewModel||""} onChange={e=>onChange({reviewModel:e.target.value})} placeholder="与翻译模型相同"/></label>
  </div>;
}

export default function TranslationSettingsPage(){
  const {setProject}=useProject();
  const [settings,setSettings]=useState(()=>loadTranslationSettings());
  const [mainDraft,setMainDraft]=useState(()=>{const s=loadTranslationSettings();return makeDraft(s.providerId||"ollama",s);});
  const [backups,setBackups]=useState(()=>{const s=loadTranslationSettings();return Array.isArray(s.backupProviders)?s.backupProviders:[];});
  const [mainOpen,setMainOpen]=useState(false);
  const [backupOpen,setBackupOpen]=useState(false);
  const [reviewOpen,setReviewOpen]=useState(false);
  const [addingBackup,setAddingBackup]=useState(false);
  const [backupDraft,setBackupDraft]=useState(null);
  const [message,setMessage]=useState("");
  const [fileInput,setFileInput]=useState(null);
  const [serverHasApiKey,setServerHasApiKey]=useState(false);
  const mainConn=useProviderConnection(mainDraft,setMainDraft,settings.timeoutMs);
  const backupConn=useProviderConnection(backupDraft,setBackupDraft,settings.timeoutMs);
  useEffect(()=>{let alive=true;loadProviderConfig().then(async({config,hasApiKey})=>{if(!alive)return;setServerHasApiKey(Boolean(hasApiKey));if(config?.endpoint||config?.model){if(BUILTIN_TRANSLATION_PROVIDERS.some(x=>x.id===config.id)){setMainDraft(d=>d.modelEndpoint?d:makeDraft(config.id,{modelEndpoint:config.endpoint||"",model:config.model||"",contextWindow:config.contextWindow||0,reasoningEffort:config.reasoningEffort||""}));}}else{const s=loadTranslationSettings();const saved=BUILTIN_TRANSLATION_PROVIDERS.find(x=>x.id===s.providerId);if(saved?.kind==="MODEL"&&s.modelEndpoint){try{const result=await saveProviderConfig({id:s.providerId,endpoint:s.modelEndpoint,model:s.model||"",apiKey:s.apiKey||undefined,region:s.region||undefined,reasoningEffort:s.reasoningEffort||undefined,contextWindow:s.contextWindow||0});if(alive)setServerHasApiKey(Boolean(result.hasApiKey));}catch{}}}}).catch(()=>{});return()=>{alive=false};},[]);

  const mainDescriptor=descriptorFor(mainDraft.providerId);
  const persistedDescriptor=descriptorFor(settings.providerId||mainDraft.providerId);
  const mainIsModel=persistedDescriptor.kind==="MODEL";

  const persist=next=>{saveTranslationSettings(next);setSettings(next);setProject(current=>current?{...current,translationLanguagePolicy:{sourceLanguage:next.sourceLanguage||"auto",targetLanguage:next.targetLanguage||"zh-Hans",mixedLanguagePolicy:next.mixedLanguagePolicy||"preserve-foreign-quotes"}}:current);};

  const selectMain=id=>{setMainDraft(makeDraft(id));mainConn.reset();};
  const saveMain=async()=>{const isModel=mainDescriptor.kind==="MODEL";if(isModel){try{const result=await saveProviderConfig({id:mainDraft.providerId,endpoint:mainDraft.modelEndpoint||"",model:mainDraft.model||"",apiKey:mainDraft.apiKey||undefined,region:mainDraft.region||undefined,reasoningEffort:mainDraft.reasoningEffort||undefined,contextWindow:mainDraft.contextWindow||0});setServerHasApiKey(Boolean(result.hasApiKey));}catch(error){setMessage("后端保存失败："+(error?.message||String(error)));return;}}const next={...settings,providerId:mainDraft.providerId,provider:mainDraft.provider,loadMode:mainDraft.loadMode,modelEndpoint:mainDraft.modelEndpoint,model:mainDraft.model,contextWindow:mainDraft.contextWindow||0,reasoningEffort:mainDraft.reasoningEffort||"",apiKey:isModel?"":(mainDraft.apiKey||""),region:mainDraft.region||""};persist(next);setMainOpen(false);setMessage("主翻译服务已配置："+mainDescriptor.name);};

  const clearMain=async()=>{const next={...settings,providerId:undefined,provider:"model-proxy",loadMode:undefined,modelEndpoint:"",model:"",contextWindow:0,reasoningEffort:"",apiKey:"",region:""};persist(next);setMainDraft(makeDraft("ollama"));mainConn.reset();setServerHasApiKey(false);setMainOpen(false);try{await deleteProviderConfig();}catch(error){setMessage("后端配置清除失败："+(error?.message||String(error)));return;}setMessage("已移除主翻译服务配置");};
  const startAddBackup=()=>{setBackupDraft(makeDraft(settings.providerId||"ollama"));backupConn.reset();setAddingBackup(true);};
  const selectBackup=id=>{setBackupDraft(makeDraft(id));backupConn.reset();};
  const cancelBackup=()=>{setAddingBackup(false);setBackupDraft(null);backupConn.reset();};
  const saveBackup=async()=>{const descriptor=descriptorFor(backupDraft.providerId);const entry={id:`backup-${Date.now()}-${Math.random().toString(36).slice(2,7)}`,providerId:backupDraft.providerId,provider:backupDraft.provider,loadMode:backupDraft.loadMode,modelEndpoint:backupDraft.modelEndpoint,model:backupDraft.model,contextWindow:backupDraft.contextWindow||0,reasoningEffort:backupDraft.reasoningEffort||""};if(descriptor.kind==="MODEL"){try{await saveBackupProviderConfig({id:entry.id,providerId:entry.providerId,endpoint:entry.modelEndpoint||"",model:entry.model||"",apiKey:backupDraft.apiKey||undefined,region:backupDraft.region||undefined,reasoningEffort:backupDraft.reasoningEffort||undefined,contextWindow:backupDraft.contextWindow||0});}catch(error){setMessage("备选服务密钥保存失败："+(error?.message||String(error)));return;}}const next=[...backups.filter(b=>b.id!==entry.id),entry];setBackups(next);persist({...settings,backupProviders:next});setAddingBackup(false);setBackupDraft(null);setMessage("已添加备选翻译服务："+descriptor.name);};
  const removeBackup=id=>{const next=backups.filter(b=>b.id!==id);setBackups(next);persist({...settings,backupProviders:next});deleteBackupProviderConfig(id).catch(()=>{});setMessage("已移除备选翻译服务");};

  const updateReview=patch=>persist({...settings,...patch});

  const exportConfig=()=>{const raw=exportProviderConfig({schema:"stwb.translation-provider.v1",id:mainDraft.providerId,endpoint:mainDraft.modelEndpoint,model:mainDraft.model,loadMode:mainDraft.loadMode,timeoutMs:settings.timeoutMs,contextWindow:settings.contextWindow,secretRefs:{apiKey:"secret:translation-service"}});const blob=new Blob([raw],{type:"application/json"});const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download=`${mainDraft.providerId}.provider.json`;a.click();URL.revokeObjectURL(url);};
  const importConfig=async file=>{try{const value=importProviderConfig(await file.text());setMainDraft(makeDraft(value.id,{modelEndpoint:value.endpoint||"",model:value.model||"",loadMode:value.loadMode}));mainConn.reset();setMessage("Provider 配置已导入，请确认后保存；凭据仍需重新绑定。");}catch(error){setMessage(error instanceof Error?error.message:String(error));}};

  return <div style={{display:"grid",gap:16}}>
    <div><h1 style={{marginBottom:6}}>翻译服务与模型加载</h1><div style={{color:"#64748b"}}>机器翻译、模型服务和实验性匿名服务使用统一 Provider 配置。</div></div>

    <section style={card}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:12}}>
        <button type="button" style={{...sectionHeader,flex:1,minWidth:0}} onClick={()=>setMainOpen(v=>!v)}>
          <span><b>配置翻译服务</b><div style={{fontSize:12,color:"#64748b",marginTop:2}}>{settings.providerId?`当前：${descriptorFor(settings.providerId).name}${settings.model?` · 模型 ${settings.model}`:""}${settings.contextWindow?` · 上下文 ${formatContextWindow(settings.contextWindow)}`:""}`:"尚未配置主翻译服务"}</div></span>
          <span style={{color:"#64748b"}}>{mainOpen?"▴":"▾"}</span>
        </button>
        {settings.providerId&&<button type="button" style={{...btn,background:"#fee2e2",color:"#b91c1c",flexShrink:0}} onClick={clearMain}>移除</button>}
      </div>
      {mainOpen&&<div style={{marginTop:14}}>
        <label style={{display:"flex",gap:8,alignItems:"center",marginBottom:12}}><input type="checkbox" checked={settings.allowExperimental===true} onChange={e=>persist({...settings,allowExperimental:e.target.checked})}/>显示实验性匿名翻译</label>
        <ProviderPicker selectedId={mainDraft.providerId} allowExperimental={settings.allowExperimental===true} onSelect={selectMain}/>
        <ProviderConnectionForm draft={mainDraft} onChange={setMainDraft} descriptor={mainDescriptor} conn={mainConn} savedApiKey={serverHasApiKey} onSave={saveMain} saveLabel="保存主翻译服务"
          actions={<>
            <input ref={setFileInput} type="file" accept="application/json,.json" style={{display:"none"}} onChange={e=>{const f=e.target.files?.[0];if(f)importConfig(f);}}/>
            <button type="button" style={btn} onClick={()=>fileInput?.click()}>导入配置</button>
            <button type="button" style={btn} onClick={exportConfig}>导出配置</button>
          </>}/>
      </div>}
    </section>

    <section style={card}>
      <button type="button" style={sectionHeader} onClick={()=>setBackupOpen(v=>!v)}>
        <span><b>备选翻译服务</b><div style={{fontSize:12,color:"#64748b",marginTop:2}}>已配置 {backups.length} 个，可在主服务不可用时按顺序回退。</div></span>
        <span style={{color:"#64748b"}}>{backupOpen?"▴":"▾"}</span>
      </button>
      {backupOpen&&<div style={{marginTop:14}}>
        {backups.length>0&&<div style={{display:"grid",gap:8,marginBottom:14}}>{backups.map(b=>{const d=descriptorFor(b.providerId);return <div key={b.id} style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:10,padding:10,border:"1px solid #e2e8f0",borderRadius:10,background:"#f8fafc"}}><span><b>{d.name}</b><div style={{fontSize:12,color:"#64748b",marginTop:3}}>{b.model?`模型 ${b.model}${b.contextWindow?` · 上下文 ${formatContextWindow(b.contextWindow)}`:""}`:b.loadMode}</div></span><button type="button" style={{...btn,background:"#fee2e2",color:"#b91c1c"}} onClick={()=>removeBackup(b.id)}>移除</button></div>;})}</div>}
        {addingBackup?<div style={{border:"1px solid #e2e8f0",borderRadius:12,padding:12}}>
          <ProviderPicker selectedId={backupDraft.providerId} allowExperimental={settings.allowExperimental===true} onSelect={selectBackup}/>
          <ProviderConnectionForm draft={backupDraft} onChange={setBackupDraft} descriptor={descriptorFor(backupDraft.providerId)} conn={backupConn} savedApiKey={false} onSave={saveBackup} saveLabel="保存备选服务"
            actions={<button type="button" style={btn} onClick={cancelBackup}>取消</button>}/>
        </div>:<button type="button" style={{...btn,background:"#eff6ff",color:"#1d4ed8"}} onClick={startAddBackup}>+ 添加备选翻译服务</button>}
      </div>}
    </section>

    <section style={card}>
      <button type="button" style={sectionHeader} onClick={()=>setReviewOpen(v=>!v)}>
        <span><b>模型审校配置</b><div style={{fontSize:12,color:settings.reviewEnabled===true?"#047857":"#64748b",marginTop:2}}>{settings.reviewEnabled===true?(settings.reviewUseTranslationModel!==false&&mainIsModel?"已启用：复用翻译模型审校":"已启用：独立审校模型"):"已关闭（默认）"}</div></span>
        <span style={{color:"#64748b"}}>{reviewOpen?"▴":"▾"}</span>
      </button>
      {reviewOpen&&<div style={{marginTop:14}}>
        <label style={{display:"flex",gap:8,alignItems:"center"}}><input type="checkbox" checked={settings.reviewEnabled===true} onChange={e=>updateReview({reviewEnabled:e.target.checked})}/>启用模型审校</label>
        <div style={{fontSize:12,color:"#64748b",marginTop:6}}>是否在翻译任务中自动执行审校，由「翻译任务工作流」中的“翻译后自动审校”选项控制。</div>
        {settings.reviewEnabled===true&&<div style={{marginTop:12}}>
          {mainIsModel?<>
            <label style={{display:"flex",gap:8,alignItems:"center"}}><input type="checkbox" checked={settings.reviewUseTranslationModel!==false} onChange={e=>updateReview({reviewUseTranslationModel:e.target.checked})}/>复用翻译模型进行审校（推荐）</label>
            <div style={{fontSize:12,color:"#64748b",marginTop:5}}>复用当前翻译服务 {persistedDescriptor.name} 的模型与接口，仅额外发起一次审校请求。</div>
            {settings.reviewUseTranslationModel===false&&<ReviewFields settings={settings} onChange={updateReview}/>}
          </>:<div style={{display:"grid",gap:12}}><div style={{fontSize:12,color:"#92400e",background:"#fffbeb",padding:10,borderRadius:8}}>当前主翻译服务非模型服务，需为审校单独指定模型。</div><ReviewFields settings={settings} onChange={updateReview}/></div>}
        </div>}
      </div>}
    </section>

    {message&&<div style={{color:"#0369a1",fontSize:13}}>{message}</div>}
  </div>;
}