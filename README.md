# STWB 脚本翻译审核工作台

面向游戏 / 影视等脚本文本的「翻译 + 筛查 + 人工审核 + 受控学习」本地工作台。先用规则保护脚本里不能被翻坏的符号与代码，再交给翻译模型 / 机翻处理，最后走人工审核与质量门禁，确保批量翻译不破坏脚本结构。

当前开发版本：`1.4.1-dev.138`。当前仍处测试阶段，不承诺旧项目格式兼容。

## 功能特性

- **脚本筛查**：纯规则、无损的文本筛查，识别并保护代码 / 符号不被翻译破坏；支持金标语料评估与规则学习。
- **试译门禁**：批量翻译前先做试译，需通过「机器校验 + 人工批准」（或强制通过）才放行。
- **人工审核**：支持审核遍数设置、审核证据、通过 / 不通过流程。
- **受控学习**：从金标语料中学习规则。
- **多语言翻译**：本地模型 / 云端模型 / 机翻三种配置，含分块字数、并发数、翻译记忆。
- **任务队列**：本地任务服务 + SSE 进度推送，支持任务恢复。
- **新手教程**：引导式操作流程。

## 工作区

- `@stwb/compiler-core`：项目级语法与结构编译。
- `@stwb/screening-core`：文本筛查、审核证据、规则学习和金标评估。
- `@stwb/task-protocol`：翻译任务、进度、结果和恢复协议。
- `@stwb/task-server`：任务队列服务。
- `@stwb/translation-core`：Provider、翻译记忆、语言和请求协议。
- `@stwb/workbench-ui`：基础模式、专业模式、筛查、审核、学习中心和翻译工作流。

## 绿色免安装版（Windows）

打包产物为免安装绿色包：解压后双击 `脚本翻译工作台.exe` 即可运行，无需安装 Node.js、配置环境变量或执行 npm 命令。

- 内置 Node.js 运行时与全部依赖，前端静态服务与后端任务服务由 Electron 主进程统一托管。
- 软件关闭时后端任务服务一并关闭。
- 所有用户数据统一保存在软件所在目录的 `data` 子文件夹下。

## 从源码安装与运行

```bash
npm ci --include=dev --ignore-scripts --no-audit --no-fund
npm run verify:source
npm run check
npm test
npm run build
npm run dev
```

若 `npm ci` 失败，先删除不完整的 `node_modules`，不要在半安装依赖上判断源码构建结果。

## 打包

```bash
npm run package:win           # NSIS 安装包
npm run package:win:dir       # 目录版（免安装）
npm run package:win:portable  # 绿色免安装 zip
```

## 质量门禁

```bash
npm run verify
npm run benchmark:strict
npm run release:check
npm run package:source:verified
```

`verify:source` 不依赖第三方包，可先检查工作区、版本、导航入口、关键页面、语言协议和学习中心状态更新路径。

## 数据边界

工程没有 Prisma、SQL 或 SQLite 数据库迁移。项目状态通过工作区快照、JSON 包络、浏览器持久化和任务服务进行管理。发布包不得包含 `node_modules`、缓存、覆盖率结果或运行数据库文件。

## 开源协议

本项目采用 [GNU General Public License v3.0](LICENSE)（GPL-3.0）。使用、修改或分发本项目代码，都必须以相同协议开源。