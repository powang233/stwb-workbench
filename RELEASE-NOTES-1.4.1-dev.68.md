# 1.4.1-dev.68

- 新增 coveredSpanRate，按字符覆盖率衡量被变量和 escape 拆分后的正文完整性。
- 新增 protectedIntegrityRate，验证未进入翻译单元的正文间隙只能是变量、转义符、引号或空白。
- 质量门禁升级为 v2，纳入正文覆盖率和保护结构完整率。
- 新增 benchmark:strict，在当前 40 条基准上要求 Precision/Recall/F1=100%、保护完整率=100%。
