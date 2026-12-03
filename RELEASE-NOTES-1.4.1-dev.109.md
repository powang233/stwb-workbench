# 1.4.1-dev.109

- Schema 21，项目持久化 translationLanguagePolicy 与 mixedLanguageOverrideAudit。
- 未裁决的混合语言引用正式接入导出安全门。
- 源文本或引文范围变化时，旧引文裁决判定为失效并阻止导出。
- 新增 reconcileMixedLanguageOverrides，可清理失效裁决并要求重新复核。
- 翻译设置保存时将语言方向和混合语言策略绑定当前项目。
- 翻译工作台显示失效裁决告警和清理入口。
