# 1.4.1-dev.79

- 正式拆分 Source 与 Runtime 两种发布包。
- 新增逐文件 SHA-256 的 PACKAGE-MANIFEST。
- 新增 RELEASE-SUMMARY，记录归档大小与归档 SHA-256。
- Source 包明确排除 dist、node_modules、缓存和验证报告。
- Runtime 包要求所有核心包及 UI 的 dist 已构建，否则拒绝打包。
- 新增 package:verify，解包后验证文件缺失、大小与 SHA-256。
