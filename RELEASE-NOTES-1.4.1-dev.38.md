# 1.4.1-dev.38

- 将变体级影子验证提取为可执行纯函数 `evaluateGrammarVariantValidation`。
- 验证函数统一处理有效复核、明确误伤、95% 精确率、10 条样本和跨文档覆盖。
- STALE 与 SUPERSEDED 复核不再计入验证。
- 学习中心显示具体验证缺口，不再只显示 COLLECTING。
- 新增四组真实行为测试：正常通过、单条误伤阻断、单文档不足、失效记录排除。
