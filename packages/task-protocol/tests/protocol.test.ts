import { describe, expect, it } from "vitest";
import { TASK_PROTOCOL_VERSION, validateCreateTaskRequest } from "../src/index.js";

describe("task protocol", () => {
  it("accepts a valid compiler task", () => {
    expect(() => validateCreateTaskRequest({
      protocolVersion: TASK_PROTOCOL_VERSION,
      requestId: "R1",
      language: "renpy",
      targetLanguage: "zh-CN",
      providerId: "deepseek-harness",
      files: [{ path: "game/script.rpy", content: 'e "Hello"' }],
    })).not.toThrow();
  });

  it("rejects unsupported protocol versions", () => {
    expect(() => validateCreateTaskRequest({ protocolVersion: 2 })).toThrow(/Unsupported/);
  });
});
