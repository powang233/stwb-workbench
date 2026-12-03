# STWB Workbench 0.87.0 Stability Pass 1

- 翻译任务配置持久化到项目快照：模式、范围、输出目录、命名规则。
- 批量翻译写入 running/completed/degraded/failed/cancelled 生命周期。
- 增加取消任务，当前请求结束后安全停止。
- 每个单元最多重试3次，退避1秒、2秒；失败单元计数后继续。
- 保存 completed、failed、nextIndex、lastError 和更新时间，退出保护可识别运行任务。
