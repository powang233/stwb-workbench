# 1.4.1-dev.90

- Schema 18，新增 translationTaskAudit。
- 新增任务尝试账本和幂等键，阻止同一任务重复提交。
- 记录 Provider、模型、requestId、batchId、单元、时间、用量和响应摘要。
- 成功进入 completed；失败 3 次后 failed，否则 paused。
- 工作区恢复时将遗留 RUNNING 标记 INTERRUPTED，并恢复任务为 paused。
