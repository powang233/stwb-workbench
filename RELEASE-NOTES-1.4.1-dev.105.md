# 1.4.1-dev.105

- 语言方向进一步绑定任务快照和译文记录。
- 新增 directionHash，区分同一原文的不同目标语言译文。
- 机器译文保存 sourceLanguage、targetLanguage 与 directionHash。
- 目标语言变化时，旧目标语言译文标记为 needs-review，不再静默复用或导出。
- 翻译设置增加语言变化风险提示。
- 新增语言方向绑定与失效行为测试。
