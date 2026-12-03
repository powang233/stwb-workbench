# 1.4.1-dev.93

- 浏览器/批量任务执行器正式接入 translationTaskAudit，而非只显示账本。
- 开始执行时创建 RUNNING 尝试并更新队列。
- 安全暂停写入 PAUSED；完成写入 SUCCEEDED；取消写入 CANCELLED；异常写入 FAILED 和 nextRetryAt。
- 新增 pauseTranslationTaskAttempt 及执行器账本生命周期测试。
