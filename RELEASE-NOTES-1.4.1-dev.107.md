# 1.4.1-dev.107

- 混合语言策略从仅提示 Provider 升级为结果校验。
- preserve-foreign-quotes 会验证外语引文在译文中逐字保留。
- 外语引文被修改时记录 FOREIGN_QUOTE_CHANGED，并将译文置为 needs-review。
- review-foreign-quotes 无论 Provider 是否保留，结果都进入 needs-review。
- Provider 审计增加 mixedLanguageReviewCount。
- 新增混合语言输出校验行为测试。
