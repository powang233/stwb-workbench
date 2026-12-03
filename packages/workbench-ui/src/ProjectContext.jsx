import React,{createContext,useContext,useEffect,useMemo,useRef,useState} from "react";
import {restoreProjectState,serializeProject} from "./coreAdapter.js";
import {clearActiveWorkspace,clearWorkspaceSnapshot,deleteWorkspaceChecked,estimateWorkspaceStorage,exportWorkspaceBackup,importWorkspaceBackup,inspectWorkspaceBackup,listWorkspaceSnapshots,loadWorkspaceSnapshot,renameWorkspaceChecked,saveWorkspaceSnapshot,saveWorkspaceSnapshotChecked,setActiveWorkspace,subscribeWorkspaceEvents} from "./workspaceStore.js";
import {validateProjectState} from "./workspaceSchema.js";

const ProjectContext=createContext(null);
const STORE="stwb.projectSnapshot.v1";

export function ProjectProvider({children}){
  const [project,setProjectState]=useState(null);
  const projectRef=useRef(null);
  const workspaceStateRef=useRef(null);
  const [savedSnapshot,setSavedSnapshot]=useState(null);
  const [knowledgeHistory,setKnowledgeHistory]=useState([]);
  const [activeKnowledge,setActiveKnowledge]=useState(null);
  const [notice,setNotice]=useState("");
  const [translationsByFile,setTranslationsByFileState]=useState({});
  const translationsByFileRef=useRef({});
  const [translationTask,setTranslationTask]=useState({status:"idle",fileId:"",unitIndex:0,updatedAt:""});
  const [translationQueue,setTranslationQueueState]=useState([]);
  const translationQueueRef=useRef([]);
  const [translationWorkflow,setTranslationWorkflow]=useState({mode:"manual",batchScope:"current",outputDirectory:"translated",namePattern:"{name}.translated{ext}",reviewPassMode:"SINGLE",qualityMode:"BALANCED",autoQualityReview:false});
  const [trialGate,setTrialGate]=useState(null);
  const [taskCheckpoints,setTaskCheckpoints]=useState({});
  const [taskLeases,setTaskLeases]=useState({});
  const [glossary,setGlossaryState]=useState([]);
  const glossaryRef=useRef([]);
  const [manualCommandStructures,setManualCommandStructures]=useState([]);
  const [ignoredCandidateIds,setIgnoredCandidateIds]=useState([]);
  const [workspaceProjects,setWorkspaceProjects]=useState([]);
  const [storageEstimate,setStorageEstimate]=useState(null);
  const [savedRaw,setSavedRaw]=useState("");
  const [isSaving,setIsSaving]=useState(false);
  const [saveError,setSaveError]=useState("");
  const [lastSavedAt,setLastSavedAt]=useState("");
  const [externalChange,setExternalChange]=useState(null);
  const [automationRunning,setAutomationRunning]=useState(false);
  const [automationStatus,setAutomationStatus]=useState(null);
  const automationControllerRef=useRef(null);
  const saveInFlightRef=useRef(null);
  const saveCaptureRef=useRef(null);
  const latestRawRef=useRef("");
  const savedRawRef=useRef("");
  const setProject=updater=>{const current=projectRef.current;const next=typeof updater==="function"?updater(current):updater;const normalized=next?validateProjectState(next):next;projectRef.current=normalized;setProjectState(normalized);return normalized;};
  const setTranslationsByFile=updater=>{const current=translationsByFileRef.current;const next=typeof updater==="function"?updater(current):updater;translationsByFileRef.current=next;setTranslationsByFileState(next);return next;};
  const setTranslationQueue=updater=>{const current=translationQueueRef.current;const next=typeof updater==="function"?updater(current):updater;translationQueueRef.current=next;setTranslationQueueState(next);return next;};
  const transactWorkspace=operation=>{const current={project:projectRef.current,translationsByFile:translationsByFileRef.current,translationQueue:translationQueueRef.current};const next=operation(current);if(!next||typeof next!=="object")throw new Error("工作区事务必须返回下一状态");const nextProject=next.project===undefined?current.project:validateProjectState(next.project),nextTranslations=next.translationsByFile===undefined?current.translationsByFile:next.translationsByFile,nextQueue=next.translationQueue===undefined?current.translationQueue:next.translationQueue;projectRef.current=nextProject;translationsByFileRef.current=nextTranslations;translationQueueRef.current=nextQueue;setProjectState(nextProject);setTranslationsByFileState(nextTranslations);setTranslationQueueState(nextQueue);return {project:nextProject,translationsByFile:nextTranslations,translationQueue:nextQueue};};
  const setGlossary=updater=>{const current=glossaryRef.current;const next=typeof updater==="function"?updater(current):updater;glossaryRef.current=next;setGlossaryState(next);return next;};
  const applySnapshot=snapshot=>{
    if(!snapshot)return;
    const workspace=snapshot.workspace||{};
    setSavedSnapshot(snapshot);setProject(snapshot.project);
    setTranslationsByFile(workspace.translationsByFile||{});
    setTranslationTask(workspace.translationTask||{status:"idle",fileId:"",unitIndex:0,updatedAt:""});
    setKnowledgeHistory(workspace.knowledgeHistory||[]);setTranslationQueue(workspace.translationQueue||[]);
    setTranslationWorkflow(workspace.translationWorkflow||{mode:"manual",batchScope:"current",outputDirectory:"translated",namePattern:"{name}.translated{ext}",reviewPassMode:"SINGLE",qualityMode:"BALANCED",autoQualityReview:false});
    setTrialGate(workspace.trialGate||null);setTaskCheckpoints(workspace.taskCheckpoints||{});setTaskLeases(workspace.taskLeases||{});
    setActiveKnowledge(workspace.activeKnowledge||null);setGlossary(workspace.glossary||[]);setManualCommandStructures(workspace.manualCommandStructures||[]);setIgnoredCandidateIds(workspace.ignoredCandidateIds||[]);
  };

  useEffect(()=>{
    let cancelled=false;
    (async()=>{try{
      localStorage.removeItem(STORE);
      const record=await loadWorkspaceSnapshot();
      if(record?.raw&&!cancelled){const snapshot=restoreProjectState(record.raw);applySnapshot(snapshot);setSavedRaw(record.raw);savedRawRef.current=record.raw;setLastSavedAt(record.updatedAt||"");}
      if(!cancelled){setWorkspaceProjects(await listWorkspaceSnapshots());setStorageEstimate(await estimateWorkspaceStorage());}
    }catch(error){if(!cancelled)setNotice(error instanceof Error?error.message:String(error));}})();
    return()=>{cancelled=true};
  },[]);

  useEffect(()=>subscribeWorkspaceEvents(async event=>{try{setWorkspaceProjects(await listWorkspaceSnapshots());if(event?.projectHash&&event.projectHash===project?.projectHash){setExternalChange({type:event.type||"updated",projectHash:event.projectHash,revision:event.revision??null,detectedAt:new Date().toISOString()});setNotice("检测到其他标签页修改了当前项目。当前页面已进入外部冲突状态，请重新载入项目后再继续编辑");}}catch{} }),[project?.projectHash]);

  workspaceStateRef.current={translationsByFile:translationsByFileRef.current,translationTask,translationQueue,translationWorkflow,trialGate,taskCheckpoints,taskLeases,knowledgeHistory,activeKnowledge,glossary:glossaryRef.current,manualCommandStructures,ignoredCandidateIds};
  const normalizedProject=useMemo(()=>project?validateProjectState(project):null,[project]);
  const currentRaw=useMemo(()=>normalizedProject?serializeProject(normalizedProject,{translationsByFile,translationTask,translationQueue,translationWorkflow,trialGate,taskCheckpoints,taskLeases,knowledgeHistory,activeKnowledge,glossary:glossaryRef.current,manualCommandStructures,ignoredCandidateIds}):"",[normalizedProject,translationsByFile,translationTask,translationQueue,translationWorkflow,trialGate,taskCheckpoints,taskLeases,knowledgeHistory,activeKnowledge,glossary,manualCommandStructures,ignoredCandidateIds]);
  latestRawRef.current=currentRaw;
  savedRawRef.current=savedRaw;
  const isDirty=Boolean(project&&currentRaw!==savedRaw);
  const hasActiveTask=translationTask?.status==="running"||(translationTask?.status==="degraded"&&Number(translationTask?.nextIndex)<Number(translationTask?.total));

  useEffect(()=>{const handler=event=>{if(!isDirty&&!hasActiveTask&&!isSaving)return;event.preventDefault();event.returnValue="";return "";};window.addEventListener("beforeunload",handler);return()=>window.removeEventListener("beforeunload",handler);},[isDirty,hasActiveTask,isSaving]);

  const saveSnapshot=()=>{
    if(saveInFlightRef.current)return saveInFlightRef.current;
    const operation=(async()=>{
      if(!project)throw new Error("当前没有可保存的项目");
      setIsSaving(true);setSaveError("");
      try{
        const sourceProject=projectRef.current;
        const currentProject=(sourceProject===project?normalizedProject:null)||validateProjectState(sourceProject);
        const workspaceState=workspaceStateRef.current;
        const raw=serializeProject(currentProject,workspaceState);
        saveCaptureRef.current={sourceProject,raw};
        const known=workspaceProjects.find(item=>item.projectHash===sourceProject.projectHash);const savedRecord=await saveWorkspaceSnapshotChecked(raw,currentProject,undefined,known?.revision);
        setWorkspaceProjects(await listWorkspaceSnapshots());setStorageEstimate(await estimateWorkspaceStorage());
        localStorage.removeItem(STORE);
        const restored=restoreProjectState(raw);
        const hasNewEdits=latestRawRef.current!==raw;
        if(projectRef.current===sourceProject)setProject(currentProject);setSavedSnapshot(restored);setSavedRaw(raw);savedRawRef.current=raw;setLastSavedAt(savedRecord.updatedAt||new Date().toISOString());
        setExternalChange(null);setNotice(hasNewEdits?"已保存写入时的版本；保存期间又有新修改，请再次保存":"工作区快照已保存到 IndexedDB");
        return restored;
      }catch(error){setSaveError(error instanceof Error?error.message:String(error));throw error;}
      finally{setIsSaving(false);saveInFlightRef.current=null;saveCaptureRef.current=null;}
    })();
    saveInFlightRef.current=operation;
    return operation;
  };

  const awaitSaveIdle=async()=>{if(saveInFlightRef.current)await saveInFlightRef.current;if(latestRawRef.current!==savedRawRef.current)throw new Error("当前仍有未保存修改，请保存后再执行此操作");};
  const assertNoActiveTask=()=>{if(hasActiveTask)throw new Error("当前翻译任务仍在运行，请等待任务完成、失败或取消后再切换项目");};

  const clearSnapshot=async()=>{
    await awaitSaveIdle();assertNoActiveTask();
    await clearWorkspaceSnapshot(project?.projectHash);
    setWorkspaceProjects(await listWorkspaceSnapshots());setStorageEstimate(await estimateWorkspaceStorage());
    localStorage.removeItem(STORE);
    setSavedSnapshot(null);setSavedRaw("");savedRawRef.current="";setLastSavedAt("");
    setNotice("IndexedDB 工作区快照已删除；当前项目仍在内存中，重新保存可创建新快照");
  };

  const reloadCurrentWorkspace=async()=>{
    if(!project?.projectHash)throw new Error("当前没有可重新载入的项目");
    assertNoActiveTask();
    const record=await loadWorkspaceSnapshot(project.projectHash);
    if(!record?.raw)throw new Error("其他页面已删除当前项目，无法重新载入");
    const snapshot=restoreProjectState(record.raw);
    applySnapshot(snapshot);
    setSavedRaw(record.raw);savedRawRef.current=record.raw;latestRawRef.current=record.raw;setLastSavedAt(record.updatedAt||"");setSaveError("");setExternalChange(null);
    setWorkspaceProjects(await listWorkspaceSnapshots());setStorageEstimate(await estimateWorkspaceStorage());
    setNotice(`已重新载入远端修订 ${record.revision??"?"}，本页未保存修改已放弃`);
    return snapshot;
  };
  const switchWorkspace=async projectHash=>{
    await awaitSaveIdle();assertNoActiveTask();
    const record=await loadWorkspaceSnapshot(projectHash);
    if(!record?.raw)throw new Error("未找到项目快照");
    await setActiveWorkspace(projectHash);
    const snapshot=restoreProjectState(record.raw);
    applySnapshot(snapshot);
    setSavedRaw(record.raw);savedRawRef.current=record.raw;setLastSavedAt(record.updatedAt||"");setExternalChange(null);
    setNotice(`已切换项目 ${projectHash.slice(0,8)}`);
  };
  const resetRuntime=()=>{savedRawRef.current="";latestRawRef.current="";setProject(null);setSavedSnapshot(null);setSavedRaw("");setLastSavedAt("");setSaveError("");setTranslationsByFile({});setTranslationTask({status:"idle",fileId:"",unitIndex:0,updatedAt:""});setTranslationQueue([]);setTranslationWorkflow({mode:"manual",batchScope:"current",outputDirectory:"translated",namePattern:"{name}.translated{ext}",reviewPassMode:"SINGLE",qualityMode:"BALANCED",autoQualityReview:false});setTrialGate(null);setTaskCheckpoints({});setTaskLeases({});setKnowledgeHistory([]);setActiveKnowledge(null);setGlossary([]);setManualCommandStructures([]);setIgnoredCandidateIds([]);if(automationControllerRef.current){automationControllerRef.current.abort();automationControllerRef.current=null;}setAutomationRunning(false);setAutomationStatus(null);};
  const closeCurrentProject=async(discardChanges=false)=>{if(discardChanges){if(saveInFlightRef.current)await saveInFlightRef.current;}else{await awaitSaveIdle();}assertNoActiveTask();await clearActiveWorkspace();resetRuntime();setNotice("已退出当前项目，项目快照仍保留在项目中心");};
  const startNewProject=async(discardChanges=false)=>{if(discardChanges){if(saveInFlightRef.current)await saveInFlightRef.current;}else{await awaitSaveIdle();}assertNoActiveTask();await clearActiveWorkspace();resetRuntime();setNotice("已创建空白项目会话，请选择文件或文件夹开始扫描");};
  const deleteWorkspace=async projectHash=>{await awaitSaveIdle();if(project?.projectHash===projectHash)assertNoActiveTask();const known=workspaceProjects.find(item=>item.projectHash===projectHash);await deleteWorkspaceChecked(projectHash,known?.revision);if(project?.projectHash===projectHash)resetRuntime();setWorkspaceProjects(await listWorkspaceSnapshots());setStorageEstimate(await estimateWorkspaceStorage());setNotice("项目已从本机工作区删除");};

  const renameSavedWorkspace=async(projectHash,name)=>{await awaitSaveIdle();const known=workspaceProjects.find(item=>item.projectHash===projectHash);await renameWorkspaceChecked(projectHash,name,known?.revision);setWorkspaceProjects(await listWorkspaceSnapshots());setStorageEstimate(await estimateWorkspaceStorage());setNotice("项目名称已更新");};
  const exportSavedWorkspace=async projectHash=>{await awaitSaveIdle();return exportWorkspaceBackup(projectHash);};
  const inspectSavedWorkspace=async payload=>{await awaitSaveIdle();return inspectWorkspaceBackup(payload);};
  const importSavedWorkspace=async(payload,expectedRevision)=>{await awaitSaveIdle();const result=await importWorkspaceBackup(payload,expectedRevision);setWorkspaceProjects(await listWorkspaceSnapshots());setStorageEstimate(await estimateWorkspaceStorage());setNotice(`已导入项目 ${result.name}`);return result;};

  const replaceProject=updater=>{
    const current=projectRef.current;
    const next=typeof updater==="function"?updater(current):updater;
    const normalized=next?validateProjectState(next):next;
    const changed=current&&normalized&&current.projectHash!==normalized.projectHash;
    if(typeof updater==="function"&&changed)throw new Error("函数式项目更新不能替换为其他项目，请使用项目切换入口");
    if(changed){
      if(isSaving)throw new Error("当前项目仍在保存中，请等待保存完成后再替换项目");
      if(isDirty)throw new Error("当前项目仍有未保存修改，请保存后再替换项目");
      assertNoActiveTask();
    }
    setProject(normalized);
    if(changed){
      setTranslationsByFile({});
      setTranslationQueue([]);
      setTaskCheckpoints({});
      setTaskLeases({});
      setActiveKnowledge(null);
      setIgnoredCandidateIds([]);
    }
    return normalized;
  };
  const value=useMemo(()=>({
    project,setProject:replaceProject,closeCurrentProject,startNewProject,savedSnapshot,saveSnapshot,clearSnapshot,workspaceProjects,switchWorkspace,reloadCurrentWorkspace,deleteWorkspace,renameSavedWorkspace,exportSavedWorkspace,inspectSavedWorkspace,importSavedWorkspace,storageEstimate,
    knowledgeHistory,setKnowledgeHistory,activeKnowledge,setActiveKnowledge,glossary,setGlossary,manualCommandStructures,setManualCommandStructures,ignoredCandidateIds,setIgnoredCandidateIds,
    notice,setNotice,translationsByFile,setTranslationsByFile,
    isDirty,isSaving,saveError,lastSavedAt,hasActiveTask,externalChange,
    translationTask,setTranslationTask,translationQueue,setTranslationQueue,transactWorkspace,translationWorkflow,setTranslationWorkflow,trialGate,setTrialGate,taskCheckpoints,setTaskCheckpoints,taskLeases,setTaskLeases,automationRunning,automationStatus,setAutomationRunning,setAutomationStatus,automationControllerRef
  }),[project,savedSnapshot,knowledgeHistory,activeKnowledge,notice,translationsByFile,translationTask,translationQueue,trialGate,taskCheckpoints,taskLeases,glossary,manualCommandStructures,ignoredCandidateIds,workspaceProjects,storageEstimate,isDirty,isSaving,saveError,lastSavedAt,hasActiveTask,externalChange,automationRunning,automationStatus]);

  return <ProjectContext.Provider value={value}>{children}</ProjectContext.Provider>;
}

export function useProject(){
  const value=useContext(ProjectContext);
  if(!value)throw new Error("useProject 必须在 ProjectProvider 内使用");
  return value;
}