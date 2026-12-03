# 1.4.1-dev.34

- 新增 `shouldReconcileGrammarValidation()` 变更选择器。
- 只有文档、审核证据、命令历史、结构证据、规则或语法复核发生变化时才重算 grammar epoch。
- 普通 UI 状态、翻译进度和无关项目字段更新不再触发完整语法归纳。
- 保留中央 `setProject` 安全边界，不降低漂移冻结能力。
- 新增语法协调选择器测试。
