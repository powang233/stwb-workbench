export const TASK_PROTOCOL_VERSION = 1 as const;

export type TaskStatus = "DRAFT" | "PREFLIGHT" | "BLOCKED" | "QUEUED" | "LEASED" | "COMPILING" | "RUNNING" | "TRANSLATING" | "PAUSING" | "PAUSED" | "RETRY_WAIT" | "RATE_LIMITED" | "VALIDATING" | "REVIEW_REQUIRED" | "COMMITTING" | "PARTIAL" | "COMPLETED" | "FAILED" | "CANCELLING" | "CANCELLED" | "ROLLED_BACK";

export interface SourceFileInput {
  path: string;
  content: string;
}

export interface CreateCompilerTaskRequest {
  protocolVersion: typeof TASK_PROTOCOL_VERSION;
  requestId: string;
  language: "renpy";
  sourceLanguage?: string;
  targetLanguage: string;
  providerId: string;
  files: SourceFileInput[];
  glossary?: Record<string, string>;
  resumeFromTaskId?: string;
}

export interface TaskProgress {
  phase: TaskStatus;
  completed: number;
  total: number;
  percent: number;
  message: string;
}

export interface TaskDiagnostic {
  file?: string;
  code: string;
  severity: "info" | "warning" | "error";
  message: string;
  line?: number;
}

export interface CompiledFileOutput {
  path: string;
  content: string;
}

export interface CompilerTaskSnapshot {
  protocolVersion: typeof TASK_PROTOCOL_VERSION;
  taskId: string;
  requestId: string;
  status: TaskStatus;
  createdAt: string;
  updatedAt: string;
  progress: TaskProgress;
  diagnostics: TaskDiagnostic[];
  outputs?: CompiledFileOutput[];
  error?: { code: string; message: string; retryable: boolean };
}

export type TaskEvent =
  | { type: "snapshot"; task: CompilerTaskSnapshot }
  | { type: "progress"; taskId: string; progress: TaskProgress }
  | { type: "completed"; task: CompilerTaskSnapshot }
  | { type: "failed"; task: CompilerTaskSnapshot }
  | { type: "cancelled"; task: CompilerTaskSnapshot };

export interface TaskApiClient {
  create(request: CreateCompilerTaskRequest): Promise<CompilerTaskSnapshot>;
  get(taskId: string): Promise<CompilerTaskSnapshot>;
  cancel(taskId: string): Promise<CompilerTaskSnapshot>;
}

export function validateCreateTaskRequest(value: unknown): asserts value is CreateCompilerTaskRequest {
  if (!value || typeof value !== "object") throw new Error("Task request must be an object");
  const input = value as Partial<CreateCompilerTaskRequest>;
  if (input.protocolVersion !== TASK_PROTOCOL_VERSION) throw new Error("Unsupported task protocol version");
  if (!input.requestId || !input.targetLanguage || !input.providerId) throw new Error("Missing task identity, target language, or provider");
  if (input.language !== "renpy") throw new Error("Only Ren'Py task input is currently supported");
  if (!Array.isArray(input.files) || input.files.length === 0) throw new Error("At least one source file is required");
  for (const file of input.files) {
    if (!file || typeof file.path !== "string" || typeof file.content !== "string") throw new Error("Invalid source file");
  }
}
