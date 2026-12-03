# 1.4.1-dev.91

- Provider 结果、机器译文写入、任务完成和 Provider 审计合并为统一提交入口。
- 严格验证 Provider 返回的 fileId、unitId 数量和单元顺序。
- 新增指数退避：408/409/425/429/5xx 可重试，其他错误直接失败。
- 失败 3 次后终止；可重试任务记录 nextRetryAt。
- 新增运行中任务取消及 CANCELLED 尝试审计。
- 新增 Provider 原子提交、重试和取消行为测试。
