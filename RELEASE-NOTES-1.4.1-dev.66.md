# 1.4.1-dev.66

- 修复转义引号正文同时生成 TEXT 与 PROTECTED 候选时被保护候选抢占的问题。
- 同范围语义优先级调整为 TEXT > ENTITY > PROTECTED。
- TEXT 语义仅可覆盖 generic PROTECTED 片段，escape、delimiter、variable 等硬保护仍保留。
- 新增转义正文端到端筛选测试。
