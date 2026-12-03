import {describe,expect,it} from "vitest";
import fs from "node:fs";
describe("current snapshot envelope",()=>{const source=fs.readFileSync(new URL("./coreAdapter.js",import.meta.url),"utf8");it("uses one current snapshot version without upgrade branches",()=>{expect(source).toContain("snapshotVersion:3");expect(source).toContain("snapshot.snapshotVersion!==3");expect(source).not.toContain("saved.version === 1");});});
