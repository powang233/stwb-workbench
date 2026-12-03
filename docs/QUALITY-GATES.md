# 质量门禁

## 本地执行

完整门禁：

```bash
npm run verify
```

核心门禁：

```bash
npm run verify:core
```

仅运行 P0 回归测试：

```bash
npm run test:core:p0
```

UI 生产构建门禁：

```bash
npm run verify:ui
```

UI 门禁不仅要求 Vite 构建成功，还会检查：

- `packages/workbench-ui/dist/index.html` 存在且包含 `#root`。
- `dist/assets` 中至少生成一个非空 JavaScript bundle。

## CI

`.github/workflows/quality-gates.yml` 使用根目录 `package-lock.json` 对整个 workspace 执行：

```bash
npm ci
npm run verify
```

根锁文件统一锁定 `screening-core`、`workbench-ui` 及其传递依赖。CI 不再按子包分别执行 `npm install`，从而保证核心回归测试与 UI 生产构建使用同一组可重复依赖。
