import {describe,expect,it} from "vitest";
import fs from "node:fs";
describe("task queue uses one state machine",()=>{const source=fs.readFileSync(new URL("./TaskQueuePage.jsx",import.meta.url),"utf8");it("removes legacy status controls",()=>{for(const stale of ["运行/重试","暂停并保存点","saveCheckpoint(","changeStatus="])expect(source).not.toContain(stale);});it("exposes state-machine actions and failed unit evidence",()=>{for(const current of ["开始自动翻译","继续剩余单元","安全暂停","失败单元","source {unit.sourceHash}","context {unit.contextHash}"])expect(source).toContain(current);});});
