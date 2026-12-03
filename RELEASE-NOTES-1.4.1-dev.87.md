# 1.4.1-dev.87

- 项目 schema 升级到 17，新增 translationExportAudit。
- 新增逐文件导出验收报告，包含生命周期、队列、Provider、阻塞项和 READY 状态。
- 验收报告使用 SHA-256 reportHash，可下载为 JSON。
- 新增 finalizeProjectExport：验收未通过时拒绝；成功后将 approved 转为 exported 并写入导出回执。
- 导出回执记录项目哈希、验收摘要、操作者、产物文件名、大小和 SHA-256。
- 新增正式导出行为测试。
