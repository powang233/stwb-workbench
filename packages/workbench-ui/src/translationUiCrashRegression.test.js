import {describe,expect,it} from "vitest";
import {readFileSync} from "node:fs";

const workspace=readFileSync(new URL("./TranslationWorkspace.jsx",import.meta.url),"utf8");
const context=readFileSync(new URL("./ProjectContext.jsx",import.meta.url),"utf8");

describe("translation UI crash regressions",()=>{
  it("loads translation settings before mixed-language options read them",()=>{
    expect(workspace.indexOf("const translationSettings=loadTranslationSettings()"))
      .toBeLessThan(workspace.indexOf("const mixedOptions="));
  });
  it("does not dereference a missing analysis package",()=>{
    expect(workspace).toContain("project?.analysis?.packages?.[fileId]");
  });
  it("counts normalized object records without calling trim on an object",()=>{
    expect(workspace).toContain("normalizeTranslationRecord(translationsByFile[fileId]?.[unit.id],unit).text.trim()");
    expect(workspace).not.toContain("!translationsByFile[file.id]?.[unit.id]?.trim()");
    expect(workspace).not.toContain("color:translationsByFile[fileId]?.[unit.id]?.trim()");
  });
  it("keeps functional project updates supported by translation settings",()=>{
    expect(context).toContain('typeof updater==="function"?updater(current):updater');
  });
});
