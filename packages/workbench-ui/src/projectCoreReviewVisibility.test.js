import {describe,expect,it} from "vitest";
import fs from "node:fs";
describe("project core review visibility",()=>{const source=fs.readFileSync(new URL("./ProjectCorePage.jsx",import.meta.url),"utf8");it("shows the exact candidate and structural source before quick review",()=>{expect(source).toContain("待判断内容：");expect(source).toContain("item.unknown.raw");expect(source).toContain("item.unknown.commandIntent?.slot?.key");expect(source).toContain("item.unknown.occurrences?.[0]?.documentId");});});
