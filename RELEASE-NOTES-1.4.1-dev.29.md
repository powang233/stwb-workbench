# 1.4.1-dev.29

- 影子候选明细新增“匹配正确”和“误伤”操作。
- 复核结果立即写入 `grammarShadowReviews` 并刷新学习中心。
- 影子质量门从项目总体统计下沉到具体 grammar variant。
- 每个语法变体独立计算复核数、精确率和 BLOCKED/COLLECTING/PASSED 状态。
- 项目总体统计仅作观察，不再替代变体级晋级判断。
