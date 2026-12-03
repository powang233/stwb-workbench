# 1.4.1-dev.88

- 实际导出文件下载与 finalizeProjectExport 接通。
- downloadValidatedFiles 返回每个产物的 fileId、文件名、UTF-8 字节数和 SHA-256。
- 正式导出要求每个项目文件都有对应产物，并验证 64 位 SHA-256。
- 导出页面同时检查结构验证与翻译 READY，成功后写入导出回执并将 approved 标记 exported。
- 新增导出产物完整性测试。
