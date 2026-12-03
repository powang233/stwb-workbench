# STWB Workbench 0.84.1

- 修复项目出现未保存修改或保存错误时，状态 Pill 使用未定义 red/yellow 配色导致整页渲染崩溃的问题。
- Pill 对未知色调自动回退到 gray，避免同类错误再次令UI消失。
- 增加 React Error Boundary，页面组件异常时显示可恢复错误页，而不是空白界面。
- 确认参数化指令支持基数 1、0..1、0..N、1..N；可选参数缺失不会报 MISSING_REQUIRED，单值可选参数重复会报 DUPLICATE_SINGLE。
