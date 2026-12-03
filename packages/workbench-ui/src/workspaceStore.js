import {CURRENT_WORKSPACE_BACKUP_VERSION,CURRENT_PROJECT_SCHEMA_VERSION,validateWorkspaceBackup,validateProjectState} from "./workspaceSchema.js";
import {workspaceRecordChecksum} from "./workspaceIntegrity.js";
const DB_NAME="stwb-workbench";
const DB_VERSION=2;
const STORE_NAME="workspace-snapshots";
const LEGACY_ACTIVE_KEY="active";
const ACTIVE_POINTER_KEY="__active__";

function openDatabase(){
  return new Promise((resolve,reject)=>{
    if(typeof indexedDB==="undefined"){reject(new Error("当前浏览器不支持 IndexedDB"));return;}
    const request=indexedDB.open(DB_NAME,DB_VERSION);
    request.onupgradeneeded=()=>{
      const db=request.result;
      const store=db.objectStoreNames.contains(STORE_NAME)?request.transaction.objectStore(STORE_NAME):db.createObjectStore(STORE_NAME,{keyPath:"id"});
      if(!store.indexNames.contains("updatedAt"))store.createIndex("updatedAt","updatedAt");
      if(!store.indexNames.contains("projectHash"))store.createIndex("projectHash","projectHash",{unique:false});
    };
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(request.error||new Error("无法打开 IndexedDB"));
    request.onblocked=()=>reject(new Error("IndexedDB 升级被其他页面阻塞，请关闭旧页面后重试"));
  });
}
async function requestValue(request,message){return await new Promise((resolve,reject)=>{request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error||new Error(message));});}
async function transaction(mode,operation){
  const db=await openDatabase();
  try{return await new Promise((resolve,reject)=>{
    const tx=db.transaction(STORE_NAME,mode);const store=tx.objectStore(STORE_NAME);let value;
    try{value=operation(store);}catch(error){reject(error);return;}
    tx.oncomplete=()=>resolve(value);tx.onerror=()=>reject(tx.error||new Error("IndexedDB 事务失败"));tx.onabort=()=>reject(tx.error||new Error("IndexedDB 事务已中止"));
  });}finally{db.close();}
}
function metadata(record){
  let parsed=null;try{parsed=record.raw?JSON.parse(record.raw):null;}catch{}
  const project=parsed?.project||{};
  const documents=Array.isArray(project.documents)?project.documents:[];
  const packages=project.analysis?.packages||{};
  const totalUnits=documents.reduce((sum,doc)=>sum+(packages[doc.id]?.translationUnits?.length||0),0);
  const translatedUnits=Object.values(parsed?.workspace?.translationsByFile||{}).reduce((sum,file)=>sum+Object.values(file||{}).filter(value=>String(value||"").trim()).length,0);
  const reviewItems=project.reviewQueue?.items||parsed?.reviewQueue?.items||[];
  const pendingReviews=Array.isArray(reviewItems)?reviewItems.filter(item=>!item.decision).length:0;
  return {projectHash:record.projectHash,name:record.name||record.projectHash,updatedAt:record.updatedAt,revision:record.revision??0,hasProject:Boolean(parsed?.project),fileCount:documents.length,totalUnits,translatedUnits:Math.min(translatedUnits,totalUnits||translatedUnits),pendingReviews};
}

export async function saveWorkspaceSnapshot(raw,project,name){
  if(typeof raw!=="string"||!raw)throw new Error("工作区快照内容无效");
  const parsed=JSON.parse(raw);const snapshotProject=validateProjectState(parsed.project);const currentProject=validateProjectState(project);const projectHash=snapshotProject.projectHash;if(snapshotProject.projectHash!==currentProject.projectHash)throw new Error("保存项目与快照 projectHash 不一致");
  const updatedAt=new Date().toISOString();
  await transaction("readwrite",store=>{store.put({id:`project:${projectHash}`,projectHash,name:name||project?.documents?.[0]?.id||projectHash,updatedAt,raw});store.put({id:ACTIVE_POINTER_KEY,projectHash,updatedAt});});
  return {projectHash,name:name||projectHash,updatedAt};
}
export async function loadWorkspaceSnapshot(projectHash){
  const db=await openDatabase();
  try{
    const store=db.transaction(STORE_NAME,"readonly").objectStore(STORE_NAME);
    let hash=projectHash;if(!hash){const pointer=await requestValue(store.get(ACTIVE_POINTER_KEY),"读取活动项目失败");hash=pointer?.projectHash;}
    if(hash)return await requestValue(store.get(`project:${hash}`),"读取工作区失败");
    const legacy=await requestValue(store.get(LEGACY_ACTIVE_KEY),"读取旧工作区失败");return legacy?{...legacy,projectHash:legacy.projectHash||JSON.parse(legacy.raw).projectHash}:null;
  }finally{db.close();}
}
export async function listWorkspaceSnapshots(){
  const db=await openDatabase();
  try{const rows=await requestValue(db.transaction(STORE_NAME,"readonly").objectStore(STORE_NAME).getAll(),"读取项目列表失败");return rows.filter(row=>row.id?.startsWith("project:")).map(metadata).sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt));}finally{db.close();}
}
export async function setActiveWorkspace(projectHash){await transaction("readwrite",store=>store.put({id:ACTIVE_POINTER_KEY,projectHash,updatedAt:new Date().toISOString()}));}
export async function clearActiveWorkspace(){await transaction("readwrite",store=>store.delete(ACTIVE_POINTER_KEY));}
export async function clearWorkspaceSnapshot(projectHash){
  const current=await loadWorkspaceSnapshot();const hash=projectHash||current?.projectHash;if(!hash)return;
  await transaction("readwrite",store=>{store.delete(`project:${hash}`);if(current?.projectHash===hash)store.delete(ACTIVE_POINTER_KEY);});
}
export async function renameWorkspace(projectHash,name){
  const clean=String(name||"").trim();if(!clean)throw new Error("项目名称不能为空");
  const record=await loadWorkspaceSnapshot(projectHash);if(!record)throw new Error("未找到项目快照");
  await transaction("readwrite",store=>store.put({...record,id:`project:${projectHash}`,projectHash,name:clean,updatedAt:new Date().toISOString()}));
}

export async function exportWorkspaceBackup(projectHash){
  const record=await loadWorkspaceSnapshot(projectHash);if(!record?.raw)throw new Error("未找到可导出的项目快照");
  const backupRecord={projectHash:record.projectHash,name:record.name,updatedAt:record.updatedAt,raw:record.raw};return JSON.stringify({format:"stwb-workspace-backup",version:CURRENT_WORKSPACE_BACKUP_VERSION,schemaVersion:CURRENT_PROJECT_SCHEMA_VERSION,exportedAt:new Date().toISOString(),checksum:workspaceRecordChecksum(backupRecord),record:backupRecord});
}

export async function importWorkspaceBackup(payload,expectedRevision){
  const bytes=typeof payload==="string"?new Blob([payload]).size:JSON.stringify(payload).length;if(bytes>MAX_BACKUP_BYTES)throw new Error(`备份文件超过 ${MAX_BACKUP_BYTES/1024/1024} MB 限制`);
  const data=validateWorkspaceBackup(typeof payload==="string"?JSON.parse(payload):payload);
  const record=data.record;if(!record?.projectHash||typeof record.raw!=="string")throw new Error("工作区备份内容不完整");
  const parsed=JSON.parse(record.raw);const snapshotProject=validateProjectState(parsed.project);if(snapshotProject.projectHash!==record.projectHash)throw new Error("备份 projectHash 与快照内容不一致");
  const db=await openDatabase();let imported;
  try{imported=await new Promise((resolve,reject)=>{const tx=db.transaction(STORE_NAME,"readwrite"),store=tx.objectStore(STORE_NAME),id=`project:${record.projectHash}`,get=store.get(id);let next;get.onsuccess=()=>{const current=get.result;const currentRevision=current?.revision??0;if(expectedRevision===null&&current){tx.abort();reject(new Error("导入目标已在其他页面创建，请重新预检后再导入"));return;}if(expectedRevision!==undefined&&expectedRevision!==null&&currentRevision!==expectedRevision){tx.abort();reject(new Error(`导入目标已被其他页面修改（当前版本 ${currentRevision}，预检版本 ${expectedRevision}）`));return;}next={id,projectHash:record.projectHash,name:record.name||record.projectHash,updatedAt:new Date().toISOString(),revision:currentRevision+1,raw:record.raw};store.put(next);};get.onerror=()=>reject(get.error||new Error("读取导入目标失败"));tx.oncomplete=()=>resolve(next);tx.onerror=()=>reject(tx.error||new Error("导入工作区失败"));tx.onabort=()=>{};});}finally{db.close();}
  publishWorkspaceEvent({type:"imported",projectHash:record.projectHash,revision:imported.revision});
  return metadata(imported);
}

export const MAX_BACKUP_BYTES=100*1024*1024;
const CHANNEL_NAME="stwb-workspace-events";
export function subscribeWorkspaceEvents(listener){
  if(typeof BroadcastChannel==="undefined")return ()=>{};const channel=new BroadcastChannel(CHANNEL_NAME);channel.onmessage=event=>listener(event.data);return()=>channel.close();
}
function publishWorkspaceEvent(event){if(typeof BroadcastChannel==="undefined")return;const channel=new BroadcastChannel(CHANNEL_NAME);channel.postMessage({...event,sentAt:new Date().toISOString()});channel.close();}

export async function saveWorkspaceSnapshotChecked(raw,project,name,expectedRevision){
  if(typeof raw!=="string"||!raw)throw new Error("工作区快照内容无效");
  const parsed=JSON.parse(raw);const snapshotProject=validateProjectState(parsed.project);const currentProject=validateProjectState(project);const projectHash=snapshotProject.projectHash;if(snapshotProject.projectHash!==currentProject.projectHash)throw new Error("保存项目与快照 projectHash 不一致");
  const db=await openDatabase();let saved;
  try{saved=await new Promise((resolve,reject)=>{
    const tx=db.transaction(STORE_NAME,"readwrite"),store=tx.objectStore(STORE_NAME),id=`project:${projectHash}`,get=store.get(id);let result;
    get.onsuccess=()=>{const current=get.result;const currentRevision=current?.revision??0;if(expectedRevision!==undefined&&expectedRevision!==currentRevision){tx.abort();reject(new Error(`工作区已被其他页面修改（当前版本 ${currentRevision}，本页版本 ${expectedRevision}）`));return;}const revision=currentRevision+1,updatedAt=new Date().toISOString();result={id,projectHash,name:name||current?.name||project?.documents?.[0]?.id||projectHash,updatedAt,revision,raw};store.put(result);store.put({id:ACTIVE_POINTER_KEY,projectHash,updatedAt});};
    get.onerror=()=>reject(get.error||new Error("读取工作区版本失败"));tx.oncomplete=()=>resolve(result);tx.onerror=()=>reject(tx.error||new Error("保存工作区失败"));tx.onabort=()=>{};
  });}finally{db.close();}
  publishWorkspaceEvent({type:"saved",projectHash:saved.projectHash,revision:saved.revision});return metadata(saved);
}

export function inspectWorkspaceBackup(payload){
  const text=typeof payload==="string"?payload:JSON.stringify(payload);
  const bytes=new TextEncoder().encode(text).byteLength;
  if(bytes>MAX_BACKUP_BYTES)throw new Error(`备份文件过大（${Math.ceil(bytes/1024/1024)} MB），上限为 100 MB`);
  const data=validateWorkspaceBackup(JSON.parse(text)),record=data.record;
  if(!record?.projectHash||typeof record.raw!=="string")throw new Error("工作区备份内容不完整");
  const snapshot=JSON.parse(record.raw),snapshotProject=validateProjectState(snapshot.project);
  if(snapshotProject.projectHash!==record.projectHash)throw new Error("备份 projectHash 与快照内容不一致");
  return {projectHash:record.projectHash,name:record.name||record.projectHash,updatedAt:record.updatedAt||null,hasProject:true,bytes,version:data.version,integrityVerified:true};
}

export async function renameWorkspaceChecked(projectHash,name,expectedRevision){
  const clean=String(name||"").trim();if(!clean)throw new Error("项目名称不能为空");const db=await openDatabase();let result;
  try{result=await new Promise((resolve,reject)=>{const tx=db.transaction(STORE_NAME,"readwrite"),store=tx.objectStore(STORE_NAME),get=store.get(`project:${projectHash}`);let next;get.onsuccess=()=>{const current=get.result;if(!current){tx.abort();reject(new Error("未找到项目快照"));return;}const revision=current.revision??0;if(expectedRevision!==undefined&&revision!==expectedRevision){tx.abort();reject(new Error(`项目已被其他页面修改（当前版本 ${revision}，本页版本 ${expectedRevision}）`));return;}next={...current,name:clean,revision:revision+1,updatedAt:new Date().toISOString()};store.put(next);};get.onerror=()=>reject(get.error||new Error("读取项目失败"));tx.oncomplete=()=>resolve(next);tx.onerror=()=>reject(tx.error||new Error("重命名项目失败"));tx.onabort=()=>{};});}finally{db.close();}
  publishWorkspaceEvent({type:"renamed",projectHash,revision:result.revision});return metadata(result);
}

export async function deleteWorkspaceChecked(projectHash,expectedRevision){
  const db=await openDatabase();try{await new Promise((resolve,reject)=>{const tx=db.transaction(STORE_NAME,"readwrite"),store=tx.objectStore(STORE_NAME),get=store.get(`project:${projectHash}`),pointer=store.get(ACTIVE_POINTER_KEY);let currentPointer;pointer.onsuccess=()=>{currentPointer=pointer.result};get.onsuccess=()=>{const current=get.result;if(!current){tx.abort();reject(new Error("未找到项目快照"));return;}const revision=current.revision??0;if(expectedRevision!==undefined&&revision!==expectedRevision){tx.abort();reject(new Error(`项目已被其他页面修改（当前版本 ${revision}，本页版本 ${expectedRevision}）`));return;}store.delete(`project:${projectHash}`);if(currentPointer?.projectHash===projectHash)store.delete(ACTIVE_POINTER_KEY);};get.onerror=()=>reject(get.error||new Error("读取项目失败"));tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error||new Error("删除项目失败"));tx.onabort=()=>{};});}finally{db.close();}
  publishWorkspaceEvent({type:"deleted",projectHash});
}

export async function estimateWorkspaceStorage(){
  if(typeof navigator==="undefined"||!navigator.storage?.estimate)return null;const estimate=await navigator.storage.estimate();return {usage:estimate.usage??0,quota:estimate.quota??0,remaining:Math.max(0,(estimate.quota??0)-(estimate.usage??0))};
}

export async function commitConflictResolutionChecked(projectHash,expectedRevision,resolution){
  if(!resolution?.audit?.committed)throw new Error("只能持久化已提交的冲突解决事务");
  if(!Array.isArray(resolution.rules))throw new Error("冲突解决规则无效");
  const db=await openDatabase();let result;
  try{result=await new Promise((resolve,reject)=>{
    const tx=db.transaction(STORE_NAME,"readwrite"),store=tx.objectStore(STORE_NAME),get=store.get(`project:${projectHash}`);let next;
    get.onsuccess=()=>{
      const current=get.result;if(!current){tx.abort();reject(new Error("未找到项目快照"));return;}
      const revision=current.revision??0;
      if(revision!==expectedRevision){tx.abort();reject(new Error(`冲突解决已过期（当前版本 ${revision}，审核版本 ${expectedRevision}）`));return;}
      const project=current.project?{...current.project}:{};
      const audits=Array.isArray(project.conflictResolutionAudits)?project.conflictResolutionAudits:[];
      project.unknownOverrideRules=resolution.rules;
      project.conflictResolutionAudits=[...audits,resolution.audit];
      next={...current,project,revision:revision+1,updatedAt:new Date().toISOString()};
      store.put(next);
    };
    get.onerror=()=>reject(get.error||new Error("读取项目失败"));
    tx.oncomplete=()=>resolve(next);tx.onerror=()=>reject(tx.error||new Error("冲突解决持久化失败"));tx.onabort=()=>{};
  });}finally{db.close();}
  publishWorkspaceEvent({type:"conflict-resolution",projectHash,revision:result.revision});
  return {revision:result.revision,updatedAt:result.updatedAt,audit:resolution.audit};
}