# 1.4.1-dev.75

- 缓存 candidateIntentEvidence，避免序列细化后二次分类重复扫描相同文本范围。
- appliedUnknownSegments 改用既有 segment Map，移除逐项 segments.find。
- 新增流水线热点缓存回归测试。
- 保持命令语义与项目知识双游标优化。
