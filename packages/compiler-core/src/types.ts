export type Offset = number;

export interface SourceRange {
  start: Offset;
  end: Offset;
  line: number;
}

export interface BaseNode extends SourceRange {
  id: string;
  raw: string;
  indent: number;
}

export interface DialogueNode extends BaseNode {
  type: "Dialogue";
  speaker?: string;
  content: QuotedContent;
}

export interface ChoiceNode extends BaseNode {
  type: "Choice";
  content: QuotedContent;
}

export interface CommandArgument {
  kind: "positional" | "keyword" | "flag";
  name?: string;
  raw: string;
  value?: string;
}

export interface CommandNode extends BaseNode {
  type: "Command";
  command: string;
  arguments: CommandArgument[];
}

export interface LabelNode extends BaseNode {
  type: "Label";
  name: string;
}

export interface CodeNode extends BaseNode {
  type: "Code";
}

export interface CommentNode extends BaseNode {
  type: "Comment";
}

export interface BlankNode extends BaseNode {
  type: "Blank";
}

export type ScriptNode = DialogueNode | ChoiceNode | CommandNode | LabelNode | CodeNode | CommentNode | BlankNode;

export interface ScriptAst {
  language: "renpy";
  source: string;
  nodes: ScriptNode[];
}

export interface TextPart {
  kind: "text";
  value: string;
}

export interface ProtectedPart {
  kind: "protected";
  syntax: "renpy-interpolation" | "renpy-text-tag" | "escape";
  value: string;
}

export type ContentPart = TextPart | ProtectedPart;

export interface QuotedContent {
  quote: "\"" | "'";
  raw: string;
  parts: ContentPart[];
}

export interface TranslationFragment {
  id: string;
  unitId: string;
  source: string;
  partIndex: number;
}

export interface TranslationUnit {
  id: string;
  nodeId: string;
  kind: "dialogue" | "choice";
  fragments: TranslationFragment[];
}

export interface TranslationIr {
  version: 1;
  language: "renpy";
  ast: ScriptAst;
  units: TranslationUnit[];
}

export interface FragmentTranslation {
  fragmentId: string;
  target: string;
}
