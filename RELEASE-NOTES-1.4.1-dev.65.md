# 1.4.1-dev.65

- 修复短英文 UI 文本被纯 ASCII 标识符规则拦截的问题。
- 增加 OK/YES/NO/START/LOAD/SAVE/BACK/NEXT 等短 UI 词白名单。
- 用逐字符扫描替代转义引号正则回退，正确处理正文中的 \"。
- Gold Corpus 40 条质量门禁目标提升为 Precision 100%、Recall 100%、F1 100%。
