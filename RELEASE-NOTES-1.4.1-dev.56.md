# 1.4.1-dev.56

- 强化 stableCanonicalJson：按 JSON 语义处理 undefined、NaN、Infinity、函数、Symbol 和 BigInt。
- 数组中的不支持值规范化为 null，对象中的不支持属性被省略。
- 循环引用现在明确报错，避免生成不可信摘要。
- 回执、快照、恢复状态和账本令牌的摘要输入增加 digestAlgorithm=fnv1a32 与 digestVersion=1。
- 新增非有限数字、undefined、循环引用和摘要格式行为测试。
