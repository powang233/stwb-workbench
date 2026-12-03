# 1.4.1-dev.46

- Schema 12。
- 修复 v45 快照与应用审计未关联导致完整性误报。
- 快照新增 auditId，审计新增 snapshotDigest。
- 回滚按 auditId 精确选择快照。
- 检测快照篡改和重复关联。
