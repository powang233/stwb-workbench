import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import type { CompilerTaskSnapshot } from "@stwb/task-protocol";

interface StoreFile { version: 1; tasks: Record<string, CompilerTaskSnapshot>; }

export class JsonTaskSnapshotStore {
  private loaded = false;
  private writeQueue: Promise<void> = Promise.resolve();
  private readonly tasks = new Map<string, CompilerTaskSnapshot>();
  constructor(private readonly filePath: string) {}

  private async load(): Promise<void> {
    if (this.loaded) return;
    this.loaded = true;
    try {
      const data = JSON.parse(await readFile(this.filePath, "utf8")) as StoreFile;
      if (data.version !== 1) throw new Error("Unsupported task snapshot store version");
      for (const [id, task] of Object.entries(data.tasks ?? {})) this.tasks.set(id, task);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    }
  }

  async put(snapshot: CompilerTaskSnapshot): Promise<void> {
    await this.load();
    this.tasks.set(snapshot.taskId, structuredClone(snapshot));
    this.writeQueue = this.writeQueue.then(() => this.flush());
    await this.writeQueue;
  }

  async get(taskId: string): Promise<CompilerTaskSnapshot | undefined> {
    await this.load();
    const task = this.tasks.get(taskId);
    return task ? structuredClone(task) : undefined;
  }

  async list(): Promise<CompilerTaskSnapshot[]> {
    await this.load();
    return [...this.tasks.values()].map((task) => structuredClone(task));
  }

  async markInterrupted(): Promise<number> {
    await this.load();
    let changed = 0;
    for (const task of this.tasks.values()) {
      if (["QUEUED", "COMPILING", "TRANSLATING", "VALIDATING"].includes(task.status)) {
        task.status = "FAILED";
        task.updatedAt = new Date().toISOString();
        task.error = { code: "PROCESS_INTERRUPTED", message: "Backend restarted before task completion", retryable: true };
        task.progress = { ...task.progress, phase: "FAILED", message: "Backend restart interrupted this task" };
        changed += 1;
      }
    }
    if (changed) await this.flush();
    return changed;
  }

  private async flush(): Promise<void> {
    await mkdir(dirname(this.filePath), { recursive: true });
    const temporary = `${this.filePath}.tmp`;
    const data: StoreFile = { version: 1, tasks: Object.fromEntries(this.tasks) };
    await writeFile(temporary, `${JSON.stringify(data, null, 2)}\n`, "utf8");
    await rename(temporary, this.filePath);
  }
}
