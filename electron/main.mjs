import { app, BrowserWindow, shell } from "electron";
import { createServer, request as httpRequest } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { dirname, extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";

const __dirname = fileURLToPath(new URL(".", import.meta.url));

const TASK_HOST = "127.0.0.1";
const TASK_PORT = 4178;
const UI_HOST = "127.0.0.1";
const UI_PORT = 17800;
const UI_DIR = join(__dirname, "ui-dist");
const SERVER_BUNDLE = join(__dirname, "runtime", "task-server.mjs");

// 绿色版：所有用户数据（后端 JSON + 前端本地存储）统一保存到软件所在目录的 data 子文件夹
app.setPath("userData", join(dirname(app.getPath("exe")), "data"));

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".map": "application/json",
  ".txt": "text/plain; charset=utf-8"
};

const HOP_BY_HOP = new Set([
  "connection",
  "keep-alive",
  "proxy-authenticate",
  "proxy-authorization",
  "te",
  "trailer",
  "transfer-encoding",
  "upgrade",
  "content-length"
]);

let taskServerProcess = null;
let uiServer = null;
let mainWindow = null;

function startTaskServer() {
  const dataDir = app.getPath("userData");
  taskServerProcess = spawn(process.execPath, [SERVER_BUNDLE], {
    env: {
      ...process.env,
      ELECTRON_RUN_AS_NODE: "1",
      STWB_HOST: TASK_HOST,
      STWB_PORT: String(TASK_PORT),
      STWB_PROVIDER_CONFIG: join(dataDir, "provider-config.json"),
      STWB_TASK_STORE: join(dataDir, "tasks.json"),
      STWB_ALLOWED_ORIGINS: `http://${UI_HOST}:${UI_PORT},http://localhost:${UI_PORT}`
    },
    stdio: ["ignore", "pipe", "pipe"]
  });
  taskServerProcess.stdout.on("data", (chunk) => console.log("[task-server]", String(chunk).trimEnd()));
  taskServerProcess.stderr.on("data", (chunk) => console.error("[task-server]", String(chunk).trimEnd()));
  taskServerProcess.on("exit", (code) => console.log("[task-server] exited with code", code));
}

function probeTaskServer() {
  return new Promise((resolveProbe) => {
    const req = httpRequest(
      {
        host: TASK_HOST,
        port: TASK_PORT,
        path: "/api/v1/providers/config",
        method: "GET",
        timeout: 1000
      },
      (res) => {
        res.resume();
        resolveProbe(true);
      }
    );
    req.on("timeout", () => {
      req.destroy();
      resolveProbe(false);
    });
    req.on("error", () => resolveProbe(false));
    req.end();
  });
}

async function waitForTaskServer(timeoutMs = 15000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await probeTaskServer()) return true;
    await new Promise((r) => setTimeout(r, 300));
  }
  return false;
}

function proxyToTaskServer(req, res) {
  const headers = { ...req.headers };
  for (const key of Object.keys(headers)) {
    if (HOP_BY_HOP.has(key.toLowerCase())) delete headers[key];
  }
  headers.host = `${TASK_HOST}:${TASK_PORT}`;
  const proxyReq = httpRequest(
    {
      host: TASK_HOST,
      port: TASK_PORT,
      path: req.url,
      method: req.method,
      headers
    },
    (proxyRes) => {
      const resHeaders = { ...proxyRes.headers };
      for (const key of Object.keys(resHeaders)) {
        if (HOP_BY_HOP.has(key.toLowerCase())) delete resHeaders[key];
      }
      res.writeHead(proxyRes.statusCode || 502, resHeaders);
      proxyRes.pipe(res);
    }
  );
  proxyReq.on("error", (err) => {
    res.writeHead(502, { "content-type": "application/json; charset=utf-8" });
    res.end(JSON.stringify({ error: `任务服务未就绪：${err.message}` }));
  });
  req.pipe(proxyReq);
}

function createUiServer() {
  return createServer(async (req, res) => {
    const requestUrl = new URL(req.url || "/", `http://${UI_HOST}:${UI_PORT}`);
    const pathname = decodeURIComponent(requestUrl.pathname);
    if (pathname.startsWith("/api/")) {
      proxyToTaskServer(req, res);
      return;
    }
    let filePath = join(UI_DIR, pathname === "/" ? "index.html" : pathname);
    if (!filePath.startsWith(UI_DIR)) {
      res.writeHead(403);
      res.end("Forbidden");
      return;
    }
    try {
      const st = await stat(filePath);
      if (st.isDirectory()) filePath = join(filePath, "index.html");
      const data = await readFile(filePath);
      res.writeHead(200, {
        "content-type": MIME[extname(filePath).toLowerCase()] || "application/octet-stream"
      });
      res.end(data);
    } catch {
      try {
        const data = await readFile(join(UI_DIR, "index.html"));
        res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
        res.end(data);
      } catch {
        res.writeHead(404);
        res.end("Not found");
      }
    }
  });
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    title: "脚本翻译工作台",
    backgroundColor: "#f8fafc",
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true }
  });
  mainWindow.setMenuBarVisibility(false);
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    return { action: "deny" };
  });
  mainWindow.loadURL(`http://${UI_HOST}:${UI_PORT}`);
  mainWindow.on("closed", () => {
    mainWindow = null;
  });
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(async () => {
    startTaskServer();
    const up = await waitForTaskServer();
    if (!up) console.error("[task-server] 未能及时就绪，界面将在任务服务启动后自动恢复");
    uiServer = createUiServer();
    uiServer.listen(UI_PORT, UI_HOST, () => {
      console.log(`[ui] http://${UI_HOST}:${UI_PORT}`);
      createWindow();
    });
  });

  app.on("window-all-closed", () => {
    if (process.platform !== "darwin") app.quit();
  });

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });

  app.on("before-quit", () => {
    if (taskServerProcess && !taskServerProcess.killed) {
      taskServerProcess.kill();
    }
  });
}