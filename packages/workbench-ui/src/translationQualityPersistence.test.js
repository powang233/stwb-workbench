import {describe,expect,it} from "vitest";
import {readFileSync} from "node:fs";
import {createCurrentProjectState,CURRENT_PROJECT_SCHEMA_VERSION} from "./projectSchema.js";
const workspace=readFileSync(new URL("./TranslationWorkspace.jsx",import.meta.url),"utf8");
describe("translation quality persistence",()=>{it("persists quality audits in schema 27",()=>{const p=createCurrentProjectState({projectHash:"p",documents:[],analysis:{},decisionLog:{},reviewQueue:{},snapshots:{},entityCandidates:{},commandIntentHistory:{},commandSlotHistory:{}});expect(CURRENT_PROJECT_SCHEMA_VERSION).toBe(27);expect(p.translationQualityAudit).toEqual([])});it("commits project audit and translation record atomically",()=>{expect(workspace).toContain("transactWorkspace(current=>");expect(workspace).toContain("project:applied.project,translationsByFile:applied.translationsByFile")});});
