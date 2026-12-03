# 1.4.1-dev.86

- 项目 schema 升级到 16，新增 translationProviderAudit 持久账本。
- Provider 批次审计写入项目并保留最多 1000 条。
- 新增 Provider 审计汇总：批次、成功数、错误数、输入/输出 Token 与模型分布。
- 新增导出验收报告，阻止未译、草稿、机器未审、待复核、未批准、过期及活动任务。
- 正式导出后可将 approved 批量转为 exported，并写入生命周期历史。
- 翻译工作台新增 READY/BLOCKED 验收面板。
