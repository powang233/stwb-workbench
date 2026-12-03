# 1.4.1-dev.122

## 版本合同与构建环境检查

- 修复应用根版本已推进到 dev.121、但 `@stwb/workbench-ui` 仍停留在 dev.113 的版本漂移。
- 同步更新根 `package.json`、UI `package.json` 及 `package-lock.json` 对应工作区记录。
- 保留 compiler、screening、translation、task 等内部包各自的独立语义版本，不再错误要求所有工作区等于应用版本。
- 新增 `verify:version-contract`，逐工作区核对 package manifest 与 lockfile。
- `check:env` 增加 `tsc` 可执行文件和 lockfile 根版本检查。
