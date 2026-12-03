import { describe, expect, it } from "vitest";
import { TASK_PROTOCOL_VERSION, type TaskEvent } from "@stwb/task-protocol";
import { CompilerTaskRunner, type TranslationProvider } from "../src/index.js";

const provider: TranslationProvider = {
  id: "deepseek-harness",
  displayName: "DeepSeek Harness",
  kind: "MODEL",
  stability: "OFFICIAL",
  capabilities: { batching: true, streaming: false, languageDetection: false, glossary: false, structuredOutput: true, maxBatchItems: 20, maxCharactersPerRequest: 10000, maxConcurrency: 1, supportsCancellation: true },
  probe: async () => ({ health: "READY", latencyMs: 1, message: "ok" }),
  translate: async (request) => ({ requestId: request.requestId, providerId: "deepseek-harness", translations: request.texts.map((x) => x === "Hello " ? "你好 " : x), warnings: [] }),
};

const request = {
  protocolVersion: TASK_PROTOCOL_VERSION,
  requestId: "REQ1",
  language: "renpy" as const,
  targetLanguage: "zh-CN",
  providerId: "deepseek-harness",
  files: [{ path: "game/script.rpy", content: 'label start:\ne "Hello [player_name]"\n' }],
};

describe("compiler task runner", () => {
  it("executes compile, translate, validate, and output lifecycle", async () => {
    const events: TaskEvent[] = [];
    const runner = new CompilerTaskRunner({ resolveProvider: () => provider, createTaskId: () => "TASK1", onEvent: (event) => events.push(event) });
    const created = runner.create(request);
    const completed = await runner.run(created.taskId);
    expect(completed.status).toBe("COMPLETED");
    expect(completed.progress.percent).toBe(100);
    expect(completed.outputs?.[0]?.content).toContain('e "你好 [player_name]"');
    expect(events.some((event) => event.type === "completed")).toBe(true);
  });

  it("reports an unknown provider without starting translation", async () => {
    const runner = new CompilerTaskRunner({ resolveProvider: () => undefined, createTaskId: () => "TASK2" });
    const completed = await runner.run(runner.create(request).taskId);
    expect(completed.status).toBe("FAILED");
    expect(completed.error?.code).toBe("PROVIDER_NOT_FOUND");
  });

  it("supports cancellation before execution", async () => {
    const runner = new CompilerTaskRunner({ resolveProvider: () => provider, createTaskId: () => "TASK3" });
    const task = runner.create(request);
    expect(runner.cancel(task.taskId).status).toBe("CANCELLED");
    expect((await runner.run(task.taskId)).status).toBe("CANCELLED");
  });
});
