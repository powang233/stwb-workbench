import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { TASK_PROTOCOL_VERSION } from "@stwb/task-protocol";
import type { TranslationProvider } from "@stwb/translation-core";
import { createTaskHttpServer, JsonTaskSnapshotStore } from "../src/index.js";

const provider: TranslationProvider = {
  id: "deepseek-harness", displayName: "Harness", kind: "MODEL", stability: "OFFICIAL",
  capabilities: { batching: true, streaming: false, languageDetection: false, glossary: false, structuredOutput: true, maxBatchItems: 20, maxCharactersPerRequest: 10000, maxConcurrency: 1, supportsCancellation: true },
  probe: async () => ({ health: "READY", latencyMs: 1, message: "ok" }),
  translate: async (request) => ({ requestId: request.requestId, providerId: "deepseek-harness", translations: request.texts.map((text) => text === "Hello" ? "你好" : text), warnings: [] }),
};

describe("task HTTP server", () => {
  it("creates, executes, persists, and retrieves a task", async () => {
    const directory = await mkdtemp(join(tmpdir(), "stwb-server-"));
    const app = await createTaskHttpServer({ store: new JsonTaskSnapshotStore(join(directory, "tasks.json")), resolveProvider: () => provider, createTaskId: () => "HTTP1" });
    const address = await app.listen(); const base = `http://${address.host}:${address.port}`;
    try {
      const created = await fetch(`${base}/api/v1/compiler-tasks`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ protocolVersion: TASK_PROTOCOL_VERSION, requestId: "R1", language: "renpy", targetLanguage: "zh-CN", providerId: "deepseek-harness", files: [{ path: "game/a.rpy", content: 'e "Hello"\n' }] }) });
      expect(created.status).toBe(202);
      let task = await created.json() as { taskId: string; status: string; outputs?: Array<{ content: string }> };
      for (let i = 0; i < 30 && task.status !== "COMPLETED"; i += 1) { await new Promise((r) => setTimeout(r, 10)); task = await (await fetch(`${base}/api/v1/compiler-tasks/${task.taskId}`)).json() as typeof task; }
      expect(task.status).toBe("COMPLETED");
      expect(task.outputs?.[0]?.content).toContain("你好");
      expect((await app.runner.get("HTTP1")).status).toBe("COMPLETED");
    } finally { await app.close(); }
  });

  it("proxies single and batch translation requests through /api/translate", async () => {
    const directory = await mkdtemp(join(tmpdir(), "stwb-server-"));
    const app = await createTaskHttpServer({ store: new JsonTaskSnapshotStore(join(directory, "tasks.json")), resolveProvider: () => provider, resolveDefaultProvider: () => provider, createTaskId: () => "HTTP2" });
    const address = await app.listen(); const base = `http://${address.host}:${address.port}`;
    try {
      const single = await fetch(`${base}/api/translate`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ schema: "stwb.translation-request.v1", provider: "model-proxy", sourceLanguage: "en", targetLanguage: "zh-Hans", text: "Hello", terminology: [{ source: "Hello", target: "你好" }], idempotencyKey: "K1" }) });
      expect(single.status).toBe(200);
      const singleBody = await single.json() as { translation: string; providerId: string; requestId: string; terminologyCandidates: unknown[] };
      expect(singleBody.translation).toBe("你好");
      expect(singleBody.providerId).toBe("deepseek-harness");
      expect(singleBody.requestId).toBe("K1");
      expect(singleBody.terminologyCandidates).toEqual([]);

      const batch = await fetch(`${base}/api/translate`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ schema: "stwb.translation-batch-request.v1", provider: "model-proxy", sourceLanguage: "en", targetLanguage: "zh-Hans", items: [{ text: "Hello" }, { text: "World" }] }) });
      expect(batch.status).toBe(200);
      const batchBody = await batch.json() as { translations: string[]; providerId: string };
      expect(batchBody.translations).toEqual(["你好", "World"]);
      expect(batchBody.providerId).toBe("deepseek-harness");
    } finally { await app.close(); }
  });

  it("rejects /api/translate when no default provider is configured", async () => {
    const directory = await mkdtemp(join(tmpdir(), "stwb-server-"));
    const app = await createTaskHttpServer({ store: new JsonTaskSnapshotStore(join(directory, "tasks.json")), resolveProvider: () => provider, createTaskId: () => "HTTP3" });
    const address = await app.listen(); const base = `http://${address.host}:${address.port}`;
    try {
      const response = await fetch(`${base}/api/translate`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: "Hello" }) });
      expect(response.status).toBe(404);
      expect(await response.json()).toEqual({ error: "PROVIDER_NOT_FOUND", provider: null });
    } finally { await app.close(); }
  });
});