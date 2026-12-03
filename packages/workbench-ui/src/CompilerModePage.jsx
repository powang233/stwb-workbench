import React, { useEffect, useMemo, useState } from "react";
import { buildTranslationIr, diagnoseAst, getModelPayload, parseRenpy } from "@stwb/compiler-core";
import { createTaskApi } from "./taskApi.js";

const sample='label start:\n    show eileen at center\n    e "Hello, [player_name]!"\n    "Go outside":\n        jump outside\n';
const terminal=new Set(["COMPLETED","FAILED","CANCELLED"]);

function downloadText(name,text){
  const url=URL.createObjectURL(new Blob([text],{type:"text/plain;charset=utf-8"}));
  const anchor=document.createElement("a"); anchor.href=url; anchor.download=name; anchor.click(); URL.revokeObjectURL(url);
}

export default function CompilerModePage(){
  const [source,setSource]=useState(sample);
  const [baseUrl,setBaseUrl]=useState("http://127.0.0.1:4178/api/v1");
  const [token,setToken]=useState("");
  const [providerId,setProviderId]=useState("openai-compatible");
  const [targetLanguage,setTargetLanguage]=useState("zh-CN");
  const [task,setTask]=useState(null);
  const [error,setError]=useState("");
  const result=useMemo(()=>{const ast=parseRenpy(source);const ir=buildTranslationIr(ast);return{ast,payload:getModelPayload(ir),diagnostics:diagnoseAst(ast)}},[source]);
  const api=useMemo(()=>createTaskApi(baseUrl,token),[baseUrl,token]);

  useEffect(()=>{
    if(!task?.taskId||terminal.has(task.status))return;
    const events=new EventSource(api.eventsUrl(task.taskId));
    const update=(event)=>{const data=JSON.parse(event.data);if(data.task)setTask(data.task);else if(data.progress)setTask(prev=>prev?{...prev,status:data.progress.phase,progress:data.progress}:prev)};
    ["snapshot","progress","completed","failed","cancelled"].forEach(type=>events.addEventListener(type,update));
    events.onerror=()=>{};
    return()=>events.close();
  },[api,task?.taskId,task?.status]);

  const submit=async()=>{
    setError("");
    try{setTask(await api.create({requestId:crypto.randomUUID(),language:"renpy",targetLanguage,providerId,files:[{path:"game/script.rpy",content:source}]}))}
    catch(e){setError(e instanceof Error?e.message:String(e))}
  };
  const cancel=async()=>{try{setTask(await api.cancel(task.taskId))}catch(e){setError(e instanceof Error?e.message:String(e))}};
  return <section style={{display:"grid",gap:16}}>
    <header><h2 style={{margin:0}}>编译模式</h2><p style={{color:"#64748b"}}>模型只接收提纯后的自然语言。任务由本机 Harness 后端执行，变量、指令、密钥和翻译记忆不进入浏览器模型请求。</p></header>
    <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12}}>
      <label>后端 API<input value={baseUrl} onChange={e=>setBaseUrl(e.target.value)} style={{display:"block",width:"100%"}}/></label>
      <label>Bearer Token<input type="password" value={token} onChange={e=>setToken(e.target.value)} style={{display:"block",width:"100%"}}/></label>
      <label>Provider<input value={providerId} onChange={e=>setProviderId(e.target.value)} style={{display:"block",width:"100%"}}/></label>
      <label>目标语言<input value={targetLanguage} onChange={e=>setTargetLanguage(e.target.value)} style={{display:"block",width:"100%"}}/></label>
    </div>
    <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:16}}>
      <label>Ren'Py 源码<textarea value={source} onChange={e=>setSource(e.target.value)} style={{display:"block",width:"100%",minHeight:280,marginTop:8,fontFamily:"monospace"}}/></label>
      <div><b>模型载荷</b><pre style={{minHeight:280,whiteSpace:"pre-wrap",background:"#0f172a",color:"#e2e8f0",padding:14,borderRadius:10}}>{JSON.stringify(result.payload.map(x=>x.source),null,2)}</pre></div>
    </div>
    <div style={{display:"flex",gap:10,alignItems:"center",flexWrap:"wrap"}}>
      <button onClick={submit} disabled={task&&!terminal.has(task.status)}>提交编译任务</button>
      {task&&!terminal.has(task.status)&&<button onClick={cancel}>取消任务</button>}
      {task?.outputs?.map(file=><button key={file.path} onClick={()=>downloadText(file.path.split("/").pop(),file.content)}>下载 {file.path}</button>)}
      <span>AST：{result.ast.nodes.length}</span><span>片段：{result.payload.length}</span><span>诊断：{result.diagnostics.length}</span>
    </div>
    {task&&<div style={{display:"grid",gap:6}}><b>任务 {task.taskId}：{task.status}</b><progress max="100" value={task.progress?.percent||0}/><span>{task.progress?.percent||0}% · {task.progress?.message}</span></div>}
    {(error||task?.error)&&<pre style={{background:"#fef2f2",color:"#991b1b",padding:12}}>{error||JSON.stringify(task.error,null,2)}</pre>}
    {(result.diagnostics.length>0||task?.diagnostics?.length>0)&&<pre style={{whiteSpace:"pre-wrap",background:"#fff7ed",padding:12}}>{JSON.stringify(task?.diagnostics?.length?task.diagnostics:result.diagnostics,null,2)}</pre>}
  </section>
}