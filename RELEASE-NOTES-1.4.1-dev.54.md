# 1.4.1-dev.54

- 项目 schema 升级到 14。
- 事务回执新增 receiptDigest 与 previousReceiptDigest，形成防篡改摘要链。
- 完整性检查验证每条回执摘要、相邻摘要链接和原有 ledgerToken 链。
- 回执超过 200 条时生成 grammarRecoveryReceiptCheckpoint，保留被裁剪历史的尾摘要与数量。
- 新增摘要链生成、回执篡改检测和摘要确定性行为测试。
