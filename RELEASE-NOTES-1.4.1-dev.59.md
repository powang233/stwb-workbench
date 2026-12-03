# 1.4.1-dev.59

- 新增 diagnose:install，输出 Node/npm、registry、cache、npm ping 和锁定外部包数量。
- 新增 verify:project，按 workspace → protocol → compiler → screening → translation → UI → build 顺序执行并输出 JSON 结果。
- 新增 .npmrc.example，提供官方 registry、超时、重试和 prefer-offline 配置。
- package.json 增加 Node >=20 <25、npm >=10 <12 的 engines 约束。
- 保留工作区本地依赖检查，安装失败时可区分内部依赖错误与外部 registry 阻塞。
- screening-core 新增最小 Node CLI 类型垫片，使无 @types/node 的受限检查环境仍可执行核心 TypeScript 检查。
- 安装诊断确认当前环境 registry 为 Microsoft package feed proxy；其 /-/ping 返回 404，属于镜像兼容/权限问题，不再与 workspace 404 混淆。
