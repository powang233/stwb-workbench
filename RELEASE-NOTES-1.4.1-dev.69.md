# 1.4.1-dev.69

- Gold 预测新增 protectedRanges，记录 escape、variable 与 delimiter 的实际保护范围。
- coveredSpanRate 改为正文单元与保护范围合并后的字符覆盖率。
- protectedIntegrityRate 要求人工正文范围内无空洞，且至少包含可翻译正文。
- benchmark:strict 固定要求 Precision、Recall、F1、Covered Span、Protected Integrity 全部为 100%。
