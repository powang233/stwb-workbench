# 1.4.1-dev.62

- 将 Gold Corpus 接入 screening-core 实际 screenDocument 流水线。
- 新增 benchmark:predict，输出真实筛选预测和命中范围。
- 新增 benchmark:gate，默认要求 Precision >=98%、Recall >=90%、F1 >=93%、FP=0。
- 新增 benchmark:screening，一次完成语料校验、核心构建、真实预测、评分和质量门禁。
- 预测区分 TEXT、TEXT_PARTIAL 与 NON_TEXT，便于定位范围偏差。
