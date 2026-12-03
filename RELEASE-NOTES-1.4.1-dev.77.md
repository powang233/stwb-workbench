# 1.4.1-dev.77

- 新增 CommandLineIndex，全文命令行只解析一次并保存绝对偏移。
- command-semantics 与 candidate-intent-evidence 共享同一解析结果。
- 移除候选意图阶段每个 Segment 重复切行和 parseCommandLine。
- 新增命令行索引偏移与复用测试。
