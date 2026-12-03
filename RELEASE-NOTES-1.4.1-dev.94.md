# 1.4.1-dev.94

- 修复长时间 Provider 请求结束时使用启动快照覆盖最新项目状态的问题。
- 新增 mergeTranslationTaskAttemptAudit 和 mergeTranslationTaskTerminalState 增量合并入口。
- 完成、暂停、失败和取消改用 ProjectContext 与队列的 functional updater。
- 终态提交只修改目标 attempt 与目标 task，保留执行期间新增的审核、学习、任务和其他项目状态。
- 已结束 attempt 拒绝陈旧终态覆盖。
- 新增并发增量合并行为测试。
