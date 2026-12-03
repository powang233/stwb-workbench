# STWB Workbench 0.86.1

- 修复进入“翻译任务”时出现 `ext is not defined` 并触发错误边界的问题。
- 根因是命名变量帮助文本使用了 JSX 对象表达式 `{{ext}}`，React 会尝试读取未定义变量 `ext`。
- 改为安全的普通字符串显示：`{name} {ext} {index} {project}`。
- 默认命名规则和实际 `outputName` 替换逻辑不受影响。
