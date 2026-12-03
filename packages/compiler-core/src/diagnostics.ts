import type { ScriptAst } from "./types.js";

export type DiagnosticSeverity = "info" | "warning" | "error";

export interface CompilerDiagnostic {
  code: "UNSUPPORTED_SYNTAX" | "UNTERMINATED_STRING" | "NO_TRANSLATABLE_TEXT";
  severity: DiagnosticSeverity;
  line?: number;
  nodeId?: string;
  message: string;
  source?: string;
}

export function diagnoseAst(ast: ScriptAst): CompilerDiagnostic[] {
  const diagnostics: CompilerDiagnostic[] = [];
  let translatable = 0;
  for (const node of ast.nodes) {
    if (node.type === "Dialogue" || node.type === "Choice") translatable += 1;
    if (node.type === "Code" && node.raw.trim() && !node.raw.trim().startsWith("$") && !node.raw.trim().startsWith("python")) {
      diagnostics.push({
        code: node.raw.search(/["']/u) >= 0 ? "UNTERMINATED_STRING" : "UNSUPPORTED_SYNTAX",
        severity: "warning",
        line: node.line,
        nodeId: node.id,
        message: "Parser preserved this line but could not classify it as a supported Ren'Py construct.",
        source: node.raw,
      });
    }
  }
  if (translatable === 0) {
    diagnostics.push({
      code: "NO_TRANSLATABLE_TEXT",
      severity: "info",
      message: "No dialogue or choice text was extracted from this source.",
    });
  }
  return diagnostics;
}
