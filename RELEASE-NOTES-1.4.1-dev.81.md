# 1.4.1-dev.81

- 修复 dev.80 仅用当前摘要自比较、无法发现跨版本缩水的问题。
- 新增 release-baselines/source 与 runtime 历史基线目录。
- 新增 package:baseline，将验证后的发布摘要按版本固化。
- 新增 package:compare-baseline，自动选择同类型最近历史版本比较。
- create-release-packages 输出 summaryFile，便于流水线继续执行契约、差异和基线归档。
