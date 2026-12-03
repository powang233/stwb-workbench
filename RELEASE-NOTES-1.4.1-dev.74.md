# 1.4.1-dev.74

- knowledgeExecution.semanticRanges 查找改为独立单向游标，移除每个 Segment 的线性 find。
- 性能曲线每个规模默认运行 3 次并取中位数。
- 新增 min/max/spreadRatio，检测抖动过大的不稳定基准。
- 复杂度门禁同时检查增长比和单规模运行离散度。
