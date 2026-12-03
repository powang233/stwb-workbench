import {describe,expect,it} from "vitest";
import {CURRENT_PROJECT_SCHEMA_VERSION,validateProjectState,validateWorkspaceBackup} from "./workspaceSchema.js";
describe("current workspace schema",()=>{
  it("rejects old and partial projects without migration",()=>{expect(()=>validateProjectState({schemaVersion:4})).toThrow("项目数据结构版本不匹配，请新建项目");});
  it("accepts only the current backup envelope",()=>{expect(()=>validateWorkspaceBackup({format:"stwb-workspace-backup",version:4})).toThrow("只接受当前版本备份");expect(CURRENT_PROJECT_SCHEMA_VERSION).toBe(27);});
});
