# 1.4.1-dev.95

- ProjectContext 新增 transactWorkspace，统一提交 project、translationQueue 和 translationsByFile。
- translationQueue 增加 ref-backed functional setter，事务读取提交瞬间最新队列。
- 任务完成、暂停、失败和取消改为单次工作区事务，避免项目账本与队列只提交一半。
- 事务未修改的译文与其他项目字段保持原引用。
- 新增工作区事务形状行为测试。
