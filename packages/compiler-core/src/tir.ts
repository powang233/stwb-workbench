import { stableFragmentId, stableUnitId } from "./stable-id.js";
import type {
  FragmentTranslation,
  ScriptAst,
  TranslationFragment,
  TranslationIr,
  TranslationUnit,
} from "./types.js";

export function buildTranslationIr(ast: ScriptAst): TranslationIr {
  const units: TranslationUnit[] = [];
  for (const node of ast.nodes) {
    if (node.type !== "Dialogue" && node.type !== "Choice") continue;
    const unitId = stableUnitId(ast.language, node.start, node.type);
    const fragments: TranslationFragment[] = [];
    node.content.parts.forEach((part, partIndex) => {
      if (part.kind !== "text" || !part.value.trim()) return;
      fragments.push({
        id: stableFragmentId(unitId, partIndex, part.value),
        unitId,
        source: part.value,
        partIndex,
      });
    });
    if (fragments.length) {
      units.push({ id: unitId, nodeId: node.id, kind: node.type === "Dialogue" ? "dialogue" : "choice", fragments });
    }
  }

  return { version: 1, language: "renpy", ast, units };
}

export function getModelPayload(ir: TranslationIr): TranslationFragment[] {
  return ir.units.flatMap((unit) => unit.fragments.map((fragment) => ({ ...fragment })));
}

export function applyTranslations(ir: TranslationIr, translations: FragmentTranslation[]): string {
  const targets = new Map(translations.map((item) => [item.fragmentId, item.target] as const));
  const fragmentByNodeAndPart = new Map<string, TranslationFragment>();
  for (const unit of ir.units) {
    for (const fragment of unit.fragments) {
      fragmentByNodeAndPart.set(`${unit.nodeId}:${fragment.partIndex}`, fragment);
    }
  }

  const replacements: Array<{ start: number; end: number; value: string }> = [];
  for (const node of ir.ast.nodes) {
    if (node.type !== "Dialogue" && node.type !== "Choice") continue;
    const rebuilt = node.content.parts.map((part, partIndex) => {
      if (part.kind === "protected") return part.value;
      const fragment = fragmentByNodeAndPart.get(`${node.id}:${partIndex}`);
      if (!fragment) return part.value;
      return targets.get(fragment.id) ?? part.value;
    }).join("");

    const quoteStart = node.raw.indexOf(node.content.quote);
    if (quoteStart < 0) continue;
    const contentStart = node.start + quoteStart + 1;
    replacements.push({ start: contentStart, end: contentStart + node.content.raw.length, value: rebuilt });
  }

  let output = ir.ast.source;
  replacements.sort((a, b) => b.start - a.start);
  for (const replacement of replacements) {
    output = output.slice(0, replacement.start) + replacement.value + output.slice(replacement.end);
  }
  return output;
}
