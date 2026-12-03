import { TASK_PROTOCOL_VERSION } from "@stwb/task-protocol";

export function createTaskApi(baseUrl="/api/v1",token=""){
  const headers=()=>({"content-type":"application/json",...(token?{authorization:`Bearer ${token}`}:{})});
  const json=async(path,options={})=>{
    const response=await fetch(`${baseUrl}${path}`,{...options,headers:{...headers(),...(options.headers||{})}});
    if(!response.ok)throw new Error(`Task API ${response.status}: ${await response.text()}`);
    return response.json();
  };
  return {
    create:(input)=>json("/compiler-tasks",{method:"POST",body:JSON.stringify({protocolVersion:TASK_PROTOCOL_VERSION,...input})}),
    get:(taskId)=>json(`/compiler-tasks/${encodeURIComponent(taskId)}`),
    cancel:(taskId)=>json(`/compiler-tasks/${encodeURIComponent(taskId)}/cancel`,{method:"POST"}),
    eventsUrl:(taskId)=>`${baseUrl}/compiler-tasks/${encodeURIComponent(taskId)}/events${token?`?access_token=${encodeURIComponent(token)}`:""}`,
  };
}
