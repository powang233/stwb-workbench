# STWB Workbench 0.84.2

- 修复 ProjectCenter 错误引用 App 内部状态 `pendingLeave` 导致项目中心立即渲染失败。
- 安全离开对话框只在 App 项目工作区内部渲染，不再泄漏到项目中心作用域。
- 保留 0.84.1 的 Pill 色调回退、React Error Boundary 和可选参数算法测试。
