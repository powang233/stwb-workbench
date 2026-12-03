# 1.4.1-dev.58

- 修复 workspace 内部依赖错误指向 npm 注册表的问题。
- task-server 改为本地引用 task-protocol 与 translation-core。
- translation-core 改为本地引用 compiler-core 与 task-protocol。
- 重新生成 package-lock.json。
- 新增 check:workspace-deps，阻止内部包重新写成发布版本号。
- 新增 verify:install-contract，验证工作区依赖与锁文件可解析。
