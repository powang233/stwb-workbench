import type {
  CommandArgument,
  ContentPart,
  QuotedContent,
  ScriptAst,
  ScriptNode,
  SourceRange,
} from "./types.js";

const COMMANDS = new Set([
  "show", "hide", "scene", "play", "queue", "stop", "voice",
  "jump", "call", "return", "pause", "with", "window", "camera",
  "image", "transform", "screen", "use", "python", "default", "define",
]);

function rangeAt(line: string, start: number, lineNumber: number): SourceRange {
  return { start, end: start + line.length, line: lineNumber };
}

function splitContent(raw: string): ContentPart[] {
  const parts: ContentPart[] = [];
  let text = "";
  const flush = () => {
    if (text) parts.push({ kind: "text", value: text });
    text = "";
  };

  for (let i = 0; i < raw.length;) {
    const ch = raw[i];
    if (ch === "\\" && i + 1 < raw.length) {
      flush();
      parts.push({ kind: "protected", syntax: "escape", value: raw.slice(i, i + 2) });
      i += 2;
      continue;
    }
    if (ch === "[") {
      const end = raw.indexOf("]", i + 1);
      if (end >= 0) {
        flush();
        parts.push({ kind: "protected", syntax: "renpy-interpolation", value: raw.slice(i, end + 1) });
        i = end + 1;
        continue;
      }
    }
    if (ch === "{") {
      const end = raw.indexOf("}", i + 1);
      if (end >= 0) {
        flush();
        parts.push({ kind: "protected", syntax: "renpy-text-tag", value: raw.slice(i, end + 1) });
        i = end + 1;
        continue;
      }
    }
    text += ch;
    i += 1;
  }
  flush();
  return parts;
}

function quoted(raw: string, quote: "\"" | "'"): QuotedContent {
  return { quote, raw, parts: splitContent(raw) };
}

function tokenizeCommand(input: string): string[] {
  const tokens: string[] = [];
  let token = "";
  let quote: "\"" | "'" | undefined;
  let escaped = false;
  for (const ch of input) {
    if (escaped) {
      token += ch;
      escaped = false;
      continue;
    }
    if (ch === "\\") {
      token += ch;
      escaped = true;
      continue;
    }
    if (quote) {
      token += ch;
      if (ch === quote) quote = undefined;
      continue;
    }
    if (ch === "\"" || ch === "'") {
      quote = ch;
      token += ch;
      continue;
    }
    if (/\s/u.test(ch)) {
      if (token) tokens.push(token);
      token = "";
      continue;
    }
    token += ch;
  }
  if (token) tokens.push(token);
  return tokens;
}

function parseArguments(tokens: string[]): CommandArgument[] {
  const args: CommandArgument[] = [];
  const keywordNames = new Set(["at", "as", "behind", "onlayer", "zorder", "fadein", "fadeout", "volume", "loop"]);
  for (let i = 0; i < tokens.length; i += 1) {
    const raw = tokens[i] ?? "";
    const eq = raw.indexOf("=");
    if (eq > 0) {
      args.push({ kind: "keyword", name: raw.slice(0, eq), raw, value: raw.slice(eq + 1) });
      continue;
    }
    if (keywordNames.has(raw)) {
      const next = tokens[i + 1];
      if (next && !keywordNames.has(next)) {
        args.push({ kind: "keyword", name: raw, raw: `${raw} ${next}`, value: next });
        i += 1;
      } else {
        args.push({ kind: "flag", name: raw, raw });
      }
      continue;
    }
    args.push({ kind: "positional", raw, value: raw });
  }
  return args;
}

function findClosingQuote(line: string, start: number, quote: "\"" | "'"): number {
  let escaped = false;
  for (let i = start; i < line.length; i += 1) {
    const ch = line[i];
    if (escaped) {
      escaped = false;
      continue;
    }
    if (ch === "\\") {
      escaped = true;
      continue;
    }
    if (ch === quote) return i;
  }
  return -1;
}

export function parseRenpy(source: string): ScriptAst {
  const lines = source.split(/(?<=\n)/u);
  const nodes: ScriptNode[] = [];
  let offset = 0;
  let sequence = 0;

  for (let index = 0; index < lines.length; index += 1) {
    const rawWithNl = lines[index] ?? "";
    const line = rawWithNl.replace(/\r?\n$/u, "");
    const indent = line.length - line.trimStart().length;
    const trimmed = line.trim();
    const base = { id: `N${++sequence}`, raw: line, indent, ...rangeAt(line, offset, index + 1) };

    if (!trimmed) {
      nodes.push({ ...base, type: "Blank" });
    } else if (trimmed.startsWith("#")) {
      nodes.push({ ...base, type: "Comment" });
    } else {
      const label = /^label\s+([A-Za-z_][\w.]*)\s*:\s*$/u.exec(trimmed);
      if (label?.[1]) {
        nodes.push({ ...base, type: "Label", name: label[1] });
      } else if (trimmed.startsWith("$") || trimmed.startsWith("init python") || trimmed === "python:") {
        nodes.push({ ...base, type: "Code" });
      } else {
        const commandTokens = tokenizeCommand(trimmed.replace(/:$/u, ""));
        const commandName = commandTokens[0];
        if (commandName && COMMANDS.has(commandName)) {
          nodes.push({ ...base, type: "Command", command: commandName, arguments: parseArguments(commandTokens.slice(1)) });
          offset += rawWithNl.length;
          continue;
        }
        const firstQuote = line.search(/["']/u);
        if (firstQuote >= 0) {
          const quote = line[firstQuote] as "\"" | "'";
          const closing = findClosingQuote(line, firstQuote + 1, quote);
          if (closing > firstQuote) {
            const before = line.slice(0, firstQuote).trim();
            const after = line.slice(closing + 1).trim();
            const content = quoted(line.slice(firstQuote + 1, closing), quote);
            const isChoice = after.startsWith(":");
            if (isChoice) {
              nodes.push({ ...base, type: "Choice", content });
            } else if (!before || /^[A-Za-z_][\w.]*$/u.test(before)) {
              nodes.push(before
                ? { ...base, type: "Dialogue", speaker: before, content }
                : { ...base, type: "Dialogue", content });
            } else {
              nodes.push({ ...base, type: "Code" });
            }
          } else {
            nodes.push({ ...base, type: "Code" });
          }
        } else {
          const tokens = tokenizeCommand(trimmed.replace(/:$/u, ""));
          const command = tokens[0];
          if (command && COMMANDS.has(command)) {
            nodes.push({ ...base, type: "Command", command, arguments: parseArguments(tokens.slice(1)) });
          } else {
            nodes.push({ ...base, type: "Code" });
          }
        }
      }
    }
    offset += rawWithNl.length;
  }

  return { language: "renpy", source, nodes };
}
