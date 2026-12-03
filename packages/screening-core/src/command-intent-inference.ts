import {smoothedHistoryStrength} from "./review-evidence.js";
import type { ParsedCommandArgument, ParsedCommandLine } from "./generic-command.js";
import { resourceLikeRegex } from "./resource-patterns.js";

export type CommandIntent =
  | "TEXT_OUTPUT"
  | "CHOICE_OUTPUT"
  | "RESOURCE_REFERENCE"
  | "FLOW_CONTROL"
  | "DATA_ASSIGNMENT"
  | "ENTITY_REFERENCE"
  | "UNKNOWN";

export type IntentEvidenceSource =
  | "exact-keyword"
  | "alias"
  | "compound"
  | "parameter-name"
  | "parameter-shape"
  | "project-history";

export interface IntentEvidence {
  token: string;
  source: IntentEvidenceSource;
  contribution: number;
  note: string;
}

export interface IntentHypothesis {
  intent: CommandIntent;
  score: number;
  evidence: IntentEvidence[];
}

export interface CommandIntentObservation {
  intent: Exclude<CommandIntent, "UNKNOWN">;
  positive: number;
  negative?: number;
  reviewed?: boolean;
}

export interface CommandIntentInferenceContext {
  commandName: string;
  arguments?: ParsedCommandArgument[];
  projectHistory?: CommandIntentObservation[];
}

export interface CommandIntentInference {
  command: string;
  tokens: string[];
  hypotheses: IntentHypothesis[];
  primary: CommandIntent;
  confidence: number;
  margin: number;
  ambiguous: boolean;
}

const STOP_WORDS = new Set(["cmd", "command", "do", "exec", "run", "process", "handle", "action", "func", "function"]);

const ALIASES: Record<string, string[]> = {
  msg: ["message"], dlg: ["dialogue"], txt: ["text"], cap: ["caption"],
  bg: ["background"], bgm: ["music", "background"], sfx: ["sound", "effect"], se: ["sound", "effect"],
  img: ["image"], btn: ["button"], opt: ["option"], sel: ["select"],
  chara: ["character"], chr: ["character"], npc: ["character"], res: ["resource"], cfg: ["config"]
};

const KEYWORDS: Record<Exclude<CommandIntent, "UNKNOWN">, Set<string>> = {
  TEXT_OUTPUT: new Set(["text", "message", "dialog", "dialogue", "say", "speak", "caption", "subtitle", "title", "notice", "notify", "prompt", "description", "desc", "tooltip", "hint", "print", "write"]),
  CHOICE_OUTPUT: new Set(["choice", "option", "select", "menu", "answer", "response", "item", "button"]),
  RESOURCE_REFERENCE: new Set(["image", "icon", "sprite", "background", "audio", "sound", "voice", "music", "movie", "video", "font", "texture", "asset", "resource", "file", "path", "load", "import", "include"]),
  FLOW_CONTROL: new Set(["jump", "goto", "call", "return", "branch", "next", "exit", "stop", "break", "continue", "invoke", "dispatch"]),
  DATA_ASSIGNMENT: new Set(["set", "define", "default", "let", "var", "assign", "config", "property", "attribute", "value", "state", "flag"]),
  ENTITY_REFERENCE: new Set(["character", "actor", "speaker", "person", "entity", "name", "role", "owner"])
};

const COMPOUNDS: Array<[string, string, Exclude<CommandIntent, "UNKNOWN">]> = [
  ["show", "message", "TEXT_OUTPUT"], ["display", "text", "TEXT_OUTPUT"], ["set", "caption", "TEXT_OUTPUT"],
  ["add", "choice", "CHOICE_OUTPUT"], ["menu", "item", "CHOICE_OUTPUT"],
  ["load", "image", "RESOURCE_REFERENCE"], ["play", "sound", "RESOURCE_REFERENCE"], ["play", "music", "RESOURCE_REFERENCE"], ["show", "background", "RESOURCE_REFERENCE"],
  ["jump", "label", "FLOW_CONTROL"], ["call", "function", "FLOW_CONTROL"], ["set", "variable", "DATA_ASSIGNMENT"], ["define", "character", "ENTITY_REFERENCE"]
];

const PARAMETER_HINTS: Record<string, Exclude<CommandIntent, "UNKNOWN">> = {
  text: "TEXT_OUTPUT", message: "TEXT_OUTPUT", caption: "TEXT_OUTPUT", title: "TEXT_OUTPUT", tooltip: "TEXT_OUTPUT", hint: "TEXT_OUTPUT", description: "TEXT_OUTPUT", alt: "TEXT_OUTPUT",
  choice: "CHOICE_OUTPUT", option: "CHOICE_OUTPUT", labeltext: "CHOICE_OUTPUT",
  file: "RESOURCE_REFERENCE", path: "RESOURCE_REFERENCE", image: "RESOURCE_REFERENCE", icon: "RESOURCE_REFERENCE", voice: "RESOURCE_REFERENCE", sound: "RESOURCE_REFERENCE", music: "RESOURCE_REFERENCE", resource: "RESOURCE_REFERENCE",
  speaker: "ENTITY_REFERENCE", actor: "ENTITY_REFERENCE", character: "ENTITY_REFERENCE",
  action: "FLOW_CONTROL", callback: "FLOW_CONTROL", function: "FLOW_CONTROL", targetlabel: "FLOW_CONTROL",
  value: "DATA_ASSIGNMENT", variable: "DATA_ASSIGNMENT", property: "DATA_ASSIGNMENT"
};

const RESOURCE_VALUE = resourceLikeRegex();
const NATURAL_LANGUAGE = /(?:[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]|[A-Za-z]+(?:\s+[A-Za-z]+)+)/u;

export function tokenizeCommandName(name: string): string[] {
  return name
    .replace(/^\s*(?:\*#|[@#$\\])?/u, "")
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .split(/[._:\-/\s]+/u)
    .map(token => token.toLowerCase())
    .filter(token => token && !STOP_WORDS.has(token));
}

function emptyScores() {
  return new Map<Exclude<CommandIntent, "UNKNOWN">, { score: number; evidence: IntentEvidence[] }>(
    (Object.keys(KEYWORDS) as Array<Exclude<CommandIntent, "UNKNOWN">>).map(intent => [intent, { score: 0, evidence: [] }])
  );
}

function add(scores: ReturnType<typeof emptyScores>, intent: Exclude<CommandIntent, "UNKNOWN">, contribution: number, evidence: Omit<IntentEvidence, "contribution">) {
  const entry = scores.get(intent)!;
  entry.score += contribution;
  entry.evidence.push({ ...evidence, contribution });
}

function inspectArguments(args: ParsedCommandArgument[], scores: ReturnType<typeof emptyScores>) {
  for (const arg of args) {
    const name = arg.name?.toLowerCase().replace(/[-_.]/g, "");
    if (name && PARAMETER_HINTS[name]) add(scores, PARAMETER_HINTS[name]!, 0.34, { token: arg.name!, source: "parameter-name", note: `参数名 ${arg.name} 提供角色线索` });
    const value = arg.value ?? arg.raw;
    if (RESOURCE_VALUE.test(value)) add(scores, "RESOURCE_REFERENCE", 0.22, { token: value, source: "parameter-shape", note: "参数值具有资源路径或扩展名特征" });
    else if (NATURAL_LANGUAGE.test(value)) add(scores, "TEXT_OUTPUT", 0.12, { token: value, source: "parameter-shape", note: "参数值具有自然语言特征" });
  }
}

export function inferCommandIntent(context: CommandIntentInferenceContext): CommandIntentInference {
  const rawTokens = tokenizeCommandName(context.commandName);
  const expanded: Array<{ token: string; alias: boolean; original: string }> = [];
  for (const token of rawTokens) {
    expanded.push({ token, alias: false, original: token });
    for (const alias of ALIASES[token] ?? []) expanded.push({ token: alias, alias: true, original: token });
  }
  const scores = emptyScores();
  for (const item of expanded) {
    for (const [intent, words] of Object.entries(KEYWORDS) as Array<[Exclude<CommandIntent, "UNKNOWN">, Set<string>]>) {
      if (words.has(item.token)) add(scores, intent, item.alias ? 0.15 : 0.25, { token: item.original, source: item.alias ? "alias" : "exact-keyword", note: item.alias ? `${item.original} 展开为 ${item.token}` : `命中 ${item.token}` });
    }
  }
  const tokenSet = new Set(expanded.map(item => item.token));
  for (const [a, b, intent] of COMPOUNDS) {
    if (tokenSet.has(a) && tokenSet.has(b)) add(scores, intent, 0.5, { token: `${a}+${b}`, source: "compound", note: `命中组合词 ${a}+${b}` });
  }
  inspectArguments(context.arguments ?? [], scores);
  for (const observation of context.projectHistory ?? []) {
    const total = observation.positive + (observation.negative ?? 0);
    if (total <= 0) continue;
    const {strength}=smoothedHistoryStrength(observation.positive,observation.negative??0);
    const weight = observation.reviewed ? 0.7 : 0.3;
    add(scores, observation.intent, weight * strength, { token: observation.intent, source: "project-history", note: `项目历史 ${observation.positive}/${total} 支持该推断` });
  }

  const ranked = [...scores.entries()]
    .map(([intent, value]) => ({ intent, raw: value.score, evidence: value.evidence }))
    .sort((a, b) => b.raw - a.raw);
  const total = ranked.reduce((sum, item) => sum + item.raw, 0);
  const unknownRaw = total === 0 ? 1 : Math.max(0.08, 0.45 - ranked[0]!.raw);
  const denominator = total + unknownRaw;
  const hypotheses: IntentHypothesis[] = [
    ...ranked.map(item => ({ intent: item.intent, score: Number((item.raw / denominator).toFixed(4)), evidence: item.evidence })),
    { intent: "UNKNOWN" as const, score: Number((unknownRaw / denominator).toFixed(4)), evidence: [] }
  ].sort((a, b) => b.score - a.score);
  const first = hypotheses[0]!;
  const second = hypotheses[1] ?? { score: 0 };
  const margin = Number((first.score - second.score).toFixed(4));
  return {
    command: context.commandName,
    tokens: rawTokens,
    hypotheses,
    primary: first.intent,
    confidence: first.score,
    margin,
    ambiguous: first.intent === "UNKNOWN" || first.score < 0.6 || margin < 0.2
  };
}

export function inferParsedCommandIntent(command: ParsedCommandLine, projectHistory?: CommandIntentObservation[]) {
  return inferCommandIntent({ commandName: command.token, arguments: command.arguments, ...(projectHistory ? { projectHistory } : {}) });
}
