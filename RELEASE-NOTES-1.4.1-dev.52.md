# 1.4.1-dev.52

- 新增 `runGrammarRecoveryTransaction`，把 CAS 检查、操作执行和提交后完整性验证合并为统一事务入口。
- 学习中心的正式应用、上线后正确复核、误伤回滚和手动回滚统一走事务入口。
- 操作前使用 ProjectContext functional updater 提供的最新项目重新比较 ledgerToken。
- 操作后若产生不完整账本，整次状态提交被拒绝。
- 新增成功提交、陈旧令牌拒绝和非法账本回滚三组行为测试。
