# 1.4.1-dev.110

- 新增翻译单元级源语言检测，不再只依赖项目声明。
- 自动检测记录 detectedSourceLanguage、置信度和文字体系分布。
- 明确指定源语言但与实际主语言高置信冲突时，机器译文自动进入 needs-review。
- 混合文字且主语言不稳定时进入人工复核。
- Provider 审计新增 sourceLanguageReviewCount。
- 翻译工作台显示源语言检测告警。
- 新增源语言检测和不一致行为测试。
