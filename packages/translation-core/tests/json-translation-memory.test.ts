import { mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { JsonTranslationMemory } from "../src/json-translation-memory.js";

describe("JSON translation memory", () => {
  it("persists and reloads entries atomically", async () => {
    const directory = await mkdtemp(join(tmpdir(), "stwb-tm-"));
    const path = join(directory, "memory.json");
    const key = { sourceLanguage: "en", targetLanguage: "zh-CN", source: "Hello" };
    const first = new JsonTranslationMemory(path);
    await first.set(key, "你好");
    const second = new JsonTranslationMemory(path);
    expect(await second.get(key)).toBe("你好");
    expect(await second.size()).toBe(1);
    expect(JSON.parse(await readFile(path, "utf8"))).toMatchObject({ version: 1 });
  });
});
