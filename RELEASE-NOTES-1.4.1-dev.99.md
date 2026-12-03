# 1.4.1-dev.99

- Schema 19，新增 translationConflictAudit 持久化账本。
- 冲突裁决记录动作、处理人、时间，以及人工/Provider 译文 SHA-256，不重复保存明文。
- 新增 reopenRunnerTranslationConflict，可将已解决冲突重新打开复查。
- 新增 translationConflictAuditReport，统计 KEEP_MANUAL、ACCEPT_MACHINE 与 REOPEN。
- 重新打开后导出门禁自动恢复 BLOCKED。
- 新增冲突审计与重新打开行为测试。
