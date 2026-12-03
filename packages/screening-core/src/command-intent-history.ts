import {reviewEvidenceWeight,type ReviewEvidenceSource} from "./review-evidence.js";
import type { CommandIntent, CommandIntentObservation } from "./command-intent-inference.js";

export type CommandIntentReviewAction = "CLASSIFY_UNKNOWN" | "PROTECT_UNKNOWN" | "KEEP_UNKNOWN";

export interface CommandIntentHistoryEntry {
  command: string;
  intent: Exclude<CommandIntent, "UNKNOWN">;
  positive: number;
  negative: number;
  weightedPositive:number;
  weightedNegative:number;
  reviewed: true;
  samples: number;
  conflicts: number;
  confidence: number;
}

export interface CommandIntentHistory {
  version: 1;
  entries: CommandIntentHistoryEntry[];
}

const TEXT_INTENTS = new Set<Exclude<CommandIntent, "UNKNOWN">>(["TEXT_OUTPUT", "CHOICE_OUTPUT"]);
const NON_TEXT_INTENTS = new Set<Exclude<CommandIntent, "UNKNOWN">>(["RESOURCE_REFERENCE", "FLOW_CONTROL", "DATA_ASSIGNMENT", "ENTITY_REFERENCE"]);

export function createCommandIntentHistory(): CommandIntentHistory {
  return { version: 1, entries: [] };
}

export function recordCommandIntentReview(
  history: CommandIntentHistory,
  command: string,
  inferredIntent: CommandIntent,
  action: CommandIntentReviewAction,
  source:ReviewEvidenceSource="MANUAL_SINGLE"
): CommandIntentHistory {
  if (action === "KEEP_UNKNOWN") return history;
  const normalized = command.trim().toLowerCase();
  if (!normalized) return history;
  // A protect decision proves only that the value is non-translatable. It does not
  // prove a concrete semantic role. Avoid poisoning history with DATA_ASSIGNMENT
  // when the parser has no reliable non-text intent. Explicit slot-role review is
  // recorded separately by recordExplicitCommandSlotRole.
  if(action === "PROTECT_UNKNOWN" && (inferredIntent === "UNKNOWN" || TEXT_INTENTS.has(inferredIntent))){
    const weight=reviewEvidenceWeight(source);
    const entries=history.entries.map(entry=>{
      if(entry.command!==normalized||!TEXT_INTENTS.has(entry.intent))return entry;
      const negative=entry.negative+1;
      const weightedNegative=Number((entry.weightedNegative+weight).toFixed(6));
      const samples=entry.positive+negative;
      return {...entry,negative,weightedNegative,samples,conflicts:Math.min(entry.positive,negative),confidence:samples?entry.positive/samples:0};
    });
    return {version:1,entries};
  }
  const reviewedIntent: Exclude<CommandIntent,"UNKNOWN"> = action === "CLASSIFY_UNKNOWN"
    ? "TEXT_OUTPUT"
    : inferredIntent as Exclude<CommandIntent,"UNKNOWN">;
  const existing = history.entries.find(entry => entry.command === normalized && entry.intent === reviewedIntent);
  const weight=reviewEvidenceWeight(source);
  const positive = (existing?.positive ?? 0) + 1;
  const negative = existing?.negative ?? 0;
  const weightedPositive=Number(((existing?.weightedPositive??existing?.positive??0)+weight).toFixed(6));
  const weightedNegative=existing?.weightedNegative??existing?.negative??0;
  const samples = positive + negative;
  const next: CommandIntentHistoryEntry = { command: normalized, intent: reviewedIntent, positive, negative, weightedPositive, weightedNegative, reviewed: true, samples, conflicts: Math.min(positive,negative), confidence: samples ? positive/samples : 0 };
  return { version: 1, entries: [...history.entries.filter(entry => !(entry.command === normalized && entry.intent === reviewedIntent)), next].sort((a,b) => a.command.localeCompare(b.command) || a.intent.localeCompare(b.intent)) };
}

export function observationsForCommand(history: CommandIntentHistory | undefined, command: string): CommandIntentObservation[] {
  if (!history) return [];
  const normalized = command.trim().toLowerCase();
  return history.entries
    .filter(entry => entry.command === normalized)
    .map(entry => ({ intent: entry.intent, positive: entry.weightedPositive??entry.positive, negative: entry.weightedNegative??entry.negative, reviewed: true }));
}

export function commandIntentAutoEligible(entry: CommandIntentHistoryEntry): boolean {
  return entry.samples >= 6 && entry.confidence >= 0.95 && entry.conflicts === 0;
}
