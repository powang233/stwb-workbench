import type { ScriptAst, TranslationIr } from "./types.js";
import { parseRenpy } from "./renpy-parser.js";

export interface StructuralValidationIssue {
  code:
    | "NODE_COUNT_CHANGED"
    | "NODE_TYPE_CHANGED"
    | "COMMAND_CHANGED"
    | "LABEL_CHANGED"
    | "PROTECTED_PART_CHANGED";
  nodeId?: string;
  message: string;
}

export interface StructuralValidationResult {
  ok: boolean;
  issues: StructuralValidationIssue[];
}

function protectedValues(ast: ScriptAst, nodeIndex: number): string[] {
  const node = ast.nodes[nodeIndex];
  if (!node || (node.type !== "Dialogue" && node.type !== "Choice")) return [];
  return node.content.parts
    .filter((part) => part.kind === "protected")
    .map((part) => part.value);
}

export function validateCompiledOutput(ir: TranslationIr, output: string): StructuralValidationResult {
  const reparsed = parseRenpy(output);
  const issues: StructuralValidationIssue[] = [];
  const originalNodes = ir.ast.nodes;
  const outputNodes = reparsed.nodes;

  if (originalNodes.length !== outputNodes.length) {
    issues.push({
      code: "NODE_COUNT_CHANGED",
      message: `Node count changed from ${originalNodes.length} to ${outputNodes.length}`,
    });
  }

  const count = Math.min(originalNodes.length, outputNodes.length);
  for (let i = 0; i < count; i += 1) {
    const before = originalNodes[i]!;
    const after = outputNodes[i]!;
    if (before.type !== after.type) {
      issues.push({
        code: "NODE_TYPE_CHANGED",
        nodeId: before.id,
        message: `Node ${before.id} changed from ${before.type} to ${after.type}`,
      });
      continue;
    }
    if (before.type === "Command" && after.type === "Command") {
      if (before.command !== after.command || JSON.stringify(before.arguments) !== JSON.stringify(after.arguments)) {
        issues.push({
          code: "COMMAND_CHANGED",
          nodeId: before.id,
          message: `Command node ${before.id} changed`,
        });
      }
    }
    if (before.type === "Label" && after.type === "Label" && before.name !== after.name) {
      issues.push({
        code: "LABEL_CHANGED",
        nodeId: before.id,
        message: `Label ${before.name} changed to ${after.name}`,
      });
    }
    const beforeProtected = protectedValues(ir.ast, i);
    const afterProtected = protectedValues(reparsed, i);
    if (JSON.stringify(beforeProtected) !== JSON.stringify(afterProtected)) {
      issues.push({
        code: "PROTECTED_PART_CHANGED",
        nodeId: before.id,
        message: `Protected syntax changed in node ${before.id}`,
      });
    }
  }

  return { ok: issues.length === 0, issues };
}
