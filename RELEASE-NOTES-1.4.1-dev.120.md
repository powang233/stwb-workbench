# 1.4.1-dev.120

## 空白页面与启动失败可观测性

- `index.html` 在 JavaScript 加载前显示启动占位内容，不再以空 `#root` 开始。
- 禁用 JavaScript 时显示明确说明。
- React 挂载前的同步异常、全局 `error` 和启动阶段 `unhandledrejection` 会显示“工作台启动失败”降级页及错误信息。
- 降级页提供重新加载操作，并说明项目数据不会因界面错误被自动删除。
- React 挂载后的渲染异常继续由既有 `WorkbenchErrorBoundary` 处理。
- 新增本地模块导入完整性检查，防止文件遗漏导致生产环境白屏。
- 新增 `verify:ui-entry` 门禁并合入 `verify:source`。
