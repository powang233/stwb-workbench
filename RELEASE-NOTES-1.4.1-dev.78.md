# 1.4.1-dev.78

- CommandLineIndex 新增 parsedLines 统计，建立每行最多一次命令解析的预算指标。
- 性能报告新增 parsedCommandLines 与 parseRatio。
- 新增命令解析预算测试，防止后续重新引入每 Segment 重复解析。
- 保持 40 条严格质量门禁。
