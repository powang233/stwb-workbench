# 1.4.1-dev.76

- sequence.ts 一次性建立行到 Segment 的区间索引。
- refineSpeakerSlots 与 refineNarrationContinuations 不再为每个命中行执行 segments.filter。
- 仅在 semanticHint 实际变化时返回 changed ID，减少无效二次分类。
- 默认性能曲线收敛为 1k/5k 三次中位数，10k 完整性能由独立 performance-gold 门禁负责。
