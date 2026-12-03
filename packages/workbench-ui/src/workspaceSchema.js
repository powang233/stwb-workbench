import {verifyWorkspaceRecord,workspaceRecordChecksum} from "./workspaceIntegrity.js";
import {CURRENT_PROJECT_SCHEMA_VERSION,CURRENT_WORKSPACE_BACKUP_VERSION,assertCurrentProjectState} from "./projectSchema.js";
export {CURRENT_PROJECT_SCHEMA_VERSION,CURRENT_WORKSPACE_BACKUP_VERSION,assertCurrentProjectState};
export function validateProjectState(project){return assertCurrentProjectState(project);}
export function validateWorkspaceBackup(payload){
 if(!payload||payload.format!=="stwb-workspace-backup")throw new Error("不是有效的工作区备份");
 if(payload.version!==CURRENT_WORKSPACE_BACKUP_VERSION||payload.schemaVersion!==CURRENT_PROJECT_SCHEMA_VERSION)throw new Error("备份数据结构已过期，只接受当前版本备份");
 if(!payload.record||!verifyWorkspaceRecord(payload.record,payload.checksum))throw new Error("工作区备份校验失败");
 if("project" in payload.record)throw new Error("工作区备份包含重复项目副本");
 const snapshot=JSON.parse(payload.record.raw);const project=assertCurrentProjectState(snapshot.project);
 if(project.projectHash!==payload.record.projectHash)throw new Error("备份 projectHash 与快照内容不一致");
 return payload;
}