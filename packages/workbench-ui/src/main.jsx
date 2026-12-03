import React from "react";
import{createRoot}from"react-dom/client";
import App from"./App.jsx";
import"./index.css";

const rootElement=document.getElementById("root");
let rootMounted=false;
function renderBootFailure(error){
 const message=String(error?.message||error||"未知启动错误");
 if(!rootElement)return;
 rootElement.innerHTML=`<main style="min-height:100vh;padding:24px;background:#f8fafc;font-family:system-ui;color:#0f172a"><section style="max-width:760px;margin:40px auto;padding:22px;background:white;border:1px solid #fecaca;border-radius:16px"><h1 style="font-size:22px;color:#b91c1c">工作台启动失败</h1><p>项目数据不会因本错误被自动删除。</p><pre style="white-space:pre-wrap;overflow-wrap:anywhere;padding:12px;background:#fef2f2;border-radius:10px">${message.replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]))}</pre><button id="stwb-reload" style="border:0;border-radius:10px;padding:9px 13px;background:#0f172a;color:white;font-weight:700;cursor:pointer">重新加载</button></section></main>`;
 document.getElementById("stwb-reload")?.addEventListener("click",()=>location.reload());
}
window.addEventListener("error",event=>{if(!rootMounted)renderBootFailure(event.error||event.message)});
window.addEventListener("unhandledrejection",event=>{if(!rootMounted)renderBootFailure(event.reason)});
try{
 if(!rootElement)throw new Error("缺少 #root 挂载节点");
 createRoot(rootElement).render(<App/>);
 requestAnimationFrame(()=>{rootMounted=true});
}catch(error){renderBootFailure(error)}
