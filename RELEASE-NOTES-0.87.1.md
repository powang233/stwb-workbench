# STWB Workbench 0.87.1 Stability Pass 2

- 批量请求增加可配置节流，默认800ms；429/503优先读取Retry-After，否则指数退避。
- 输出命名增加未知变量、Windows保留名、长度、非法字符和大小写重名检测；碰撞自动追加三位序号。
- 增加最多5个文件的即时命名预览及错误、警告。
- 多文件导出改为单一ZIP，保留目录结构并加入manifest.json。
- 输出配置保持项目级持久化。
- 大型翻译表使用useDeferredValue后再序列化，降低输入阻塞。
- 工作区备份上限从25MB提升至100MB。
- release-manifest记录所有组件版本、Node/npm及构建哈希。
