# 1.4.1-dev.63

- 新增通用命令参数语义边界，不针对 #say 写死。
- 支持 text/message/dialogue/caption 等命名正文槽和参数重排。
- 支持末尾自然语言位置参数；name/speaker/character 槽默认保护。
- 标记结构 name 属性不再进入翻译单元。
- 基准将语义检出与精确跨度分开：重叠命中计入 Recall，exactSpanRate 单独衡量回填边界。
