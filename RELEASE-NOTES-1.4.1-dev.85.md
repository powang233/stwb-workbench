# 1.4.1-dev.85

- 新增 Provider 翻译结果接入统一译文生命周期。
- 保存 providerId、model、requestId、batchId、usage、warnings 和响应 SHA-256。
- Provider 结果统一进入 machine-translated，等待人工 reviewed 与 approved。
- 原文摘要变化、单元缺失、空译文和结果数量不一致均拒绝写入。
- 退回 draft/needs-review 时清除旧审核、批准和导出元数据。
- 新增 Provider 结果接入行为测试。
