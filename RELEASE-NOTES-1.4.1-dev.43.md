# 1.4.1-dev.43

- 修复 candidateKey 使用冒号拼接导致 Windows 路径和含冒号文档 ID 无法解析的问题。
- 新增 `encodeGrammarCandidateKey` 与 `decodeGrammarCandidateKey`。
- 命令语法影子候选、漏筛候选和上线后监控统一使用编码后的候选键。
- 上线后监控不再直接使用 `split(":")` 解析位置。
- 新增 Windows 路径、Unicode、数字偏移和非法键行为测试。
