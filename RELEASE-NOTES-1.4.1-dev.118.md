# 1.4.1-dev.118

## 跨标签页状态同步与覆盖保护

- 当前项目在其他浏览器标签页被保存、导入、重命名或删除时，工作台进入结构化的 `externalChange` 冲突状态。
- 冲突状态保存事件类型、项目哈希、远端 revision 和检测时间。
- 页头明确显示“其他页面已修改，禁止覆盖”。
- 外部冲突未处理前禁用当前页面的保存按钮，避免旧页面覆盖新 revision。
- 工作区项目列表继续通过 BroadcastChannel 事件刷新。
- 新增无依赖 `verify:workspace-sync` 门禁，并合入 `verify:source`。
