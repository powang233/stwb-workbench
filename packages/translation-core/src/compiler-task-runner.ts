import { compileRenpyProject, validateCompiledOutput } from "@stwb/compiler-core";
import {
  TASK_PROTOCOL_VERSION,
  validateCreateTaskRequest,
  type CompilerTaskSnapshot,
  type CreateCompilerTaskRequest,
  type TaskDiagnostic,
  type TaskEvent,
  type TaskProgress,
} from "@stwb/task-protocol";
import { translateCompilerIr } from "./compiler-adapter.js";
import type { TranslationMemory } from "./translation-memory.js";
import type { TranslationProvider } from "./types.js";

export interface CompilerTaskRunnerOptions {
  resolveProvider(id: string): TranslationProvider | undefined;
  memory?: TranslationMemory;
  now?: () => Date;
  createTaskId?: () => string;
  onEvent?: (event: TaskEvent) => void;
}

interface TaskState {
  snapshot: CompilerTaskSnapshot;
  controller: AbortController;
  request: CreateCompilerTaskRequest;
}

export class CompilerTaskRunner {
  private readonly tasks = new Map<string, TaskState>();
  private sequence = 0;

  constructor(private readonly options: CompilerTaskRunnerOptions) {}

  create(request: CreateCompilerTaskRequest): CompilerTaskSnapshot {
    validateCreateTaskRequest(request);
    const now = (this.options.now?.() ?? new Date()).toISOString();
    const taskId = this.options.createTaskId?.() ?? `TASK_${Date.now().toString(36)}_${++this.sequence}`;
    const progress: TaskProgress = { phase: "QUEUED", completed: 0, total: request.files.length, percent: 0, message: "Task queued" };
    const snapshot: CompilerTaskSnapshot = {
      protocolVersion: TASK_PROTOCOL_VERSION,
      taskId,
      requestId: request.requestId,
      status: "QUEUED",
      createdAt: now,
      updatedAt: now,
      progress,
      diagnostics: [],
    };
    this.tasks.set(taskId, { snapshot, controller: new AbortController(), request });
    this.emit({ type: "snapshot", task: snapshot });
    return structuredClone(snapshot);
  }

  get(taskId: string): CompilerTaskSnapshot {
    const task = this.requireTask(taskId);
    return structuredClone(task.snapshot);
  }

  cancel(taskId: string): CompilerTaskSnapshot {
    const task = this.requireTask(taskId);
    if (["COMPLETED", "FAILED", "CANCELLED"].includes(task.snapshot.status)) return this.get(taskId);
    task.controller.abort();
    this.update(task, "CANCELLED", task.snapshot.progress.completed, task.snapshot.progress.total, "Task cancelled");
    this.emit({ type: "cancelled", task: task.snapshot });
    return this.get(taskId);
  }

  async run(taskId: string): Promise<CompilerTaskSnapshot> {
    const task = this.requireTask(taskId);
    const provider = this.options.resolveProvider(task.request.providerId);
    if (!provider) return this.fail(task, "PROVIDER_NOT_FOUND", `Provider not found: ${task.request.providerId}`, false);
    try {
      this.assertActive(task);
      this.update(task, "COMPILING", 0, task.request.files.length, "Compiling project sources");
      const project = compileRenpyProject(task.request.files);
      task.snapshot.diagnostics = project.diagnostics.map((item): TaskDiagnostic => ({
        code: item.code,
        severity: item.severity,
        message: item.message,
        ...(item.line !== undefined ? { line: item.line } : {}),
      }));
      const outputs = [];
      for (let index = 0; index < project.files.length; index += 1) {
        this.assertActive(task);
        const file = project.files[index]!;
        this.update(task, "TRANSLATING", index, project.files.length, `Translating ${file.path}`);
        const translated = await translateCompilerIr(file.ir, provider, {
          requestId: `${task.request.requestId}:${index}`,
          targetLanguage: task.request.targetLanguage,
          ...(task.request.sourceLanguage !== undefined ? { sourceLanguage: task.request.sourceLanguage } : {}),
          ...(task.request.glossary !== undefined ? { glossary: task.request.glossary } : {}),
          signal: task.controller.signal,
          ...(this.options.memory ? { memory: this.options.memory } : {}),
        });
        this.assertActive(task);
        this.update(task, "VALIDATING", index, project.files.length, `Validating ${file.path}`);
        const validation = validateCompiledOutput(file.ir, translated.output);
        if (!validation.ok) throw new Error(`Structural validation failed for ${file.path}: ${validation.issues.map((x) => x.code).join(", ")}`);
        outputs.push({ path: file.path, content: translated.output });
        this.update(task, "TRANSLATING", index + 1, project.files.length, `Completed ${file.path}`);
      }
      task.snapshot.outputs = outputs;
      this.update(task, "COMPLETED", project.files.length, project.files.length, "Task completed");
      this.emit({ type: "completed", task: task.snapshot });
      return this.get(taskId);
    } catch (error) {
      if (task.controller.signal.aborted) return this.get(taskId);
      return this.fail(task, "TASK_FAILED", error instanceof Error ? error.message : String(error), true);
    }
  }

  private update(task: TaskState, status: CompilerTaskSnapshot["status"], completed: number, total: number, message: string): void {
    task.snapshot.status = status;
    task.snapshot.updatedAt = (this.options.now?.() ?? new Date()).toISOString();
    task.snapshot.progress = { phase: status, completed, total, percent: total === 0 ? 100 : Math.round((completed / total) * 100), message };
    this.emit({ type: "progress", taskId: task.snapshot.taskId, progress: task.snapshot.progress });
  }

  private fail(task: TaskState, code: string, message: string, retryable: boolean): CompilerTaskSnapshot {
    task.snapshot.error = { code, message, retryable };
    this.update(task, "FAILED", task.snapshot.progress.completed, task.snapshot.progress.total, message);
    this.emit({ type: "failed", task: task.snapshot });
    return structuredClone(task.snapshot);
  }

  private assertActive(task: TaskState): void {
    if (task.controller.signal.aborted) throw new DOMException("Task cancelled", "AbortError");
  }

  private requireTask(taskId: string): TaskState {
    const task = this.tasks.get(taskId);
    if (!task) throw new Error(`Unknown task: ${taskId}`);
    return task;
  }

  private emit(event: TaskEvent): void {
    this.options.onEvent?.(structuredClone(event));
  }
}
