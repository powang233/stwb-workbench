import { describe, expect, it } from "vitest";
import { compileRenpyProject, diagnoseAst, parseRenpy } from "../src/index.js";

describe("project compiler and diagnostics", () => {
  it("compiles only Ren'Py files in a project", () => {
    const project = compileRenpyProject([
      { path: "game/a.rpy", content: 'e "Hello"\n' },
      { path: "game/b.rpy", content: '"Choice":\n' },
      { path: "README.md", content: "ignore" },
    ]);
    expect(project.files.map((file) => file.path)).toEqual(["game/a.rpy", "game/b.rpy"]);
    expect(project.translationFragments).toBe(2);
  });

  it("reports preserved unsupported syntax", () => {
    const diagnostics = diagnoseAst(parseRenpy("custom statement value\n"));
    expect(diagnostics.map((item) => item.code)).toContain("UNSUPPORTED_SYNTAX");
  });
});
