import { build, Platform } from "electron-builder";
import { fileURLToPath } from "node:url";

// 下载源默认走 npmmirror 镜像，避免直连 GitHub 超时；如需自定义可覆盖同名环境变量。
process.env.ELECTRON_MIRROR ??= "https://npmmirror.com/mirrors/electron/";
process.env.ELECTRON_BUILDER_BINARIES_MIRROR ??= "https://npmmirror.com/mirrors/electron-builder-binaries/";

const projectDir = fileURLToPath(new URL(".", import.meta.url));
const dirOnly = process.argv.includes("--dir");
const zipOnly = process.argv.includes("--zip");
const target = dirOnly ? "dir" : zipOnly ? "zip" : "nsis";

await build({
  projectDir,
  targets: Platform.WINDOWS.createTarget(target)
});