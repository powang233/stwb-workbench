import { buildTranslationIr } from "./tir.js";
import { diagnoseAst, type CompilerDiagnostic } from "./diagnostics.js";
import { parseRenpy } from "./renpy-parser.js";
import type { TranslationIr } from "./types.js";

export interface ProjectSourceFile {
  path: string;
  content: string;
}

export interface CompiledProjectFile {
  path: string;
  ir: TranslationIr;
  diagnostics: CompilerDiagnostic[];
}

export interface CompiledProject {
  language: "renpy";
  files: CompiledProjectFile[];
  diagnostics: CompilerDiagnostic[];
  translationFragments: number;
}

export function compileRenpyProject(files: ProjectSourceFile[]): CompiledProject {
  const compiled = files
    .filter((file) => file.path.toLowerCase().endsWith(".rpy"))
    .map((file) => {
      const ast = parseRenpy(file.content);
      return { path: file.path, ir: buildTranslationIr(ast), diagnostics: diagnoseAst(ast) };
    });
  return {
    language: "renpy",
    files: compiled,
    diagnostics: compiled.flatMap((file) => file.diagnostics.map((item) => ({ ...item, message: `${file.path}: ${item.message}` }))),
    translationFragments: compiled.reduce((sum, file) => sum + file.ir.units.reduce((n, unit) => n + unit.fragments.length, 0), 0),
  };
}
