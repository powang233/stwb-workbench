# 1.4.1-dev.61

- 新增首批 Gold Corpus，覆盖稳定命令、可选参数、参数重排、资源路径、实体、注释和普通文本。
- 新增 benchmark:gold，验证 JSONL 结构、唯一 ID、标签、偏移和文本跨度。
- 新增 benchmark:score，对预测结果计算 Precision、Recall、F1、TP、FP、FN、TN。
- verify:preflight 纳入金标准语料结构验证。
- 输出写入 verify-results，便于后续 CI 和回归比较。
