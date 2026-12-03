# 1.4.1-dev.50

- 项目 schema 升级到 13。
- 新增 grammarRecoveryLedgerToken，为应用、回滚和上线后复核提供乐观并发控制。
- 上线后复核提交时携带界面读取到的 ledgerToken；账本变化后旧操作会被拒绝。
- 应用审计记录 preLedgerToken，回滚审计记录 preLedgerToken，便于定位并发写入。
- 新增令牌变化与陈旧复核拒绝行为测试。
