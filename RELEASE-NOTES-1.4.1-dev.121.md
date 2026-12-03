# 1.4.1-dev.121

## 源码包完整性与体积修复

- 修复 `package:source:verified` 指向已被打包脚本删除的临时清单路径，改为校验 `release-output/RELEASE-SUMMARY-source.json`。
- 生成源码包时排除旧的 `PACKAGE-MANIFEST-source.json`、`PACKAGE-MANIFEST-runtime.json` 和发布摘要，避免清单自引用或历史清单污染。
- 归档验证新增“清单不得包含自身”检查。
- 排除恢复项目时使用的中间文件 `source.tar.gz`，避免把原始附件再次嵌入新源码包，导致体积近乎翻倍。
- 新增 `verify:package-source`，连续执行生成、契约检查、解包、逐文件大小和 SHA-256 校验。
