import React,{useMemo,useState} from "react";
import {useProject} from "./ProjectContext.jsx";

const card={background:"white",border:"1px solid #e2e8f0",borderRadius:18,padding:18};
const btn={border:0,borderRadius:10,padding:"9px 13px",fontWeight:700,cursor:"pointer"};
const STEPS=[
  {id:"provider",title:"1. 配置翻译服务",description:"选择主 Provider、目标语言和模型。使用真实 Provider probe 检查连接、延迟、模型与能力；只有 READY 才视为可用。",page:"翻译服务"},
  {id:"import",title:"2. 导入脚本",description:"选择单个文件或整个项目目录。工作台只分析文本候选，不会执行脚本。",page:"多文件项目"},
  {id:"inspect",title:"3. 检查提取结果",description:"确认哪些内容进入翻译，资源路径、跳转目标和脚本参数会被保护。",page:"处理问题"},
  {id:"trial",title:"4. 先做试译",description:"先选 10 条代表性文本，检查术语、占位符、引号和语言风格，再决定是否批量执行。",page:"翻译任务"},
  {id:"translate",title:"5. 自动翻译",description:"只处理已确认的翻译单元。暂停和恢复不会改变原脚本，校验失败的译文不会进入导出。",page:"翻译任务"},
  {id:"export",title:"6. 检查并导出",description:"导出前验证原始区间、占位符、脚本标签、外层引号、换行和结构指纹。",page:"检查导出"}
];

export default function NewUserTutorial({go,mode="个人"}){
  const {project}=useProject();
  const [expanded,setExpanded]=useState("import");
  const status=useMemo(()=>{
    const unresolved=project?.reviewQueue?.items?.filter(item=>!item.decision).length??0;
    const units=project?.analysis?.totals?.translationUnits??0;
    const errors=project?.analysis?.totals?.errors??0;
    return {hasProject:Boolean(project),unresolved,units,errors};
  },[project]);
  const readiness=[
    ["项目已导入",status.hasProject],
    ["发现翻译单元",status.units>0],
    ["高风险问题已处理",status.hasProject&&status.unresolved===0],
    ["没有分析错误",status.hasProject&&status.errors===0]
  ];
  return <div style={{display:"grid",gap:16}}>
    <section style={{borderRadius:24,padding:28,color:"white",background:"linear-gradient(135deg,#0f172a,#1d4ed8)"}}>
      <small style={{color:"#bfdbfe",fontWeight:800}}>新手教程 · {mode}模式</small>
      <h1 style={{marginBottom:8}}>六步完成一次安全脚本翻译</h1>
      <p style={{maxWidth:780,color:"#dbeafe",lineHeight:1.7}}>这里不运行模拟任务，也不显示虚构进度。每一步都跳转到真实功能页面；没有项目或未满足门禁时，会明确显示未就绪。</p>
      <button style={{...btn,background:"white",color:"#1d4ed8"}} onClick={()=>go(status.hasProject?"处理问题":"多文件项目")}>{status.hasProject?"继续当前项目":"从导入脚本开始"}</button>
    </section>
    <div style={{display:"grid",gridTemplateColumns:"minmax(0,1.45fr) minmax(280px,.55fr)",gap:16}}>
      <section style={card}>
        <h2 style={{marginTop:0}}>操作流程</h2>
        {STEPS.map(step=><article key={step.id} style={{borderTop:"1px solid #e2e8f0",padding:"14px 0"}}>
          <button onClick={()=>setExpanded(expanded===step.id?"":step.id)} style={{...btn,width:"100%",padding:0,background:"transparent",textAlign:"left",fontSize:16}}>{step.title}<span style={{float:"right",color:"#64748b"}}>{expanded===step.id?"收起":"查看"}</span></button>
          {expanded===step.id&&<div style={{marginTop:10,color:"#475569",lineHeight:1.7}}><p>{step.description}</p><button style={{...btn,background:"#eff6ff",color:"#1d4ed8"}} onClick={()=>go(step.page)}>打开“{step.page}”</button></div>}
        </article>)}
      </section>
      <aside style={{display:"grid",gap:12,alignContent:"start"}}>
        <section style={card}><h3 style={{marginTop:0}}>当前项目门禁</h3>{readiness.map(([label,ok])=><div key={label} style={{display:"flex",justifyContent:"space-between",padding:"8px 0",borderBottom:"1px solid #f1f5f9"}}><span>{label}</span><b style={{color:ok?"#047857":"#b45309"}}>{ok?"已就绪":"未就绪"}</b></div>)}</section>
        <section style={{...card,background:"#fffbeb",borderColor:"#fde68a"}}><b>自动翻译安全原则</b><ul style={{paddingLeft:20,lineHeight:1.8,color:"#713f12"}}><li>先试译，再批量。</li><li>校验失败不导出。</li><li>备用 Provider 的结果进入抽检。</li><li>高风险项必须人工确认。</li></ul></section>
        {mode==="个人"?<section style={card}><b>个人模式</b><p style={{color:"#64748b",lineHeight:1.6}}>面向单人项目，只保留导入、检查、试译、自动翻译和导出主流程。</p></section>:<section style={card}><b>专业模式</b><p style={{color:"#64748b",lineHeight:1.6}}>在相同安全内核上增加任务队列、规则、术语、审计和团队治理能力。</p></section>}
      </aside>
    </div>
  </div>;
}
