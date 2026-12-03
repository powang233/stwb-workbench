# 1.4.1-dev.70

- 新增 Gold Corpus 回填基准，对 40 条样本执行 identity round-trip 与伪译回填。
- identity round-trip 要求恢复文本与原文逐字符一致。
- 伪译回填使用真实 applyTranslations，验证结构指纹、占位符数量和替换安全。
- 验证全部 protected placeholder 原样保留在回填结果。
- benchmark:strict 现在同时要求筛选质量和回填完整性。
