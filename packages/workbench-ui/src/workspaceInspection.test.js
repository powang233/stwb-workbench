import {describe,expect,it} from "vitest";
import fs from "node:fs";
describe("current backup inspection",()=>{const source=fs.readFileSync(new URL("./workspaceStore.js",import.meta.url),"utf8");it("reports only current format facts",()=>{expect(source).toContain("version:data.version");expect(source).toContain("integrityVerified:true");for(const stale of ["sourceVersion","targetVersion","migrationRequired","original.version===3"])expect(source).not.toContain(stale);});});
