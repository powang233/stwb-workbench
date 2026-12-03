# 1.4.1-dev.33

- 将语法漂移协调接入 ProjectContext 的统一 setProject 边界。
- 任意 UI、审核、重扫或文档更新只要改变项目状态，都会自动检测并作废旧验证周期。
- 未产生 grammarShadowReviews 前跳过昂贵的语法重算。
- 自动协调后再次执行项目 schema 校验，避免失效处理产生不完整状态。
- 新增中央状态入口自动协调测试。
