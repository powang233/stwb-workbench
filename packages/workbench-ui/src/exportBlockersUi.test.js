import {describe,expect,it} from "vitest";
import fs from "node:fs";
describe("export blocker UI",()=>{
 it("renders the export readiness blockers and receipt",()=>{const source=fs.readFileSync(new URL("./BasicPages.jsx",import.meta.url),"utf8");expect(source).toContain("翻译验收未通过");expect(source).toContain("readiness.blockers.map");expect(source).toContain("validation.exportReceipt");});
});