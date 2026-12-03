# 1.4.1-dev.126

## 安装状态与半安装依赖修复

- 新增 `verify:install-state`，区分干净未安装、完整安装和损坏的半安装 `node_modules`。
- 新增 `ci:safe`，发现半安装依赖时拒绝继续，避免在损坏的 TypeScript/Vitest/Vite 上产生误导性构建结果。
- 新增 `ci:repair`，删除不完整 `node_modules` 后重新执行确定性 `npm ci`。
- 成功安装后写入 lockfile SHA-256、应用版本、Node.js 版本和安装时间；lockfile 改变后旧依赖状态自动失效。
