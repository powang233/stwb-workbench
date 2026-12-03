# 1.4.1-dev.32

- 漂移后冻结全部未应用语法候选。
- 核心应用入口拒绝含失效复核的计划。
- 候选新增 frozenReason，摘要新增 validationFresh。
- 新增幂等的 reconcileGrammarValidationFreshness。
- 学习中心增加红色冻结提示和重新采样入口。
