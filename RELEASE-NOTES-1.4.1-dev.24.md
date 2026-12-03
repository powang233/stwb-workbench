# 1.4.1-dev.24

- 项目 schema 直接升级到 7，工作区备份版本同步为 7。
- `learningReceipts` 成为当前项目必需字段，不再兼容 schema 6 测试项目。
- 单项审核回滚同步恢复学习回执长度。
- 批量学习快照纳入 `learningReceipts`，防止回滚后残留回执。
- 新增 schema 7 与旧项目拒绝测试。
