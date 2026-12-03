# 1.4.1-dev.92

- 任务队列页面接入 translationTaskAudit 持久化执行账本。
- 打开工作区时自动恢复遗留 RUNNING Provider 尝试为 INTERRUPTED，并将任务恢复至 paused。
- 新增运行、成功、失败、中断、取消和到期重试统计。
- 任务详情显示 Provider、模型、开始时间、错误和 nextRetryAt。
- 新增到期重试筛选与执行账本汇总行为测试。
