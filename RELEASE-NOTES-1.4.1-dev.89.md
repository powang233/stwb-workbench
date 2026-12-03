# 1.4.1-dev.89

- 修复浏览器多文件下载与项目提交不原子的问题。
- 正式导出改为单一 ZIP，内含全部回填文件和 stwb-export-manifest.json。
- 新增 PREPARED → COMMITTED 两阶段导出；下载触发后不会立即把译文标记 exported。
- 用户确认 ZIP 已保存后才提交 exported；也可取消并将回执标记 ABORTED。
- 新增两阶段导出行为测试。
