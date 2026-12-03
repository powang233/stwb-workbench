import { describe, expect, it } from "vitest";
import { applyTranslations, buildTranslationIr, getModelPayload, parseRenpy } from "../src/index.js";

describe("compiler-first Ren'Py pipeline", () => {
  it("accepts commands with omitted, optional, reordered, and named parameters", () => {
    const ast = parseRenpy([
      "show eileen",
      "show eileen at center",
      "show eileen zorder 5 at center",
      "play music \"bgm.ogg\" fadein 1.0 loop",
      "show eileen xalign=0.5",
    ].join("\n"));
    const commands = ast.nodes.filter((node) => node.type === "Command");
    expect(commands).toHaveLength(5);
    expect(commands[0]).toMatchObject({ command: "show", arguments: [{ kind: "positional", value: "eileen" }] });
    expect(commands[2]).toMatchObject({ command: "show" });
  });

  it("sends only natural-language fragments to the model", () => {
    const source = 'show eileen at center\ne "Hello, [player_name]! {color=#f00}Welcome{/color}."\njump route_a\n';
    const ir = buildTranslationIr(parseRenpy(source));
    expect(getModelPayload(ir).map((item) => item.source)).toEqual(["Hello, ", "! ", "Welcome", "."]);
    expect(JSON.stringify(getModelPayload(ir))).not.toContain("player_name");
    expect(JSON.stringify(getModelPayload(ir))).not.toContain("color=#f00");
    expect(JSON.stringify(getModelPayload(ir))).not.toContain("jump");
  });

  it("restores protected syntax without exposing it to the model", () => {
    const source = 'e "Hello, [player_name]!"\n';
    const ir = buildTranslationIr(parseRenpy(source));
    const payload = getModelPayload(ir);
    const result = applyTranslations(ir, [
      { fragmentId: payload[0]!.id, target: "你好，" },
      { fragmentId: payload[1]!.id, target: "！" },
    ]);
    expect(result).toBe('e "你好，[player_name]！"\n');
  });

  it("extracts menu choices but not labels or control flow", () => {
    const source = 'label start:\n    menu:\n        "Go outside":\n            jump outside\n';
    const ir = buildTranslationIr(parseRenpy(source));
    expect(getModelPayload(ir).map((item) => item.source)).toEqual(["Go outside"]);
  });
});
