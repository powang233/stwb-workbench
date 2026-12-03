import {describe,expect,it} from "vitest";
import fs from "node:fs";
describe("project core metrics",()=>{const source=fs.readFileSync(new URL("./ProjectCorePage.jsx",import.meta.url),"utf8");it("separates parser unknowns from generated review candidates",()=>{expect(source).toContain('["解析未知",a.totals.unknown]');expect(source).toContain('["待审核",project.reviewQueue.items.filter(item=>!item.decision).length]');});});
