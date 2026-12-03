import { createServer, request as httpRequest, type IncomingMessage, type ServerResponse } from "node:http";
import { request as httpsRequest } from "node:https";
import { connect as tlsConnect, type TLSSocket } from "node:tls";
import { execFileSync } from "node:child_process";
import type { AddressInfo } from "node:net";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { CompilerTaskRunner, type CompilerTaskRunnerOptions, createTranslationProvider, discoverModels, ProviderError, type ProviderRuntimeConfig, type TranslationProvider, type TranslationRequest } from "@stwb/translation-core";
import { validateCreateTaskRequest, type CompilerTaskSnapshot, type TaskEvent } from "@stwb/task-protocol";
import { JsonTaskSnapshotStore } from "./snapshot-store.js";

export interface TaskServerOptions extends CompilerTaskRunnerOptions {
  host?: string;
  port?: number;
  store: JsonTaskSnapshotStore;
  maxBodyBytes?: number;
  bearerToken?: string;
  allowedOrigins?: string[];
  resolveDefaultProvider?: () => TranslationProvider | undefined;
  providerConfigStore?: JsonProviderConfigStore;
}

function isModelProviderId(id: string | undefined): boolean {
  return id === "model-proxy" || id === "openai-compatible" || id === "ollama" || id === "lm-studio";
}

export class JsonProviderConfigStore {
  private loaded = false;
  private config: ProviderRuntimeConfig | null = null;
  private backups = new Map<string, ProviderRuntimeConfig>();
  constructor(private readonly filePath: string) {}

  async init(): Promise<void> {
    if (this.loaded) return;
    this.loaded = true;
    try {
      const data = JSON.parse(await readFile(this.filePath, "utf8")) as { version?: number; config?: ProviderRuntimeConfig | null; backups?: Record<string, ProviderRuntimeConfig> };
      this.config = data.config ?? null;
      for (const [id, config] of Object.entries(data.backups ?? {})) if (config) this.backups.set(id, config);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    }
  }

  get(): ProviderRuntimeConfig | null {
    return this.config ? structuredClone(this.config) : null;
  }

  getBackup(id: string): ProviderRuntimeConfig | null {
    const config = this.backups.get(id);
    return config ? structuredClone(config) : null;
  }

  listBackups(): Array<{ id: string; config: ProviderRuntimeConfig }> {
    return [...this.backups.entries()].map(([id, config]) => ({ id, config: structuredClone(config) }));
  }

  async set(config: ProviderRuntimeConfig): Promise<void> {
    this.config = structuredClone(config);
    await this.flush();
  }

  async setBackup(id: string, config: ProviderRuntimeConfig): Promise<void> {
    this.backups.set(id, structuredClone(config));
    await this.flush();
  }

  async removeBackup(id: string): Promise<void> {
    this.backups.delete(id);
    await this.flush();
  }

  async clear(): Promise<void> {
    this.config = null;
    await this.flush();
  }

  private async flush(): Promise<void> {
    await mkdir(dirname(this.filePath), { recursive: true });
    const temporary = `${this.filePath}.tmp`;
    await writeFile(temporary, `${JSON.stringify({ version: 1, config: this.config, backups: Object.fromEntries(this.backups) }, null, 2)}\n`, "utf8");
    await rename(temporary, this.filePath);
  }
}

function sendJson(response: ServerResponse, status: number, value: unknown, origin = "null"): void {
  response.writeHead(status, { "content-type": "application/json; charset=utf-8", "access-control-allow-origin": origin });
  response.end(JSON.stringify(value));
}

async function readJson(request: IncomingMessage, limit: number): Promise<unknown> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += buffer.length;
    if (size > limit) throw new Error("REQUEST_TOO_LARGE");
    chunks.push(buffer);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8") || "null");
}

interface TranslationTerminologyItem { source?: string; target?: string; }

interface TranslationProxyPayload {
  schema?: string;
  provider?: string;
  sourceLanguage?: string;
  targetLanguage?: string;
  text?: string;
  terminology?: TranslationTerminologyItem[];
  items?: Array<{ text?: string; terminology?: TranslationTerminologyItem[] }>;
  idempotencyKey?: string;
  providerConfig?: ProviderRuntimeConfig;
}

function buildGlossary(terminology: TranslationTerminologyItem[] | undefined): Record<string, string> | undefined {
  if (!terminology?.length) return undefined;
  const glossary: Record<string, string> = {};
  for (const item of terminology) {
    if (item?.source && item?.target) glossary[item.source] = item.target;
  }
  return Object.keys(glossary).length ? glossary : undefined;
}

function buildTranslationRequest(payload: Partial<TranslationProxyPayload> | null | undefined, texts: string[], glossary?: Record<string, string>): TranslationRequest {
  return {
    requestId: payload?.idempotencyKey ?? `proxy-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    sourceLanguage: payload?.sourceLanguage,
    targetLanguage: payload?.targetLanguage ?? "zh-Hans",
    texts,
    ...(glossary ? { glossary } : {}),
  };
}

function extractJson(text: string): unknown {
  let value = String(text ?? "").trim();
  if (!value) throw new ProviderError("模型响应为空", "EMPTY_RESPONSE", true);
  if (value.startsWith("```")) {
    const nl = value.indexOf("\n");
    const lf = value.lastIndexOf("```");
    if (nl !== -1 && lf > nl) value = value.slice(nl + 1, lf).trim();
  }
  const attempts = [value, value.replace(/[“”]/g, '"').replace(/，/g, ',')];
  for (const candidate of attempts) {
    try { return JSON.parse(candidate); } catch { /* fall through to slicing */ }
    const objectStart = candidate.indexOf("{"); const objectEnd = candidate.lastIndexOf("}");
    if (objectStart !== -1 && objectEnd > objectStart) { try { return JSON.parse(candidate.slice(objectStart, objectEnd + 1)); } catch { /* continue */ } }
    const arrayStart = candidate.indexOf("["); const arrayEnd = candidate.lastIndexOf("]");
    if (arrayStart !== -1 && arrayEnd > arrayStart) { try { return JSON.parse(candidate.slice(arrayStart, arrayEnd + 1)); } catch { /* continue */ } }
  }
  throw new ProviderError("模型输出不是有效 JSON", "INVALID_MODEL_OUTPUT", true);
}

function resolveProxyProvider(options: TaskServerOptions, providerId: string | undefined): TranslationProvider | undefined {
  const id = (providerId ?? "").trim();
  if (!id || id === "model-proxy") return options.resolveDefaultProvider?.();
  return options.resolveProvider(id);
}

function resolveProviderForTranslate(options: TaskServerOptions, body: Partial<TranslationProxyPayload> | null | undefined): TranslationProvider | undefined {
  const cfg = body?.providerConfig;
  if (cfg && (cfg.endpoint || cfg.apiKey)) {
    try {
      return createTranslationProvider({ id: cfg.id ?? body?.provider, displayName: cfg.displayName, endpoint: cfg.endpoint, model: cfg.model, apiKey: cfg.apiKey, region: cfg.region, timeoutMs: cfg.timeoutMs, reasoningEffort: cfg.reasoningEffort });
    } catch {
      /* 配置不完整时回退到代理解析，交由下游返回明确错误 */
    }
  }
  return resolveProxyProvider(options, body?.provider);
}

const WEB_TRANSLATE_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/153.0.0.0 Safari/537.36 Edg/153.0.0.0";
const BING_TRANSLATE_HOST = "cn.bing.com";

function webTranslateLanguageCode(code: string, engine: "bing-web" | "google-web"): string {
  const normalized = String(code || "auto");
  if (engine === "google-web") {
    if (normalized === "zh-Hans") return "zh-CN";
    if (normalized === "zh-Hant") return "zh-TW";
  }
  return normalized;
}

interface SystemProxy { host: string; port: number; }

let cachedSystemProxy: { value: SystemProxy | null; at: number } | null = null;

function detectSystemProxy(): SystemProxy | null {
  if (cachedSystemProxy && Date.now() - cachedSystemProxy.at < 60_000) return cachedSystemProxy.value;
  let value: SystemProxy | null = null;
  if (process.platform === "win32") {
    try {
      const raw = execFileSync("reg", ["query", "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Internet Settings"], { encoding: "utf8" });
      const enable = raw.match(/ProxyEnable\s+REG_DWORD\s+0x([0-9a-f]+)/i);
      const server = raw.match(/ProxyServer\s+REG_SZ\s+(.+)/i);
      const enableValue = enable?.[1];
      const serverValue = server?.[1];
      if (enableValue && parseInt(enableValue, 16) === 1 && serverValue) {
        const entries = serverValue.split(";").map((entry) => entry.trim()).filter(Boolean);
        const httpsEntry = entries.find((entry) => entry.toLowerCase().startsWith("https=")) ?? entries.find((entry) => !entry.includes("=")) ?? entries[0];
        if (httpsEntry) {
          const rawValue = httpsEntry.includes("=") ? httpsEntry.slice(httpsEntry.indexOf("=") + 1) : httpsEntry;
          const hostPort = rawValue.replace(/^https?:\/\//i, "").replace(/\/+$/, "");
          const [host, portStr] = hostPort.split(":");
          const port = Number(portStr || 80);
          if (host && Number.isFinite(port)) value = { host, port };
        }
      }
    } catch { /* 注册表读取失败则走直连 */ }
  } else {
    const proxyUrl = process.env.HTTPS_PROXY || process.env.HTTP_PROXY || process.env.https_proxy || process.env.http_proxy;
    if (proxyUrl) {
      try {
        const url = new URL(/^https?:\/\//i.test(proxyUrl) ? proxyUrl : `http://${proxyUrl}`);
        if (url.hostname && url.port) value = { host: url.hostname, port: Number(url.port) };
      } catch { /* 非法代理配置则走直连 */ }
    }
  }
  cachedSystemProxy = { value, at: Date.now() };
  return value;
}

interface SimpleHttpResponse { status: number; body: Buffer; }

function httpsRequestViaProxy(target: URL, proxy: SystemProxy, method: string, headers: Record<string, string>, body?: string, signal?: AbortSignal): Promise<SimpleHttpResponse> {
  return new Promise((resolve, reject) => {
    const port = Number(target.port || 443);
    const authority = `${target.hostname}:${port}`;
    let settled = false;
    let tlsSocket: TLSSocket | null = null;
    const fail = (err: Error): void => {
      if (settled) return;
      settled = true;
      reject(err);
    };
    const createConnection = (_options: unknown, oncreate: (err: Error | null, socket: TLSSocket) => void): void => {
      const tunnel = httpRequest({ host: proxy.host, port: proxy.port, method: "CONNECT", path: authority, headers: { host: authority, "proxy-connection": "keep-alive" } });
      tunnel.setTimeout(15000, () => tunnel.destroy(new Error("代理连接超时")));
      tunnel.on("connect", (res, socket) => {
        if (res.statusCode !== 200) {
          socket.destroy();
          oncreate(new Error(`代理 CONNECT 失败 HTTP ${res.statusCode}`), undefined as never);
          return;
        }
        tlsSocket = tlsConnect({ socket, servername: target.hostname, ALPNProtocols: ["http/1.1"] }, () => oncreate(null, tlsSocket as TLSSocket));
        tlsSocket.on("error", (err) => oncreate(err, undefined as never));
      });
      tunnel.on("error", (err) => oncreate(err, undefined as never));
      tunnel.end();
    };
    const req = httpsRequest({
      hostname: target.hostname,
      port,
      path: `${target.pathname}${target.search}`,
      method,
      headers: { ...headers, host: target.hostname, connection: "close" },
      createConnection: createConnection as never,
    }, (res) => {
      const chunks: Buffer[] = [];
      res.on("data", (chunk) => chunks.push(chunk));
      res.on("end", () => {
        if (!settled) {
          settled = true;
          resolve({ status: res.statusCode ?? 0, body: Buffer.concat(chunks) });
        }
      });
    });
    req.setTimeout(30000, () => req.destroy(new Error("HTTPS 请求超时")));
    req.on("error", fail);
    if (signal) {
      const onAbort = (): void => { req.destroy(new Error("请求已取消")); if (tlsSocket) tlsSocket.destroy(); };
      if (signal.aborted) onAbort();
      else signal.addEventListener("abort", onAbort, { once: true });
    }
    if (body) req.write(body);
    req.end();
  });
}

async function googleWebTranslate(text: string, sourceLanguage: string, targetLanguage: string, signal?: AbortSignal): Promise<string> {
  const sl = webTranslateLanguageCode(sourceLanguage, "google-web");
  const tl = webTranslateLanguageCode(targetLanguage, "google-web");
  const url = new URL(`https://translate.googleapis.com/translate_a/single?client=gtx&sl=${encodeURIComponent(sl)}&tl=${encodeURIComponent(tl)}&dt=t&q=${encodeURIComponent(text)}`);
  const proxy = detectSystemProxy();
  let status: number;
  let body: Buffer;
  if (proxy) {
    const result = await httpsRequestViaProxy(url, proxy, "GET", { "user-agent": WEB_TRANSLATE_UA }, undefined, signal);
    status = result.status;
    body = result.body;
  } else {
    const response = await fetch(url, { headers: { "user-agent": WEB_TRANSLATE_UA }, signal });
    status = response.status;
    body = Buffer.from(await response.arrayBuffer());
  }
  if (status !== 200) throw new ProviderError(`Google 网页翻译 HTTP ${status}`, "HTTP_ERROR", status >= 500, status);
  let data: unknown;
  try {
    data = JSON.parse(body.toString("utf8"));
  } catch {
    throw new ProviderError("Google 网页翻译响应解析失败", "RESPONSE_SHAPE_CHANGED", true);
  }
  const segments = Array.isArray((data as { 0?: Array<Array<unknown>> })?.[0]) ? (data as { 0: Array<Array<unknown>> })[0] : [];
  const result = segments.map((segment) => (Array.isArray(segment) ? String(segment[0] ?? "") : "")).join("");
  if (!result) throw new ProviderError("Google 网页翻译返回空结果", "RESPONSE_SHAPE_CHANGED", true);
  return result;
}

interface BingWebSession { ig: string; iid: string; token: string; key: string; cookie: string; expiresAt: number; }

let bingWebSession: BingWebSession | null = null;

async function resolveBingWebSession(): Promise<BingWebSession> {
  if (bingWebSession && Date.now() < bingWebSession.expiresAt) return bingWebSession;
  const response = await fetch(`https://${BING_TRANSLATE_HOST}/translator`, { headers: { "user-agent": WEB_TRANSLATE_UA } });
  if (!response.ok) throw new ProviderError(`Bing 网页翻译页面获取失败 HTTP ${response.status}`, "HTTP_ERROR", response.status >= 500, response.status);
  const page = await response.text();
  const ig = page.match(/IG:"([^"]+)"/)?.[1];
  const iid = page.match(/data-iid="([^"]+)"/)?.[1];
  const abuse = page.match(/params_AbusePreventionHelper\s*=\s*\[\s*(\d+)\s*,\s*"([^"]+)"\s*,\s*(\d+)\s*\]/);
  if (!ig || !iid || !abuse) throw new ProviderError("Bing 网页翻译页面参数缺失", "RESPONSE_SHAPE_CHANGED", true);
  const key = abuse[1];
  const token = abuse[2];
  if (!key || !token) throw new ProviderError("Bing 网页翻译令牌参数缺失", "RESPONSE_SHAPE_CHANGED", true);
  const cookie = (response.headers.getSetCookie?.() ?? []).map((entry) => entry.split(";")[0]).join("; ");
  const interval = Number(abuse[3] || 3600000);
  const session: BingWebSession = { ig, iid, token, key, cookie, expiresAt: Date.now() + interval - 60_000 };
  bingWebSession = session;
  return session;
}

async function bingWebTranslate(text: string, sourceLanguage: string, targetLanguage: string, signal?: AbortSignal): Promise<string> {
  const session = await resolveBingWebSession();
  const fromLang = sourceLanguage && sourceLanguage !== "auto" ? webTranslateLanguageCode(sourceLanguage, "bing-web") : "auto-detect";
  const toLang = webTranslateLanguageCode(targetLanguage, "bing-web");
  const url = `https://${BING_TRANSLATE_HOST}/ttranslatev3?isVertical=1&&IG=${session.ig}&IID=${session.iid}`;
  const form = new URLSearchParams();
  form.set("fromLang", fromLang);
  form.set("text", text);
  form.set("token", session.token);
  form.set("key", session.key);
  form.set("to", toLang);
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "user-agent": WEB_TRANSLATE_UA,
      "content-type": "application/x-www-form-urlencoded",
      referer: `https://${BING_TRANSLATE_HOST}/translator`,
      origin: `https://${BING_TRANSLATE_HOST}`,
      ...(session.cookie ? { cookie: session.cookie } : {}),
    },
    body: form.toString(),
    signal,
  });
  if (!response.ok) throw new ProviderError(`Bing 网页翻译 HTTP ${response.status}`, "HTTP_ERROR", response.status >= 500, response.status);
  let data: unknown;
  try {
    data = await response.json();
  } catch {
    throw new ProviderError("Bing 网页翻译响应解析失败", "RESPONSE_SHAPE_CHANGED", true);
  }
  const result = (data as Array<{ translations?: Array<{ text?: string }> }>)?.[0]?.translations?.[0]?.text;
  if (typeof result !== "string" || !result) throw new ProviderError("Bing 网页翻译返回空结果", "RESPONSE_SHAPE_CHANGED", true);
  return result;
}

interface AnonymousWebTranslatePayload { engine?: string; sourceLanguage?: string; targetLanguage?: string; texts?: unknown; }

async function translateViaAnonymousWeb(payload: AnonymousWebTranslatePayload, timeoutMs: number): Promise<string[]> {
  const engine: "bing-web" | "google-web" = payload.engine === "bing-web" ? "bing-web" : "google-web";
  const sourceLanguage = payload.sourceLanguage || "auto";
  const targetLanguage = payload.targetLanguage || "zh-Hans";
  const texts = (Array.isArray(payload.texts) ? payload.texts : []).map((text) => String(text ?? ""));
  if (!texts.length) throw new Error("匿名翻译缺少文本");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const translations: string[] = [];
    for (const text of texts) {
      translations.push(engine === "bing-web" ? await bingWebTranslate(text, sourceLanguage, targetLanguage, controller.signal) : await googleWebTranslate(text, sourceLanguage, targetLanguage, controller.signal));
    }
    return translations;
  } finally {
    clearTimeout(timer);
  }
}

export async function createTaskHttpServer(options: TaskServerOptions) {
  await options.store.markInterrupted();
  const subscribers = new Map<string, Set<ServerResponse>>();
  const persist = async (snapshot: CompilerTaskSnapshot) => options.store.put(snapshot);
  const runner = new CompilerTaskRunner({
    ...options,
    onEvent: (event: TaskEvent) => {
      options.onEvent?.(event);
      const snapshot = "task" in event ? event.task : undefined;
      if (snapshot) void persist(snapshot);
      const taskId = "taskId" in event ? event.taskId : snapshot?.taskId;
      if (taskId) {
        for (const response of subscribers.get(taskId) ?? []) response.write(`event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`);
      }
    },
  });

  const server = createServer(async (request, response) => {
    try {
      const url = new URL(request.url ?? "/", "http://localhost");
      const origin = request.headers.origin ?? "null";
      const allowedOrigin = !options.allowedOrigins?.length || options.allowedOrigins.includes(origin) ? origin : "null";
      if (options.bearerToken) {
        const bearer = request.headers.authorization?.replace(/^Bearer\s+/iu, "") ?? url.searchParams.get("access_token");
        if (bearer !== options.bearerToken) { sendJson(response, 401, { error: "UNAUTHORIZED" }, allowedOrigin); return; }
      }
      if (request.method === "OPTIONS") {
        response.writeHead(204, { "access-control-allow-origin": allowedOrigin, "access-control-allow-methods": "GET,POST,OPTIONS", "access-control-allow-headers": "content-type, authorization" });
        response.end(); return;
      }
      if (request.method === "POST" && url.pathname === "/api/v1/providers/discover-models") {
        const body = await readJson(request, options.maxBodyBytes ?? 10 * 1024 * 1024) as { baseUrl?: string; apiKey?: string; mode?: "AUTO" | "OPENAI_MODELS" | "OLLAMA_TAGS"; timeoutMs?: number; providerId?: string };
        const baseUrl = (body?.baseUrl ?? "").trim();
        if (!baseUrl) { sendJson(response, 400, { error: "缺少服务地址 endpoint" }, allowedOrigin); return; }
        try {
          const stored = options.providerConfigStore?.get();
          const apiKey = body?.apiKey !== undefined ? body.apiKey : (stored && stored.endpoint === baseUrl ? stored.apiKey : undefined);
          const models = await discoverModels({ baseUrl, apiKey, mode: body?.mode ?? "AUTO", timeoutMs: Number(body?.timeoutMs) || 15000, providerId: body?.providerId });
          sendJson(response, 200, { models }, allowedOrigin);
        } catch (error) {
          sendJson(response, 502, { error: error instanceof Error ? error.message : String(error) }, allowedOrigin);
        }
        return;
      }
      if (request.method === "POST" && url.pathname === "/api/v1/providers/probe") {
        const body = await readJson(request, options.maxBodyBytes ?? 10 * 1024 * 1024) as Partial<ProviderRuntimeConfig> & { timeoutMs?: number };
        const started = Date.now();
        const timeoutMs = Number(body?.timeoutMs) || 15000;
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), timeoutMs);
        try {
          const id = String(body?.id ?? "");
          const stored = isModelProviderId(id) ? options.providerConfigStore?.get() : undefined;
          const apiKey = body?.apiKey !== undefined ? body.apiKey : stored?.apiKey;
          const provider = createTranslationProvider({ id, displayName: body?.displayName, endpoint: body?.endpoint || stored?.endpoint, model: body?.model || stored?.model, apiKey, region: body?.region, timeoutMs, teamMode: body?.teamMode, reasoningEffort: body?.reasoningEffort || stored?.reasoningEffort });
          const result = await provider.probe(controller.signal);
          sendJson(response, 200, { providerId: provider.id, displayName: provider.displayName, stability: provider.stability, capabilities: provider.capabilities, health: result.health, latencyMs: result.latencyMs ?? Date.now() - started, message: result.message, models: result.models ?? [], testedAt: new Date().toISOString() }, allowedOrigin);
        } catch (error) {
          const aborted = error instanceof Error && error.name === "AbortError";
          sendJson(response, 200, { providerId: String(body?.id ?? ""), health: "BLOCKED", latencyMs: Date.now() - started, message: aborted ? `连接探测超过 ${timeoutMs}ms` : error instanceof Error ? error.message : String(error), models: [], testedAt: new Date().toISOString() }, allowedOrigin);
        } finally {
          clearTimeout(timer);
        }
        return;
      }
      if (request.method === "GET" && url.pathname === "/api/v1/providers/config") {
        if (!options.providerConfigStore) { sendJson(response, 404, { error: "PROVIDER_CONFIG_UNAVAILABLE" }, allowedOrigin); return; }
        const config = options.providerConfigStore.get();
        const backups = options.providerConfigStore.listBackups().map(({ id, config: cfg }) => {
          const { apiKey, ...safe } = cfg;
          return { id, config: safe, hasApiKey: Boolean(apiKey) };
        });
        if (config) {
          const { apiKey, ...safe } = config;
          sendJson(response, 200, { config: safe, hasApiKey: Boolean(apiKey), backups }, allowedOrigin);
        } else {
          sendJson(response, 200, { config: null, hasApiKey: false, backups }, allowedOrigin);
        }
        return;
      }
      if (request.method === "PUT" && url.pathname === "/api/v1/providers/backup-config") {
        if (!options.providerConfigStore) { sendJson(response, 404, { error: "PROVIDER_CONFIG_UNAVAILABLE" }, allowedOrigin); return; }
        const body = await readJson(request, options.maxBodyBytes ?? 10 * 1024 * 1024) as { id?: string; providerId?: string; endpoint?: string; model?: string; apiKey?: string; region?: string; reasoningEffort?: string; contextWindow?: number };
        const entryId = String(body?.id ?? "").trim();
        if (!entryId) { sendJson(response, 400, { error: "缺少备份 id" }, allowedOrigin); return; }
        const providerId = String(body?.providerId ?? "model-proxy").trim();
        const existing = options.providerConfigStore.getBackup(entryId);
        const sameProvider = existing?.id === providerId;
        const apiKey = body?.apiKey ? String(body.apiKey).trim() : "";
        const merged: ProviderRuntimeConfig = {
          id: providerId,
          endpoint: String(body?.endpoint || (sameProvider ? existing?.endpoint : "") || "").trim(),
          model: body?.model || (sameProvider ? existing?.model : ""),
          apiKey: apiKey || (sameProvider ? existing?.apiKey : ""),
          region: body?.region || (sameProvider ? existing?.region : ""),
          reasoningEffort: body?.reasoningEffort || (sameProvider ? existing?.reasoningEffort : ""),
          contextWindow: Number(body?.contextWindow) > 0 ? Number(body.contextWindow) : (sameProvider ? existing?.contextWindow : 0),
        };
        await options.providerConfigStore.setBackup(entryId, merged);
        sendJson(response, 200, { hasApiKey: Boolean(merged.apiKey) }, allowedOrigin);
        return;
      }
      if (request.method === "POST" && url.pathname === "/api/v1/providers/backup-config/delete") {
        if (!options.providerConfigStore) { sendJson(response, 404, { error: "PROVIDER_CONFIG_UNAVAILABLE" }, allowedOrigin); return; }
        const body = await readJson(request, options.maxBodyBytes ?? 10 * 1024 * 1024) as { id?: string };
        const entryId = String(body?.id ?? "").trim();
        if (entryId) await options.providerConfigStore.removeBackup(entryId);
        sendJson(response, 200, { ok: true }, allowedOrigin);
        return;
      }
      if (request.method === "POST" && url.pathname === "/api/v1/providers/config/delete") {
        if (!options.providerConfigStore) { sendJson(response, 404, { error: "PROVIDER_CONFIG_UNAVAILABLE" }, allowedOrigin); return; }
        await options.providerConfigStore.clear();
        sendJson(response, 200, { ok: true }, allowedOrigin);
        return;
      }
      if (request.method === "PUT" && url.pathname === "/api/v1/providers/config") {
        if (!options.providerConfigStore) { sendJson(response, 404, { error: "PROVIDER_CONFIG_UNAVAILABLE" }, allowedOrigin); return; }
        const body = await readJson(request, options.maxBodyBytes ?? 10 * 1024 * 1024) as Partial<ProviderRuntimeConfig>;
        const id = String(body?.id ?? "model-proxy").trim();
        const existing = options.providerConfigStore.get();
        const sameProvider = existing?.id === id;
        const apiKey = body?.apiKey ? String(body.apiKey).trim() : "";
        const merged: ProviderRuntimeConfig = {
          id,
          endpoint: String(body?.endpoint || (sameProvider ? existing?.endpoint : "") || "").trim(),
          model: body?.model || (sameProvider ? existing?.model : ""),
          apiKey: apiKey || (sameProvider ? existing?.apiKey : ""),
          region: body?.region || (sameProvider ? existing?.region : ""),
          timeoutMs: body?.timeoutMs || (sameProvider ? existing?.timeoutMs : undefined),
          reasoningEffort: body?.reasoningEffort || (sameProvider ? existing?.reasoningEffort : ""),
          contextWindow: Number(body?.contextWindow) > 0 ? Number(body.contextWindow) : (sameProvider ? existing?.contextWindow : 0),
        };
        await options.providerConfigStore.set(merged);
        const { apiKey: _secret, ...safe } = merged;
        sendJson(response, 200, { config: safe, hasApiKey: Boolean(_secret) }, allowedOrigin);
        return;
      }
      if (request.method === "POST" && url.pathname === "/api/v1/anonymous-translate") {
        const body = await readJson(request, options.maxBodyBytes ?? 10 * 1024 * 1024) as AnonymousWebTranslatePayload;
        try {
          const translations = await translateViaAnonymousWeb(body, 30000);
          sendJson(response, 200, { translations }, allowedOrigin);
        } catch (error) {
          const aborted = error instanceof Error && error.name === "AbortError";
          sendJson(response, 502, { error: aborted ? "匿名翻译超时" : error instanceof Error ? error.message : String(error) }, allowedOrigin);
        }
        return;
      }
      if (request.method === "POST" && url.pathname === "/api/v1/compiler-tasks") {
        const body = await readJson(request, options.maxBodyBytes ?? 10 * 1024 * 1024);
        validateCreateTaskRequest(body);
        const snapshot = runner.create(body);
        await persist(snapshot);
        sendJson(response, 202, snapshot, allowedOrigin);
        queueMicrotask(() => void runner.run(snapshot.taskId).then(persist));
        return;
      }
      const match = /^\/api\/v1\/compiler-tasks\/([^/]+)(?:\/(cancel|events))?$/u.exec(url.pathname);
      if (match?.[1]) {
        const taskId = decodeURIComponent(match[1]);
        if (request.method === "GET" && match[2] === "events") {
          response.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-cache", connection: "keep-alive", "access-control-allow-origin": allowedOrigin });
          const set = subscribers.get(taskId) ?? new Set<ServerResponse>(); set.add(response); subscribers.set(taskId, set);
          const snapshot = await options.store.get(taskId);
          if (snapshot) response.write(`event: snapshot\ndata: ${JSON.stringify({ type: "snapshot", task: snapshot })}\n\n`);
          request.on("close", () => { set.delete(response); if (!set.size) subscribers.delete(taskId); });
          return;
        }
        if (request.method === "POST" && match[2] === "cancel") {
          const snapshot = runner.cancel(taskId); await persist(snapshot); sendJson(response, 200, snapshot, allowedOrigin); return;
        }
        if (request.method === "GET" && !match[2]) {
          let snapshot: CompilerTaskSnapshot | undefined;
          try { snapshot = runner.get(taskId); } catch { snapshot = await options.store.get(taskId); }
          if (!snapshot) { sendJson(response, 404, { error: "TASK_NOT_FOUND" }, allowedOrigin); return; }
          sendJson(response, 200, snapshot, allowedOrigin); return;
        }
      }
      if (request.method === "POST" && url.pathname === "/api/translate") {
        const body = (await readJson(request, options.maxBodyBytes ?? 10 * 1024 * 1024)) as Partial<TranslationProxyPayload> | null;
        const provider = resolveProviderForTranslate(options, body);
        if (!provider) { sendJson(response, 404, { error: "PROVIDER_NOT_FOUND", provider: body?.provider ?? null }, allowedOrigin); return; }
        try {
          if (body?.schema === "stwb.translation-batch-request.v1") {
            const items = Array.isArray(body?.items) ? body.items : [];
            if (!items.length) { sendJson(response, 400, { error: "批次不能为空" }, allowedOrigin); return; }
            const texts = items.map((item) => String(item?.text ?? ""));
            const glossary = buildGlossary(items.flatMap((item) => item?.terminology ?? []));
            const result = await provider.translate(buildTranslationRequest(body, texts, glossary));
            sendJson(response, 200, { schema: "stwb.translation-batch-response.v1", providerId: result.providerId, model: result.model ?? null, requestId: result.requestId, translations: result.translations, usage: result.usage ?? null, detectedLanguage: result.detectedLanguage ?? null, warnings: result.warnings ?? [] }, allowedOrigin);
            return;
          }
          if (body?.schema === "stwb.review-request.v1") {
            const review = body as unknown as { instructions?: string[]; items?: Array<{ itemId?: string; raw?: string; leftContext?: string; rightContext?: string; risk?: string; command?: string | null; slot?: string | null; ruleHypothesis?: string | null }> };
            const items = Array.isArray(review.items) ? review.items : [];
            if (!items.length) { sendJson(response, 400, { error: "审核项不能为空" }, allowedOrigin); return; }
            if (typeof provider.generate !== "function") { sendJson(response, 501, { error: "当前 Provider 不支持模型审核" }, allowedOrigin); return; }
            const instructions = Array.isArray(review.instructions) && review.instructions.length ? review.instructions : ["只判断候选是否应翻译，不翻译内容本身", "逐项返回 itemId、role、confidence、reason", "role 只能是 TEXT RESOURCE ENTITY FLOW_TARGET DATA UNKNOWN", "reason 限长 40 字以内，仅一句话说明判断依据", "不确定时返回 UNKNOWN，禁止猜测"];
            const itemLines = items.map((item) => `- itemId: ${item.itemId ?? ""}\n  raw: ${JSON.stringify(item.raw ?? "")}\n  context: ${item.leftContext ?? ""} | ${item.rightContext ?? ""}\n  command: ${item.command ?? ""}\n  slot: ${item.slot ?? ""}\n  ruleHypothesis: ${item.ruleHypothesis ?? ""}`).join("\n");
            const prompt = `${instructions.join("\n")}\n\n候选列表：\n${itemLines}\n\n请只返回一个 JSON 数组，每个元素为 {"itemId":"...","role":"TEXT|RESOURCE|ENTITY|FLOW_TARGET|DATA|UNKNOWN","confidence":0到1,"reason":"不超过40字的简短理由"}。`;
            const generated = await provider.generate({ requestId: `review-${Date.now().toString(36)}`, prompt, maxTokens: Math.max(256, Math.min(2048, items.length * 96)) });
            const parsed = extractJson(generated.content);
            const rows = Array.isArray(parsed) ? parsed : Array.isArray((parsed as { reviews?: unknown[] })?.reviews) ? (parsed as { reviews: unknown[] }).reviews : [];
            sendJson(response, 200, { schema: "stwb.review-response.v1", providerId: generated.providerId, model: generated.model ?? null, reviews: rows }, allowedOrigin);
            return;
          }
          if (body?.schema === "stwb.translation-quality-review.v1") {
            const review = body as unknown as { instructions?: string[]; sourceLanguage?: string; targetLanguage?: string; item?: { unitId?: string; source?: string; translation?: string; role?: string; leftContext?: string; rightContext?: string; terms?: unknown[] } };
            const item = review.item ?? {};
            if (!String(item.source ?? "").trim() || !String(item.translation ?? "").trim()) { sendJson(response, 400, { error: "审校原文或译文为空" }, allowedOrigin); return; }
            if (typeof provider.generate !== "function") { sendJson(response, 501, { error: "当前 Provider 不支持翻译审校" }, allowedOrigin); return; }
            const instructions = Array.isArray(review.instructions) && review.instructions.length ? review.instructions : ["独立审校译文，不重新翻译", "检查漏译、增译、错译、术语、人物语气、源语言残留和结构标记", "返回严格 JSON，confidence 为 0 到 1"];
            const prompt = `${instructions.join("\n")}\n\n源语言：${review.sourceLanguage ?? "auto"}\n目标语言：${review.targetLanguage ?? "zh-Hans"}\n原文：${item.source ?? ""}\n译文：${item.translation ?? ""}\n角色：${item.role ?? ""}\n左上下文：${item.leftContext ?? ""}\n右上下文：${item.rightContext ?? ""}\n术语：${JSON.stringify(item.terms ?? [])}\n\n请只返回一个 JSON 对象：{"semanticAccuracy":0到1,"termConsistency":0到1,"styleConsistency":0到1,"confidence":0到1,"omissionDetected":true或false,"additionDetected":true或false,"sourceLanguageResidue":true或false,"placeholderIntegrity":true或false,"structureIntegrity":true或false,"recommendedStatus":"APPROVE|FAST_CONFIRM|MANUAL","reasons":["..."]}。`;
            const generated = await provider.generate({ requestId: `quality-${Date.now().toString(36)}`, prompt, maxTokens: 2048 });
            const parsed = extractJson(generated.content);
            const reviewObject = (parsed as { review?: unknown })?.review ?? parsed;
            sendJson(response, 200, { schema: "stwb.translation-quality-review-response.v1", providerId: generated.providerId, model: generated.model ?? null, review: reviewObject }, allowedOrigin);
            return;
          }
          const text = String(body?.text ?? "");
          if (!text) { sendJson(response, 400, { error: "请输入原文" }, allowedOrigin); return; }
          const glossary = buildGlossary(body?.terminology);
          const result = await provider.translate(buildTranslationRequest(body, [text], glossary));
          sendJson(response, 200, { schema: "stwb.translation-response.v1", providerId: result.providerId, model: result.model ?? null, requestId: result.requestId, translation: result.translations[0] ?? "", usage: result.usage ?? null, terminologyCandidates: [], detectedLanguage: result.detectedLanguage ?? null, warnings: result.warnings ?? [] }, allowedOrigin);
          return;
        } catch (error) {
          const status = error instanceof ProviderError ? (error.status ?? 502) : 502;
          sendJson(response, status, { error: error instanceof Error ? error.message : String(error), code: error instanceof ProviderError ? error.code : undefined, retryable: error instanceof ProviderError ? error.retryable : undefined }, allowedOrigin);
          return;
        }
      }
      sendJson(response, 404, { error: "NOT_FOUND" }, allowedOrigin);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      sendJson(response, message === "REQUEST_TOO_LARGE" ? 413 : 400, { error: message });
    }
  });

  return {
    runner,
    server,
    async listen(): Promise<{ host: string; port: number }> {
      await new Promise<void>((resolve, reject) => { server.once("error", reject); server.listen(options.port ?? 0, options.host ?? "127.0.0.1", () => resolve()); });
      const address = server.address() as AddressInfo;
      return { host: address.address, port: address.port };
    },
    async close(): Promise<void> { await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve())); },
  };
}