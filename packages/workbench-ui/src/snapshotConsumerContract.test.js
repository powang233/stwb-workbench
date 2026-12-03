import {describe,expect,it} from "vitest";
import fs from "node:fs";
for(const file of ["reviewLearningLifecycle.test.js","structuralPersistence.test.js"]){describe(file,()=>{it("reads the project branch from the snapshot envelope",()=>{const source=fs.readFileSync(new URL(`./${file}`,import.meta.url),"utf8");expect(source).toContain("restoreProjectState(serializeProject(");expect(source).toContain(").project");});});}
