# STWB Workbench 0.87.3

- 修复旧项目快照缺少 decisionLog 时，点击审核动作报 `Cannot read properties of undefined (reading records)`，表现为审核无反应的问题。
- decideProjectItem 和撤销流程会为旧项目自动创建兼容 DecisionLog。
- 审核成功后显示绿色结果提示，并自动选择下一个未审核项。
- 不支持的审核动作会禁用并显示明确错误，不再静默失败。
- 新增旧项目无 decisionLog 的回归测试。
