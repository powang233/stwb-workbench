# 1.4.1-dev.51

- 将乐观并发控制扩展到正式应用和手动回滚，不再只保护上线后复核。
- `applyAcceptedGrammarRecovery` 与 `rollbackAcceptedGrammarRecovery` 新增 expectedLedgerToken。
- 学习中心应用操作携带读取候选时的 ledgerToken，账本变化后拒绝陈旧提交。
- 自动误伤回滚显式使用最新账本令牌。
- 语法恢复摘要公开 ledgerToken。
- 新增应用与回滚 compare-and-swap 行为测试。
