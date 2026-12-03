import React,{createContext,useCallback,useContext,useState} from "react";

const DialogContext=createContext(null);

const overlay={position:"fixed",inset:0,zIndex:300,display:"grid",placeItems:"center",padding:20,background:"rgba(15,23,42,.5)"};
const card={background:"white",borderRadius:16,padding:20,width:"min(560px,100%)",boxSizing:"border-box",boxShadow:"0 24px 70px rgba(15,23,42,.3)"};
const btn={border:0,borderRadius:10,padding:"9px 14px",fontWeight:700,cursor:"pointer"};
const input={width:"100%",boxSizing:"border-box",border:"1px solid #cbd5e1",borderRadius:10,padding:"9px 11px",background:"white"};

export function useDialog(){
  const ctx=useContext(DialogContext);
  if(!ctx)throw new Error("useDialog 必须在 DialogProvider 内使用");
  return ctx;
}

export function DialogProvider({children}){
  const [dialog,setDialog]=useState(null);

  const confirmDialog=useCallback(message=>new Promise(resolve=>{
    setDialog({kind:"confirm",message,resolve});
  }),[]);

  const promptDialog=useCallback((message,defaultValue="")=>new Promise(resolve=>{
    setDialog({kind:"prompt",message,defaultValue,value:defaultValue,resolve});
  }),[]);

  const close=result=>{
    if(!dialog)return;
    const {resolve}=dialog;
    setDialog(null);
    resolve(result);
  };

  const submitPrompt=()=>{
    const value=String(dialog?.value??"").trim();
    close(value||null);
  };

  return <DialogContext.Provider value={{confirmDialog,promptDialog}}>
    {children}
    {dialog&&<div role="dialog" aria-modal="true" style={overlay}>
      <div style={card}>
        <h3 style={{margin:"0 0 10px"}}>{dialog.kind==="confirm"?"确认操作":"请输入"}</h3>
        <p style={{margin:"0 0 14px",color:"#334155",lineHeight:1.6,whiteSpace:"pre-wrap",overflowWrap:"anywhere"}}>{dialog.message}</p>
        {dialog.kind==="prompt"&&<input autoFocus value={dialog.value} onChange={e=>setDialog({...dialog,value:e.target.value})} onKeyDown={e=>{if(e.key==="Enter")submitPrompt()}} style={input}/>}
        <div style={{display:"flex",gap:8,justifyContent:"flex-end",marginTop:16}}>
          <button onClick={()=>close(dialog.kind==="prompt"?null:false)} style={{...btn,background:"#f1f5f9",color:"#334155"}}>取消</button>
          <button onClick={()=>dialog.kind==="prompt"?submitPrompt():close(true)} style={{...btn,background:"#0f172a",color:"white"}}>确定</button>
        </div>
      </div>
    </div>}
  </DialogContext.Provider>;
}